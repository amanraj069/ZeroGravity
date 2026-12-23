"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe, Link2, Loader2, Lock } from "lucide-react";
import Modal, { modalButtonPrimary, modalButtonSecondary, modalField, modalFieldError, useModalClose } from "@/components/ui/Modal";
import { emptyText, metaText } from "@/lib/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  changeNoteRole,
  fetchNoteAccess,
  noteErrorText,
  setNoteLinkRole,
  shareNote,
  unshareNote,
  type LinkRole,
  type Note,
  type NoteAccess,
} from "@/services/notesService";
import PersonPicture from "./components/PersonPicture";

type Role = NoteAccess["role"];

/** The heading over each of the dialog's three parts */
const sectionLabel = "text-sm font-medium text-gray-900 dark:text-white";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ROLES = { editor: "Can edit", viewer: "Can view" };

/**
 * A dropdown that reads as plain words with an arrow right after them, whatever its longest choice
 * is, so every one in the dialog lines up. The real select lies on top, unseen.
 */
function Picker<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
  className = "",
}: {
  value: T;
  options: Partial<Record<T, string>>;
  onChange: (value: T) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center gap-1 rounded text-sm text-gray-900 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gray-400 dark:text-gray-100 dark:has-[:focus-visible]:ring-white/40 ${className}`}
    >
      <span aria-hidden>{options[value]}</span>
      {/* The arrow is drawn 3px inside its box; this puts it on the dialog's right edge */}
      <ChevronDown aria-hidden size={14} className="-mr-[3px] shrink-0 text-gray-400" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        aria-label={label}
        disabled={disabled}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-default dark:[color-scheme:dark]"
      >
        {(Object.keys(options) as T[]).map((option) => (
          <option key={option} value={option}>
            {options[option]}
          </option>
        ))}
      </select>
    </span>
  );
}

/** What each link setting means, said under it */
const LINK_MEANS = {
  restricted: "Only people added here can open the link.",
  viewer: "Anyone on the internet with the link can read it.",
  editor: "Anyone with the link can read it, and edit it once logged in.",
};

/** Whether the note's link works for everyone or only the people added, as in Google Docs */
function LinkAccess({ role, onChange }: { role: LinkRole; onChange: (role: LinkRole) => void }) {
  const Icon = role ? Globe : Lock;
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-white/[0.06] dark:text-gray-300">
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1">
        {/* The smallest phones can't fit both side by side */}
        <div className="flex min-h-5 items-center justify-between gap-x-3 max-[379px]:flex-col max-[379px]:items-start max-[379px]:gap-y-1">
          <Picker
            value={role ? "anyone" : "restricted"}
            options={{ restricted: "Restricted", anyone: "Anyone with the link" }}
            onChange={(who) => onChange(who === "anyone" ? "viewer" : null)}
            label="Who the link works for"
          />
          {role && <Picker value={role} options={ROLES} onChange={onChange} label="What anyone with the link can do" />}
        </div>
        <p className={`mt-0.5 text-balance ${metaText}`} aria-live="polite">
          {LINK_MEANS[role ?? "restricted"]}
        </p>
      </div>
    </div>
  );
}

/** Closes the dialog. Steps back while an address is typed, so it isn't taken for "Share". */
function DoneButton({ quiet }: { quiet: boolean }) {
  const close = useModalClose();
  return (
    <button type="button" onClick={() => close?.()} className={`${quiet ? modalButtonSecondary : modalButtonPrimary} !h-9`}>
      Done
    </button>
  );
}

/** Share one of your notes with people by email or by its link, and manage who can open it */
export default function ShareNoteModal({
  note,
  onClose,
  onChange,
}: {
  note: Pick<Note, "_id" | "title" | "linkRole">;
  onClose: () => void;
  /** Who can open the note changed: the note itself keeps the count and the link setting */
  onChange: (sharing: Pick<Note, "sharedCount" | "linkRole">) => void;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [people, setPeople] = useState<NoteAccess[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("editor");
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);
  /** The person whose access is being changed */
  const [changing, setChanging] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const linkSaves = useRef<Promise<void>>(Promise.resolve());
  const linkPicks = useRef(0);
  /** What the server last had, to go back to if a change fails */
  const savedLinkRole = useRef<LinkRole>(note.linkRole ?? null);

  const load = () => {
    setLoadError(false);
    fetchNoteAccess(note._id)
      .then(({ data, linkRole }) => {
        setPeople(data);
        onChange({ sharedCount: data.length });
        if (linkRole === undefined || linkPicks.current) return;
        savedLinkRole.current = linkRole;
        onChange({ linkRole });
      })
      .catch(() => setLoadError(true));
  };
  useEffect(load, [note._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = (next: NoteAccess[]) => {
    setPeople(next);
    onChange({ sharedCount: next.length });
  };

  // Shown at once. Changes are sent one after another, so the last one picked is the one that stays.
  const changeLink = (linkRole: LinkRole) => {
    const pick = ++linkPicks.current;
    onChange({ linkRole });
    linkSaves.current = linkSaves.current.then(async () => {
      try {
        await setNoteLinkRole(note._id, linkRole);
        savedLinkRole.current = linkRole;
      } catch (err) {
        if (pick === linkPicks.current) onChange({ linkRole: savedLinkRole.current });
        showToast(noteErrorText(err, "Couldn't change who the link works for. Please try again."), "error");
      }
    });
  };

  const share = async (e: React.FormEvent) => {
    e.preventDefault();
    const to = email.trim();
    if (!EMAIL.test(to)) {
      setError("Enter their email address, like name@example.com.");
      inputRef.current?.focus();
      return;
    }
    setSharing(true);
    setError("");
    try {
      const { data, invited, emailed } = await shareNote(note._id, to, role);
      show(data);
      setEmail("");
      let message = "Shared. They'll find it in their inbox and under Shared.";
      if (invited) {
        message = emailed
          ? "Invite sent. The note opens for them once they join with this email."
          : "Added, but the email didn't go out. Send them the link yourself.";
      }
      showToast(
        message,
        invited && !emailed ? "info" : "success",
      );
    } catch (err) {
      setError(noteErrorText(err, "Couldn't share the note. Check your connection and try again."));
    } finally {
      setSharing(false);
      inputRef.current?.focus();
    }
  };

  const change = async (person: NoteAccess, action: () => Promise<NoteAccess[]>) => {
    setChanging(person.email);
    try {
      show(await action());
    } catch (err) {
      showToast(noteErrorText(err, "Couldn't change their access. Please try again."), "error");
    } finally {
      setChanging(null);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/dashboard/notes/${note._id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      showToast("Couldn't copy the link.", "error");
    }
  };

  return (
    <Modal
      title="Share note"
      onClose={onClose}
      closeOnBackdrop={!email}
      footer={
        <>
          {/* Wide enough for both labels, so it doesn't change size when clicked */}
          <button type="button" onClick={() => void copyLink()} className={`${modalButtonSecondary} !h-9 min-w-[7.5rem]`}>
            {copied ? <Check size={15} /> : <Link2 size={15} />}
            {copied ? "Copied" : "Copy link"}
          </button>
          <DoneButton quiet={!!email.trim()} />
        </>
      }
    >
      <div className="px-5 pb-4 pt-4 sm:px-6">
        <form onSubmit={share} noValidate>
          <label htmlFor="share-email" className={sectionLabel}>
            Add people by email
          </label>
          <div className="mt-2.5 flex flex-wrap gap-2 min-[420px]:flex-nowrap">
            <div
              className={`${modalField} flex min-w-0 !p-0 focus-within:border-gray-400 dark:focus-within:border-white/30 ${error ? modalFieldError : ""}`}
            >
              <input
                id="share-email"
                ref={inputRef}
                type="email"
                autoFocus
                autoComplete="off"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="name@example.com"
                aria-invalid={!!error}
                aria-describedby={error ? "share-error" : undefined}
                className="min-w-0 flex-1 !bg-transparent px-3 text-sm outline-none"
              />
              <Picker
                value={role}
                options={ROLES}
                onChange={setRole}
                label="What they can do"
                className="self-stretch !rounded-none border-l border-gray-200 px-3 dark:border-white/10"
              />
            </div>
            <button type="submit" disabled={sharing || !email.trim()} className={`${modalButtonPrimary} shrink-0 max-[419px]:ml-auto`}>
              {sharing && <Loader2 size={14} className="animate-spin" />}
              Share
            </button>
          </div>
          {error && (
            <p id="share-error" role="alert" className="mt-2 text-xs text-red-500 dark:text-red-400">
              {error}
            </p>
          )}
        </form>

        <h3 className={`mb-1 mt-5 ${sectionLabel}`}>Who can open it</h3>
        <ul className="divide-y divide-gray-100 dark:divide-white/[0.06]">
          <li className="flex items-center gap-3 py-2.5">
            <PersonPicture picture={user?.profilePicture} />
            <span className="min-w-0 flex-1 truncate text-sm text-gray-900 dark:text-white">
              {[user?.firstName, user?.lastName].filter(Boolean).join(" ")} (you)
            </span>
            <span className={metaText}>Owner</span>
          </li>
          {people?.map((person) => (
            <li
              key={person.email}
              className={`flex items-center gap-3 py-2.5 ${changing === person.email ? "opacity-60" : ""}`}
            >
              <PersonPicture picture={person.profilePicture} />
              {/* A long address takes a second line, from its @, so it can always be read in full */}
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="line-clamp-2 text-sm text-gray-900 dark:text-white">
                  {person.name || (
                    <>
                      {person.email.split("@")[0]}
                      <wbr />@{person.email.split("@")[1]}
                    </>
                  )}
                </span>
                <span className={`line-clamp-2 ${metaText}`}>{person.pending ? "Hasn't joined yet" : person.email}</span>
              </span>
              <Picker<Role | "remove">
                value={person.role}
                options={{ ...ROLES, remove: "Remove access" }}
                disabled={changing !== null}
                onChange={(next) =>
                  void change(person, () =>
                    next === "remove" ? unshareNote(note._id, person.email) : changeNoteRole(note._id, person.email, next),
                  )
                }
                label={`What ${person.name || person.email} can do`}
              />
            </li>
          ))}
          {!people && !loadError && (
            <li className="flex items-center gap-3 py-2.5" aria-hidden>
              <span className="h-8 w-8 rounded-full bg-gray-100 dark:bg-white/[0.06]" />
              <span className="h-3 w-32 rounded bg-gray-100 dark:bg-white/[0.06]" />
            </li>
          )}
        </ul>
        {loadError && (
          <p className={`${emptyText} py-2`}>
            Couldn&apos;t load who has access.{" "}
            <button type="button" onClick={load} className="font-medium text-gray-900 underline underline-offset-2 dark:text-white">
              Try again
            </button>
          </p>
        )}

        {/* Undefined: a server from before links could be opened to anyone */}
        {note.linkRole !== undefined && (
          <>
            <h3 className={`mb-1 mt-5 ${sectionLabel}`}>General access</h3>
            <LinkAccess role={note.linkRole} onChange={changeLink} />
          </>
        )}
      </div>
    </Modal>
  );
}
