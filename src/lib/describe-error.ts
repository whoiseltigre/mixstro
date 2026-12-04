/** What was thrown isn't always an Error (a plain object, a string, undefined): never let reading it throw. */
export function describeError(error: unknown) {
  const e = (error ?? {}) as { name?: unknown; message?: unknown; digest?: unknown; stack?: unknown };
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  let message = str(e.message);
  if (!message) {
    try {
      message = typeof error === "string" ? error : JSON.stringify(error) ?? String(error);
    } catch {
      message = String(error);
    }
  }
  return { name: str(e.name) || typeof error, message, digest: str(e.digest) || undefined, stack: str(e.stack) || undefined };
}
