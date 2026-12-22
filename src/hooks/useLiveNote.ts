"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { LiveNote, type LiveNoteOptions, type LiveState } from "@/lib/liveNote";
import type { NotePerson } from "@/app/dashboard/notes/extensions";

const CONNECTING: LiveState = {
  mode: "connecting",
  doc: null,
  awareness: null,
  role: null,
  online: true,
  unsaved: false,
  people: [],
};

// Cursor colours: dark enough for the white name on them, in both themes
const COLORS = ["#2563eb", "#dc2626", "#047857", "#b45309", "#7c3aed", "#be185d", "#0e7490", "#4338ca"];
const colorFor = (userId: string) => COLORS[Array.from(userId).reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length];

/** Keeps the open note in step with its other open copies (see lib/liveNote.ts) */
export function useLiveNote(noteId: string, enabled: boolean, options: Omit<LiveNoteOptions, "me">) {
  const { user, isLoggedIn } = useAuth();
  const me = useMemo<NotePerson>(
    () => ({
      userId: user?.userId || "",
      name: [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.username || "Someone",
      color: colorFor(user?.userId || ""),
      picture: user?.profilePicture || null,
    }),
    [user?.userId, user?.firstName, user?.lastName, user?.username, user?.profilePicture],
  );
  const [state, setState] = useState(CONNECTING);
  const [note, setNote] = useState<LiveNote | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const meRef = useRef(me);
  meRef.current = me;

  useEffect(() => {
    // Signed out, a note opened by its link is followed without saying who is reading
    if (!enabled || (isLoggedIn && !me.userId)) return;
    const live = new LiveNote(noteId, {
      me: meRef.current,
      guest: !isLoggedIn,
      onHtml: (...args) => latest.current.onHtml(...args),
      onError: (...args) => latest.current.onError(...args),
      isIdle: () => latest.current.isIdle(),
    });
    live.subscribe(setState);
    setNote(live);
    live.start();
    return () => {
      live.close();
      setNote(null);
      setState(CONNECTING);
    };
  }, [noteId, enabled, me.userId, isLoggedIn]);

  return { ...state, me, refresh: () => note?.refresh() };
}
