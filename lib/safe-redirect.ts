// Where to send someone after sign-in, from a `next` value they could have
// edited. Only paths on this site pass: no other origins, no protocol-relative
// "//host", no backslash tricks ("/\host" is treated as "//host" by browsers),
// no control characters. Anything else falls back to the feed.

export const DEFAULT_AFTER_SIGN_IN = "/feed";

export function safeRedirectPath(raw: unknown, fallback = DEFAULT_AFTER_SIGN_IN): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    const base = "http://founda.invalid";
    const url = new URL(raw, base);
    if (url.origin !== base) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
