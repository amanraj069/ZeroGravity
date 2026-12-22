"use client";

import { useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import NotesSkeleton from "../NotesSkeleton";
import NotesApp from "../NotesApp";
import GuestNote from "./GuestNote";

export default function NoteDocPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const params = useParams();
  const docId = params.docId as string;

  if (authLoading) {
    return <NotesSkeleton isDocumentView />;
  }

  // Signed out, a note's link still works if its owner opened it to anyone
  if (!isLoggedIn) {
    return <GuestNote noteId={docId} />;
  }

  return <NotesApp initialDocId={docId} />;
}
