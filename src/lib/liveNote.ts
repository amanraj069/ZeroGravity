import * as Y from "yjs";
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from "y-protocols/awareness";
import type { Socket } from "socket.io-client";
import { getSocket, isSocketUnreachable } from "@/services/socketClient";
import { NotesApiError, pushNoteUpdate, saveLiveNote, type NoteRole } from "@/services/notesService";
import { docToHtml, htmlToUpdate, type NotePerson } from "@/app/dashboard/notes/extensions";

/**
 * One open note, kept in step with every other open copy of it.
 *
 * The text lives in a Yjs document that merges edits from everyone. Each local edit goes to the
 * server over the shared socket (one message at a time, so a burst of typing is sent merged), and
 * edits from other copies arrive the same way. The server numbers edits; the copy that typed also
 * saves the note's HTML, saying which number it includes.
 *
 * If the socket can't connect, `mode` becomes "plain" and the editor works on the HTML as it
 * always has. If the connection drops later, typing goes on in the shared document, edits are sent
 * over HTTP, and everything is merged on reconnecting.
 */

export type LiveMode =
  /** Finding out whether live editing is available; the note shows but can't be typed in yet */
  | "connecting"
  | "live"
  /** No live connection: edit and save the HTML */
  | "plain"
  /** Deleted, binned, or no longer shared with this person */
  | "gone";

export interface LiveState {
  mode: LiveMode;
  /** The shared document (null until joined, and for a viewer of a note nobody has opened live) */
  doc: Y.Doc | null;
  awareness: Awareness | null;
  role: NoteRole | null;
  /** False while the connection is down after having been live */
  online: boolean;
  /** Edits this copy hasn't got to the server yet */
  unsaved: boolean;
  /** Other people with the note open (not counting this person's other tabs) */
  people: NotePerson[];
}

export interface LiveNoteOptions {
  me: NotePerson;
  /** Signed out: reading a note that is open to anyone with its link */
  guest?: boolean;
  /** The note's text changed, here or elsewhere. `mine` is false when only others typed. */
  onHtml: (html: string, mine: boolean) => void;
  /** The server refused to keep something, and why */
  onError: (message: string) => void;
  /** True when nothing typed in plain mode is waiting to be saved, so switching to live is safe */
  isIdle: () => boolean;
}

type Bytes = ArrayBuffer | Uint8Array;
interface JoinReply {
  success: boolean;
  code?: "AUTH" | "GONE" | "RESET" | "READ_ONLY" | "INVALID" | "REJOIN" | "RETRY";
  role: NoteRole;
  epoch: number;
  seq: number;
  contentSeq: number;
  state?: Bytes;
  needsSeed?: boolean;
  content?: string;
}
interface RemoteUpdate {
  noteId: string;
  epoch: number;
  seq: number;
  update: Bytes;
}

const CONNECT_MS = 2500; // then plain editing starts, and live takes over when it can
const REPLY_MS = 8000;
const SEND_MS = 80; // collect keystrokes for this long per message
const CURSOR_MS = 100;
const HTML_MS = 300;
const SAVE_MS = 800; // save the HTML this long after the last keystroke…
const SAVE_MAX_MS = 5000; // …and at least this often while typing goes on
const HTTP_AFTER_MS = 3000; // a dropped connection usually returns sooner than this
const GAP_MS = 3000;
const RETRY_MS = 2000;
const KEEPALIVE_MAX = 60_000; // browsers cap what a closing page may still send at 64 KB

const bytes = (value: Bytes) => (value instanceof Uint8Array ? value : new Uint8Array(value));

/** The copy of each note that is on screen: a closing one mustn't leave the room a new one just joined */
const current = new Map<string, LiveNote>();

export class LiveNote {
  private state: LiveState = {
    mode: "connecting",
    doc: null,
    awareness: null,
    role: null,
    online: true,
    unsaved: false,
    people: [],
  };
  private listeners = new Set<(state: LiveState) => void>();
  private socket: Socket;
  private closed = false;
  private joined = false;
  private joining = false;
  private triedNewLogin = false;
  private unsupported = false; // connected, but the server doesn't know live notes
  private tooLarge = false; // the note doesn't fit in one message, so it can't be opened live

  private epoch = 0;
  private seq = 0; // every edit up to this one is in `doc`
  private ahead = new Set<number>(); // edits applied after a gap
  private early: RemoteUpdate[] | null = null; // arrived while joining

  private pending: Uint8Array[] = [];
  private sending: Uint8Array | null = null;

  private htmlStale = false;
  private typedSinceHtml = false;
  private savedHtml: string | null = null;
  private saveWanted = false;
  private saveDue = 0;
  private savingHtml = false;

  private timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(
    private noteId: string,
    private options: LiveNoteOptions,
  ) {
    this.socket = getSocket();
  }

  // ─── For the page ──────────────────────────────────────────────────────────

  getState = () => this.state;

  subscribe(listener: (state: LiveState) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  start() {
    current.set(this.noteId, this);
    const s = this.socket;
    s.on("connect", this.onConnect);
    s.on("disconnect", this.onDisconnect);
    s.on("connect_error", this.onConnectError);
    s.on("note:update", this.onRemoteUpdate);
    s.on("note:cursor", this.onRemoteCursor);
    s.on("note:peer-joined", this.onPeerJoined);
    s.on("note:peer-left", this.onPeerLeft);
    s.on("note:ready", this.onReady);
    s.on("note:reset", this.onReset);
    s.on("notes:access", this.onAccess);
    window.addEventListener("pagehide", this.onHide);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.after("connect", CONNECT_MS, () => this.goPlain());
    if (s.connected) void this.join();
    else if (isSocketUnreachable()) this.goPlain();
  }

  /** Fetch the note again and merge anything missed (the Refresh button) */
  async refresh() {
    if (this.state.mode !== "live" || !this.socket.connected) throw new Error("offline");
    await this.join();
    if (!this.joined && this.state.doc) throw new Error("offline");
  }

  /** Stop showing the note. Anything not saved yet is still sent. */
  close() {
    if (this.closed) return;
    if (this.htmlStale) this.reportHtml();
    this.closed = true;
    const s = this.socket;
    s.off("connect", this.onConnect);
    s.off("disconnect", this.onDisconnect);
    s.off("connect_error", this.onConnectError);
    s.off("note:update", this.onRemoteUpdate);
    s.off("note:cursor", this.onRemoteCursor);
    s.off("note:peer-joined", this.onPeerJoined);
    s.off("note:peer-left", this.onPeerLeft);
    s.off("note:ready", this.onReady);
    s.off("note:reset", this.onReset);
    s.off("notes:access", this.onAccess);
    window.removeEventListener("pagehide", this.onHide);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.listeners.clear();
    this.hideCursor();
    void this.finish();
  }

  // ─── Joining ───────────────────────────────────────────────────────────────

  private ask = (event: string, data: object): Promise<JoinReply> =>
    this.socket.timeout(REPLY_MS).emitWithAck(event, { noteId: this.noteId, ...data });

  private async join() {
    if (this.joining || this.closed || this.state.mode === "gone") return;
    this.joining = true;
    this.early = [];
    const wasPlain = this.state.mode === "plain";
    const doc = this.state.doc ?? new Y.Doc();
    try {
      let res = await this.ask("note:join", { clientId: doc.clientID, ...(this.options.guest ? { guest: true } : {}) });
      if (this.closed) return this.leave();
      if (!res.success) return this.refused(res.code);
      if (this.state.doc && res.epoch !== this.epoch) return this.restart();

      if (res.needsSeed && res.role === "viewer") {
        // Nobody who can edit has opened it live yet: the saved text is the note until then
        this.clear("connect");
        this.set({ mode: "live", role: res.role, online: true });
        return;
      }
      if (res.needsSeed) {
        res = await this.ask("note:seed", { epoch: res.epoch, update: htmlToUpdate(res.content || "") });
        if (this.closed) return this.leave();
        if (res.code === "INVALID") {
          this.tooLarge = true;
          this.leave();
          return this.goPlain();
        }
        if (!res.success) return this.refused(res.code);
      }
      // Something was typed in the plain editor meanwhile: let that save first
      if (wasPlain && !this.options.isIdle()) {
        this.leave();
        this.after("upgrade", RETRY_MS, this.upgrade);
        return;
      }

      this.epoch = res.epoch;
      if (res.state) Y.applyUpdate(doc, bytes(res.state), this);
      this.seq = Math.max(res.seq, this.state.doc ? this.seq : 0);
      this.ahead.clear();
      const early = this.early || [];
      this.early = null;
      this.joined = true;
      this.triedNewLogin = false;
      this.clear("connect");
      this.clear("http");
      this.clear("gap");
      if (!this.state.doc) this.adopt(doc);
      this.set({ mode: "live", role: res.role, online: true });
      early.forEach(this.onRemoteUpdate);

      // Edits the last connection may not have delivered. Sending one twice does no harm.
      this.requeue();
      this.send();
      this.shareCursor();
      if (this.canEdit() && res.contentSeq < this.seq) this.wantSave();
    } catch {
      // No answer. The first time, that may be a server from before live notes.
      if (this.closed) return;
      if (this.state.mode === "live") this.after("rejoin", RETRY_MS, () => void this.join());
      else {
        this.unsupported = this.socket.connected;
        this.goPlain();
      }
    } finally {
      this.early = null;
      this.joining = false;
    }
  }

  /** Start showing `doc`: listen for edits to it, and for where other people's cursors are */
  private adopt(doc: Y.Doc) {
    const awareness = new Awareness(doc);
    doc.on("update", this.onDocUpdate);
    awareness.on("update", this.onLocalCursor);
    awareness.on("change", this.onPeople);
    this.htmlStale = false;
    this.set({ doc, awareness });
  }

  private dropDoc() {
    const { doc, awareness } = this.state;
    if (!doc) return;
    this.hideCursor();
    awareness?.destroy();
    doc.off("update", this.onDocUpdate);
    this.pending = [];
    this.sending = null;
    this.savedHtml = null;
    this.saveWanted = false;
    this.htmlStale = false;
    ["send", "save", "html", "http", "gap"].forEach((t) => this.clear(t));
    this.set({ doc: null, awareness: null, people: [], unsaved: false });
    // The editor showing it lets go first
    setTimeout(() => doc.destroy(), 0);
  }

  /** The text was replaced from outside, or this copy holds an edit that can't be kept: load it fresh */
  private restart = () => {
    this.joined = false;
    this.leave();
    this.dropDoc();
    this.after("rejoin", 0, () => void this.join());
  };

  private refused(code: JoinReply["code"]) {
    this.joined = false;
    switch (code) {
      case "GONE":
        this.dropDoc();
        this.clear("connect");
        this.set({ mode: "gone" });
        return;
      case "AUTH":
        // Connected before signing in: connect again as this person, once
        if (!this.triedNewLogin) {
          this.triedNewLogin = true;
          this.socket.disconnect().connect();
        } else if (!this.state.doc) this.goPlain();
        return;
      case "READ_ONLY":
      case "RESET":
      case "INVALID":
        this.restart();
        return;
      default:
        this.after("rejoin", RETRY_MS, () => void this.join());
    }
  }

  private goPlain() {
    if (this.closed || this.state.mode !== "connecting") return;
    this.clear("connect");
    this.set({ mode: "plain" });
    if (this.socket.connected && !this.unsupported && !this.tooLarge) this.after("upgrade", RETRY_MS, this.upgrade);
  }

  /** From plain editing to live, once what was typed is saved */
  private upgrade = () => {
    if (this.closed || this.state.mode !== "plain" || this.unsupported || this.tooLarge || !this.socket.connected) return;
    if (this.options.isIdle()) void this.join();
    else this.after("upgrade", RETRY_MS, this.upgrade);
  };

  private leave() {
    const latest = current.get(this.noteId);
    if ((!latest || latest === this) && this.socket.connected) this.socket.emit("note:leave", { noteId: this.noteId });
  }

  // ─── Connection events ─────────────────────────────────────────────────────

  private onConnect = () => {
    this.unsupported = false;
    if (this.state.mode === "plain") this.after("upgrade", 500, this.upgrade);
    else void this.join();
  };

  private onDisconnect = () => {
    this.joined = false;
    this.requeue();
    const { awareness, mode, doc } = this.state;
    if (awareness) {
      const others = Array.from(awareness.getStates().keys()).filter((id) => id !== awareness.clientID);
      removeAwarenessStates(awareness, others, this);
    }
    if (mode === "live") this.set({ online: false });
    if (doc && this.pending.length) this.after("http", HTTP_AFTER_MS, this.sendOverHttp);
  };

  private onConnectError = () => this.goPlain();

  private onAccess = ({ noteId, role }: { noteId: string; role: NoteRole | null }) => {
    if (noteId !== this.noteId) return;
    if (!role) {
      this.dropDoc();
      this.joined = false;
      this.set({ mode: "gone" });
    } else if (this.state.mode === "gone") {
      this.set({ mode: "connecting" });
      void this.join();
    } else if (role !== this.state.role) {
      this.set({ role });
      if (role === "editor" && !this.state.doc) void this.join();
    }
  };

  private onReady = ({ noteId }: { noteId: string }) => {
    if (noteId === this.noteId && !this.state.doc) void this.join();
  };

  private onReset = ({ noteId, epoch }: { noteId: string; epoch: number }) => {
    if (noteId !== this.noteId || epoch === this.epoch) return;
    if (this.state.doc) this.restart();
  };

  // ─── Edits ─────────────────────────────────────────────────────────────────

  private canEdit = () => this.state.role === "owner" || this.state.role === "editor";

  private onDocUpdate = (update: Uint8Array, origin: unknown) => {
    this.htmlStale = true;
    this.after("html", HTML_MS, () => this.reportHtml(), true);
    if (origin === this) return;
    this.typedSinceHtml = true;
    this.pending.push(update);
    this.wantSave();
    this.syncUnsaved();
    if (this.joined) this.after("send", SEND_MS, this.send, true);
    else this.after("http", HTTP_AFTER_MS, this.sendOverHttp, true);
  };

  private onRemoteUpdate = (msg: RemoteUpdate) => {
    if (msg.noteId !== this.noteId) return;
    if (this.early) {
      this.early.push(msg);
      return;
    }
    const { doc } = this.state;
    if (!doc || msg.epoch !== this.epoch) return;
    try {
      Y.applyUpdate(doc, bytes(msg.update), this);
    } catch (err) {
      console.error("Couldn't apply an edit from another copy:", err);
    }
    this.have(msg.seq);
  };

  /** Edit number `seq` is in the document. A number that stays missing means fetching the note again. */
  private have(seq: number) {
    if (seq <= this.seq) return;
    this.ahead.add(seq);
    while (this.ahead.delete(this.seq + 1)) this.seq++;
    if (this.ahead.size === 0) this.clear("gap");
    else this.after("gap", GAP_MS, () => void this.join(), true);
  }

  private requeue() {
    if (this.sending) this.pending.unshift(this.sending);
    this.sending = null;
  }

  private takePending() {
    const update = this.pending.length === 1 ? this.pending[0] : Y.mergeUpdates(this.pending);
    this.pending = [];
    this.sending = update;
    return update;
  }

  private send = async () => {
    if (!this.joined || this.sending || this.pending.length === 0) return;
    const { doc } = this.state;
    const update = this.takePending();
    try {
      const res = await this.ask("note:update", { epoch: this.epoch, update });
      if (this.closed || this.state.doc !== doc) return;
      if (res.success) {
        this.sending = null;
        this.have(res.seq);
        this.syncUnsaved();
        if (this.pending.length) this.after("send", 0, this.send);
        else this.save();
        return;
      }
      if (res.code === "INVALID" || res.code === "READ_ONLY") {
        this.options.onError(
          res.code === "INVALID"
            ? "That change is too large to save, so it was undone. Try adding it in smaller parts."
            : "You can only view this note now, so your last change wasn't saved.",
        );
      }
      if (res.code === "REJOIN" || res.code === "RETRY" || res.code === "AUTH") {
        this.requeue();
        if (res.code === "RETRY") this.after("send", RETRY_MS, this.send);
        else this.after("rejoin", 0, () => void this.join());
        return;
      }
      this.refused(res.code);
    } catch {
      // No answer in time: it may or may not have arrived, so send it again
      if (this.closed || this.state.doc !== doc) return;
      this.requeue();
      this.after("send", RETRY_MS, this.send);
    }
  };

  /** The socket is down: get edits to the server anyway */
  private sendOverHttp = async () => {
    if (this.joined || this.sending || this.pending.length === 0 || this.closed) return;
    const { doc } = this.state;
    const update = this.takePending();
    try {
      const { seq } = await pushNoteUpdate(this.noteId, this.epoch, update);
      if (this.closed || this.state.doc !== doc) return;
      this.sending = null;
      this.have(seq);
      this.syncUnsaved();
      if (this.pending.length) this.after("http", RETRY_MS, this.sendOverHttp);
    } catch {
      // Joining again sorts out what the server thinks; until then keep the edit and keep trying
      if (this.closed || this.state.doc !== doc) return;
      this.requeue();
      this.after("http", HTTP_AFTER_MS * 2, this.sendOverHttp);
    }
  };

  // ─── The saved HTML ────────────────────────────────────────────────────────

  private reportHtml() {
    const { doc } = this.state;
    if (!doc) return "";
    const html = docToHtml(doc);
    if (this.htmlStale) this.options.onHtml(html, this.typedSinceHtml);
    this.htmlStale = false;
    this.typedSinceHtml = false;
    return html;
  }

  private wantSave() {
    const now = Date.now();
    if (!this.saveWanted) this.saveDue = now + SAVE_MAX_MS;
    this.saveWanted = true;
    this.after("save", Math.max(0, Math.min(SAVE_MS, this.saveDue - now)), () => void this.save());
  }

  private save = async () => {
    const { doc } = this.state;
    // Sending comes first: once the last edit is stored, this runs again
    if (!doc || !this.saveWanted || this.savingHtml || !this.canEdit() || this.pending.length || this.sending) return;
    if (this.timers.has("save")) return; // still typing
    const { epoch, seq } = this;
    const html = this.reportHtml();
    this.saveWanted = false;
    if (html === this.savedHtml) return this.syncUnsaved();
    this.savingHtml = true;
    try {
      await saveLiveNote(this.noteId, html, { epoch, seq });
      if (this.state.doc === doc) this.savedHtml = html;
    } catch (err) {
      if (this.closed || this.state.doc !== doc) return;
      const status = err instanceof NotesApiError ? err.status : 0;
      if (status === 409) this.after("rejoin", 0, () => void this.join());
      else if (status >= 400 && status < 500 && ![401, 408, 429].includes(status)) {
        this.savedHtml = html; // refused (say, too many images): asking again won't help
        this.options.onError((err as Error).message || "Couldn't save this change.");
      } else {
        this.saveWanted = true;
        this.after("save", RETRY_MS * 2, () => void this.save());
      }
    } finally {
      this.savingHtml = false;
      this.syncUnsaved();
      if (!this.closed && this.saveWanted && !this.timers.has("save")) this.wantSave();
    }
  };

  /** Deliver what is left after the note was closed in the app, then let go of it */
  private async finish() {
    const { doc, awareness } = this.state;
    const { epoch } = this;
    this.requeue();
    if (doc && this.canEdit() && (this.pending.length || this.saveWanted)) {
      const html = docToHtml(doc);
      try {
        if (this.pending.length) {
          const update = this.takePending();
          const res = this.joined ? await this.ask("note:update", { epoch, update }).catch(() => null) : null;
          this.have(res?.success ? res.seq : (await pushNoteUpdate(this.noteId, epoch, update)).seq);
        }
        await saveLiveNote(this.noteId, html, { epoch, seq: this.seq });
      } catch (err) {
        console.error("Couldn't save the last change to a note:", err);
      }
    }
    // Opened again meanwhile: the new copy is using the room
    if (current.get(this.noteId) === this) {
      this.leave();
      current.delete(this.noteId);
    }
    awareness?.destroy();
    doc?.destroy();
  }

  // The page may be about to close, with no time for a reply: send what isn't known to be saved
  private onHide = () => {
    const { doc } = this.state;
    if (!doc || !this.canEdit()) return;
    const unsent = [...(this.sending ? [this.sending] : []), ...this.pending];
    if (unsent.length) pushNoteUpdate(this.noteId, this.epoch, Y.mergeUpdates(unsent), { keepalive: true }).catch(() => {});
    if (!this.saveWanted) return;
    const html = this.reportHtml();
    // Too big to send while closing: the next copy to open sees the HTML is behind and saves it
    if (html.length < KEEPALIVE_MAX) {
      saveLiveNote(this.noteId, html, { epoch: this.epoch, seq: this.seq }, { keepalive: true }).catch(() => {});
    }
  };

  private onVisibility = () => {
    if (document.visibilityState === "hidden") this.onHide();
  };

  // ─── Other people's cursors ────────────────────────────────────────────────

  private onLocalCursor = (_change: unknown, origin: unknown) => {
    if (origin !== this) this.after("cursor", CURSOR_MS, () => this.shareCursor(), true);
  };

  private shareCursor() {
    const { awareness } = this.state;
    if (!awareness || !this.socket.connected || !awareness.getLocalState()) return;
    this.socket.emit("note:cursor", { noteId: this.noteId, update: encodeAwarenessUpdate(awareness, [awareness.clientID]) });
  }

  private hideCursor() {
    const { awareness } = this.state;
    if (!awareness) return;
    awareness.off("update", this.onLocalCursor);
    awareness.off("change", this.onPeople);
    awareness.setLocalState(null);
    if (this.joined) {
      this.socket.emit("note:cursor", { noteId: this.noteId, update: encodeAwarenessUpdate(awareness, [awareness.clientID]) });
    }
  }

  private onRemoteCursor = ({ noteId, update }: { noteId: string; update: Bytes }) => {
    const { awareness } = this.state;
    if (noteId !== this.noteId || !awareness) return;
    try {
      applyAwarenessUpdate(awareness, bytes(update), this);
    } catch {
      // A cursor that can't be read is not worth interrupting anyone for
    }
  };

  private onPeerJoined = ({ noteId }: { noteId: string }) => {
    if (noteId === this.noteId) this.shareCursor();
  };

  private onPeerLeft = ({ noteId, clientId }: { noteId: string; clientId: number }) => {
    const { awareness } = this.state;
    if (noteId === this.noteId && awareness && clientId !== awareness.clientID) removeAwarenessStates(awareness, [clientId], this);
  };

  private onPeople = () => {
    const people = new Map<string, NotePerson>();
    this.state.awareness?.getStates().forEach(({ user } = {}) => {
      if (!user || typeof user.userId !== "string" || user.userId === this.options.me.userId) return;
      people.set(user.userId, {
        userId: user.userId,
        name: String(user.name || "Someone").slice(0, 60),
        color: /^#[0-9a-f]{6}$/i.test(user.color) ? user.color : "#6b7280",
        picture: typeof user.picture === "string" && user.picture.startsWith("https://") ? user.picture : null,
      });
    });
    const next = Array.from(people.values()).sort((a, b) => a.userId.localeCompare(b.userId));
    if (JSON.stringify(next) !== JSON.stringify(this.state.people)) this.set({ people: next });
  };

  // ─── Small things ──────────────────────────────────────────────────────────

  private syncUnsaved() {
    const unsaved = this.pending.length > 0 || !!this.sending || this.saveWanted || this.savingHtml;
    if (unsaved !== this.state.unsaved) this.set({ unsaved });
  }

  private set(patch: Partial<LiveState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l(this.state));
  }

  /** Run `fn` after `ms`. One timer per name; `keep` leaves a running one alone instead of restarting it. */
  private after(name: string, ms: number, fn: () => void, keep = false) {
    if (this.closed || (keep && this.timers.has(name))) return;
    this.clear(name);
    this.timers.set(
      name,
      setTimeout(() => {
        this.timers.delete(name);
        fn();
      }, ms),
    );
  }

  private clear(name: string) {
    clearTimeout(this.timers.get(name));
    this.timers.delete(name);
  }
}
