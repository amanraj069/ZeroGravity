"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Link2, Loader2, X } from "lucide-react";
import Modal, { modalButtonPrimary, modalButtonSecondary, modalField, modalFieldError } from "@/components/ui/Modal";
import { btnIcon, emptyText, metaText } from "@/lib/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  changeNoteRole,
  fetchNotePeople,
  noteErrorText,
  shareNote,
  unshareNote,
  type Note,
  type NoteAccess,
} from "@/services/notesService";
import PersonPicture from "./components/PersonPicture";

type Role = NoteAccess["role"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function RolePicker({
  value,
  onChange,
  label,
  disabled,
  className = "",
}: {
  value: Role;
  onChange: (role: Role) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <span className={`relative inline-flex shrink-0 items-center ${className}`}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Role)}
        aria-label={label}
        disabled={disabled}
        className="h-full w-full cursor-pointer appearance-none !bg-transparent pl-3 pr-7 text-sm text-gray-700 outline-none disabled:opacity-60 dark:text-gray-200 dark:[color-scheme:dark]"
      >
        <option value="editor">Can edit</option>
        <option value="viewer">Can view</option>
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2 text-gray-400" />
    </span>
  );
}

/** Share one of your notes with people by email, and manage who can open it */
export default function ShareNoteModal({
  note,
  onClose,
  onCountChange,
}: {
  note: Pick<Note, "_id" | "title">;
  onClose: () => void;
  onCountChange: (count: number) => void;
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

  const load = () => {
    setLoadError(false);
    fetchNotePeople(note._id)
      .then(setPeople)
      .catch(() => setLoadError(true));
  };
  useEffect(load, [note._id]);

  const show = (next: NoteAccess[]) => {
    setPeople(next);
    onCountChange(next.length);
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
      showToast(
        !invited
          ? "Shared. They'll find it in their inbox and under Shared."
          : emailed
            ? "Invite sent. The note opens for them once they join with this email."
            : "Added, but the email didn't go out. Send them the link yourself.",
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
    <Modal title="Share note" onClose={onClose} closeOnBackdrop={!email}>
      <div className="px-5 pb-5 pt-4 sm:px-6">
        <form onSubmit={share} noValidate>
          <label htmlFor="share-email" className={emptyText}>
            Add people by email. Everyone sees changes as they are typed.
          </label>
          <div className="mt-3 flex flex-wrap gap-2 min-[420px]:flex-nowrap">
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
              <RolePicker
                value={role}
                onChange={setRole}
                label="What they can do"
                className="border-l border-gray-200 dark:border-white/10"
              />
            </div>
            <button type="submit" disabled={sharing || !email.trim()} className={`${modalButtonPrimary} shrink-0 max-[419px]:w-full`}>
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

        <h3 className="mb-1 mt-5 text-sm font-medium text-gray-900 dark:text-white">Who can open it</h3>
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
              className={`flex items-center gap-3 py-2.5 max-[419px]:items-start ${changing === person.email ? "opacity-60" : ""}`}
            >
              <PersonPicture picture={person.profilePicture} />
              {/* Small phones: what they can do goes under the name, so the address has room */}
              <span className="flex min-w-0 flex-1 items-center gap-3 max-[419px]:flex-col max-[419px]:items-start max-[419px]:gap-0.5">
                <span className="min-w-0 flex-1 max-[419px]:w-full max-[419px]:flex-none">
                  <span className="block truncate text-sm text-gray-900 dark:text-white">{person.name || person.email}</span>
                  <span className={`block truncate ${metaText}`}>
                    {person.pending ? "Invited, hasn't joined yet" : person.email}
                  </span>
                </span>
                <RolePicker
                  value={person.role}
                  disabled={changing !== null}
                  onChange={(next) => void change(person, () => changeNoteRole(note._id, person.email, next))}
                  label={`What ${person.name || person.email} can do`}
                  className="h-8 max-[419px]:-ml-3 max-[419px]:h-7"
                />
              </span>
              <button
                type="button"
                disabled={changing !== null}
                onClick={() => void change(person, () => unshareNote(note._id, person.email))}
                aria-label={`Remove ${person.name || person.email}`}
                title="Remove access"
                className={`${btnIcon} -ml-2`}
              >
                <X size={16} />
              </button>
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => void copyLink()} className={modalButtonSecondary}>
            {copied ? <Check size={15} /> : <Link2 size={15} />}
            {copied ? "Copied" : "Copy link"}
          </button>
          <p className={`${metaText} min-w-0 flex-1`}>The link only works for people added here.</p>
        </div>
      </div>
    </Modal>
  );
}
