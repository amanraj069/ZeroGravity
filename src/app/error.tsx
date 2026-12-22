"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { isChunkLoadError, reloadOnceForChunk } from "@/lib/chunkReload";

/**
 * A page crashed. The app shell (sidebar, top bar) stays, and this takes the page's place.
 * A script that failed to download is fixed by a reload, so that happens on its own, once.
 */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const chunk = isChunkLoadError(error);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    console.error(error);
    if (chunk && reloadOnceForChunk()) setReloading(true);
  }, [error, chunk]);

  let title = "Something went wrong";
  if (reloading) title = "Reloading…";
  else if (chunk) title = "This page didn't finish loading";

  return (
    <div className="flex min-h-[60vh] flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm text-center">
        <span className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-700 ring-1 ring-gray-200/70 dark:bg-white/[0.06] dark:text-gray-200 dark:ring-white/10">
          {reloading ? <RotateCw className="h-5 w-5 animate-spin" /> : <AlertTriangle className="h-5 w-5" />}
        </span>
        <h1 className="text-lg font-medium text-gray-900 dark:text-white">
          {title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
          {chunk
            ? "Part of the page couldn't be downloaded, usually a slow connection or a new version of the app. Reloading fixes it."
            : "This page hit an error. Try again, or reload if it keeps happening."}
        </p>
        {!reloading && (
          <div className="mt-5 flex justify-center gap-2">
            {!chunk && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-9 items-center rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]"
              >
                Try again
              </button>
            )}
            <button
              type="button"
              onClick={() => location.reload()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gray-900 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
            >
              <RotateCw className="h-4 w-4" />
              Reload
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
