"use client";

import { useEffect } from "react";
import { isChunkLoadError, reloadOnceForChunk } from "@/lib/chunkReload";

/**
 * Last resort, when the root layout itself fails (so no app shell, no stylesheet): a plain screen
 * with a reload, in place of the browser's blank "Application error". Inline styles on purpose.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const chunk = isChunkLoadError(error);
  useEffect(() => {
    console.error(error);
    if (chunk) reloadOnceForChunk();
  }, [error, chunk]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a0a",
          color: "#e5e5e5",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          padding: 24,
          textAlign: "center",
        }}
      >
        <div style={{ maxWidth: 360 }}>
          <h1 style={{ fontSize: 18, fontWeight: 500, margin: "0 0 8px", color: "#fff" }}>
            {chunk ? "ZeroGravity didn't finish loading" : "Something went wrong"}
          </h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, margin: "0 0 20px", color: "#a3a3a3" }}>
            {chunk
              ? "Part of the app couldn't be downloaded, usually a slow connection or a new version. Reloading fixes it."
              : "The app hit an error. Reloading usually fixes it."}
          </p>
          <button
            type="button"
            onClick={() => location.reload()}
            style={{
              height: 36,
              padding: "0 16px",
              borderRadius: 8,
              border: 0,
              background: "#fff",
              color: "#111",
              fontSize: 14,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
