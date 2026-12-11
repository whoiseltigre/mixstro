/** Only these paths may be returned to after sign-in: a shared opening (/o/<id>), a band page (/b/<id>) or a Board post someone shared (/board/<id>). */
export const RETURN_COOKIE = "mx_return";
export const isReturnPath = (p: string | undefined | null): p is string => Boolean(p && /^\/(o|b|board)\/\d{1,18}$/.test(p));

/**
 * Where /auth/callback may send someone after sign-in (?next=…). A fixed list, not a parsed
 * path: browsers read "/\evil.com" or paths with tabs and newlines as other sites, and a list
 * leaves nothing to get wrong. Today only Settings uses it (linking Google or Apple).
 */
const CALLBACK_NEXT = new Set(["/settings", "/discover"]);
export const callbackNext = (p: string | undefined | null): string | null => (p && (CALLBACK_NEXT.has(p) || isReturnPath(p)) ? p : null);
