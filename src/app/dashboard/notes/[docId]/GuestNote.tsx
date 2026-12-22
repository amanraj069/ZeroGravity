"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPublicNote, Note, NotesApiError } from "@/services/notesService";
import { getSocket } from "@/services/socketClient";
import NoteEditor from "../NoteEditor";
import NotesSkeleton from "../NotesSkeleton";
import NoteUnavailable, { problemFrom, type NoteProblem } from "../NoteUnavailable";

const nothing = () => {};

/**
 * One note, opened by its link while signed out. If its owner opened it to anyone with the link it
 * can be read, and follows edits live; otherwise this asks the visitor to log in.
 */
export default function GuestNote({ noteId }: { noteId: string }) {
  const [note, setNote] = useState<Note | null>(null);
  const [problem, setProblem] = useState<NoteProblem | null>(null);
  const wasOpen = useRef(false);

  const load = useCallback(async () => {
    try {
      const fetched = await fetchPublicNote(noteId);
      setNote((here) => ({
        ...fetched,
        loadedAt: here && here.content !== fetched.content ? Date.now() : here?.loadedAt,
      }));
      setProblem(null);
      wasOpen.current = true;
    } catch (err) {
      if (err instanceof NotesApiError && err.status === 404 && wasOpen.current) {
        // It was open here until now: its link was closed, or it was deleted
        wasOpen.current = false;
        setNote(null);
        setProblem("ended");
        return;
      }
      setProblem((before) => problemFrom(err, before));
      throw err;
    }
  }, [noteId]);

  useEffect(() => {
    load().catch(nothing);
  }, [load]);

  // A new title arrives here; the text comes through the live document
  useEffect(() => {
    const socket = getSocket();
    const onChanged = (msg: { noteId: string; patch: Partial<Note> | null }) => {
      if (msg.noteId !== noteId || !msg.patch) return;
      const { title, lastUpdatedDate } = msg.patch;
      setNote((here) => here && { ...here, title: title ?? here.title, lastUpdatedDate: lastUpdatedDate ?? here.lastUpdatedDate });
    };
    socket.on("notes:changed", onChanged);
    return () => {
      socket.off("notes:changed", onChanged);
    };
  }, [noteId]);

  const recheck = useCallback(() => void load().catch(nothing), [load]);

  if (!note) {
    if (!problem) return <NotesSkeleton isDocumentView />;
    const retry = () => {
      setProblem(null);
      recheck();
    };
    return <NoteUnavailable noteId={noteId} problem={problem} onRetry={retry} onRecheck={recheck} />;
  }

  return (
    <div className="relative flex h-[calc(100dvh-64px)] flex-1 flex-col overflow-hidden">
      <NoteEditor
        key={noteId}
        guest
        note={note}
        onChange={nothing}
        onToggleFavorite={nothing}
        onTrashNote={nothing}
        onDownloadNote={nothing}
        saving={false}
        onLiveContent={nothing}
        onLiveChange={nothing}
        isSaved={() => true}
        onRefresh={load}
        onGone={recheck}
        onSharing={nothing}
        onToggleSidebar={nothing}
        sidebarOpen={false}
        onBack={nothing}
        backLabel=""
        categories={[]}
        isTrash={false}
        allNotes={[]}
        onCreateCategory={async () => false}
      />
    </div>
  );
}
