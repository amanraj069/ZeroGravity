"use client";

import { useEffect } from "react";
import { isChunkLoadError, reloadOnceForChunk } from "@/lib/chunkReload";

/**
 * Catches chunk failures that never reach an error boundary (a lazy import inside an event handler,
 * a prefetch) and reloads once, so a timed-out download doesn't leave a page half working.
 */
export default function ChunkErrorRecovery() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      if (isChunkLoadError(e.error ?? e.message)) reloadOnceForChunk();
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      if (isChunkLoadError(e.reason)) reloadOnceForChunk();
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
