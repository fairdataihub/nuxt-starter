const FALLBACK = "/app/dashboard";
const BASE = "http://localhost";

/**
 * Returns a safe, same-origin path to redirect to, or the fallback.
 * Rejects absolute URLs, protocol-relative URLs (`//evil.com`),
 * backslash tricks (`/\evil.com`), and control-character variants.
 */
export function safeRedirect(target: unknown, fallback = FALLBACK): string {
  if (typeof target !== "string" || !target.startsWith("/")) return fallback;

  // Browsers treat `\` as `/` and strip tabs/newlines, so reject them outright
  // oxlint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001F\u007F]/.test(target) || target.startsWith("//")) {
    return fallback;
  }

  try {
    const url = new URL(target, BASE);

    // Dot-segments can normalize to `//host` (e.g. `/..//evil.com`)
    if (url.origin !== BASE || url.pathname.startsWith("//")) return fallback;

    // Rebuild from parsed parts so only a normalized path is ever used
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
