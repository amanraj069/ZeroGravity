/**
 * Reads an answer that may arrive with progress (the backend's utils/progressStream): one JSON
 * object per line, any number of `progress` lines and then one `result`. A server that doesn't
 * send progress answers with plain JSON, which is returned as it is.
 */
export const PROGRESS_TYPE = "application/x-ndjson";

export async function readWithProgress<Result, Progress>(
  response: Response,
  onProgress: (progress: Progress) => void,
): Promise<Result> {
  if (!response.body || !(response.headers.get("content-type") ?? "").includes(PROGRESS_TYPE)) {
    return response.json();
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let result: Result | undefined;
  const readLine = (line: string) => {
    if (!line.trim()) return;
    const { type, ...rest } = JSON.parse(line);
    if (type === "progress") onProgress(rest as Progress);
    else if (type === "result") result = rest as Result;
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += value;
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    lines.forEach(readLine);
  }
  readLine(pending);
  if (!result) throw new Error("The connection dropped before the answer arrived.");
  return result;
}
