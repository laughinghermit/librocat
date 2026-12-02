/**
 * The folders open in the explorer's tree, as a set of their values
 * (`needs`, `concepts`, `concepts/api/auth`, `files/pdf`): one level
 * opens at a time. Opening a folder adds it alone, so its own folders show
 * closed; closing one forgets everything under it, so it opens again one
 * level deep; and only the way down to where the screen is opens by itself.
 * With nothing remembered every folder is closed, the four roots too: the
 * tree is four rows until the person opens one, or lands on a deep address
 * (an IDE's "reveal": the folders above it open, nothing else). Pure.
 */

/**
 * Where what's open is remembered: one small cookie per library (its name
 * ends with the library's id), so the server paints the tree as it was
 * left and a reload doesn't open it after the first paint. Path
 * `/dashboard`, SameSite=Lax, a year; written in the browser as the opens
 * change (no request of its own). Every tab of the browser shares it. The
 * number goes up when the rule changes, so nothing kept under an older one
 * comes back.
 */
export const OPEN_COOKIE = "librocat-open3";

/** The most opens a cookie keeps: past it, the oldest go (so its size stays small). */
export const OPEN_CAP = 40;

/** The cookie's name for one library. */
export const openCookieName = (library: string) => `${OPEN_COOKIE}.${library}`;

/** What's open as the cookie's value: the newest OPEN_CAP, each URI-encoded, joined by commas. */
export function encodeOpen(open: readonly string[]): string {
  return open.slice(-OPEN_CAP).map(encodeURIComponent).join(",");
}

/** A cookie's value back to what was open (not yet held to the rule: rememberedOpen does). */
export function decodeOpen(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(",").slice(-OPEN_CAP)) {
    try {
      const v = decodeURIComponent(part);
      if (v && v.length <= 600) out.push(v);
    } catch {
      // A part that isn't ours: left out.
    }
  }
  return out;
}

/** The line `document.cookie` takes to remember what's open in one library's tree. */
export const openCookieLine = (library: string, open: readonly string[]) =>
  `${openCookieName(library)}=${encodeOpen(open)}; Path=/dashboard; Max-Age=31536000; SameSite=Lax`;

/** The most folders the server reads for one paint of the tree (convex/explorer.ts tree). */
export const PAINT_FOLDERS = 12;

/**
 * What the server paints open (`open`), and what it reads for that: the
 * remembered opens held to the rule, plus the way down to the address
 * (`way`, lib/explorer.ts wayAbove). `folders`: the concepts' folders whose
 * insides it reads, the way first, then the shallowest remembered, at most
 * PAINT_FOLDERS (one past that paints closed and reads when pressed).
 * `periods`: History's branches on the way (read only where the address
 * says the viewer's zone). Pure: the layout and convex/explorer.ts agree.
 */
export function paintPlan(
  remembered: readonly string[],
  way: readonly string[],
): { open: string[]; folders: string[]; periods: string[] } {
  const open = revealWay(rememberedOpen(remembered), way);
  const pathOf = (v: string) => (v.startsWith("concepts/") ? v.slice(9) : null);
  const depth = (v: string) => v.split("/").length;
  const rest = open.filter((v) => !way.includes(v)).sort((a, b) => depth(a) - depth(b));
  const folders = [...new Set([...way, ...rest])]
    .map(pathOf)
    .filter((p): p is string => Boolean(p))
    .slice(0, PAINT_FOLDERS);
  const periods = way.filter((v) => v === "history" || /^(year|month|week):/.test(v));
  return { open, folders, periods };
}

/** What was remembered, held to the rule; nothing (or nothing readable): all closed. */
export function rememberedOpen(kept: unknown): string[] {
  if (!Array.isArray(kept)) return [];
  return settleOpen(
    [],
    kept.filter((v): v is string => typeof v === "string"),
  );
}

/** Whether `value` is somewhere under the folder `over`. */
const under = (value: string, over: string) => value.startsWith(`${over}/`);

/** `value` opens: it alone, whatever is under it stays closed. */
export function openFolder(open: readonly string[], value: string): string[] {
  return open.includes(value) ? [...open] : [...open, value];
}

/** `value` closes, and so does every folder under it: opened again, it shows one level. */
export function closeFolder(open: readonly string[], value: string): string[] {
  return open.filter((v) => v !== value && !under(v, value));
}

/** The way down to where the screen is opens (each folder of `way`), and nothing beside it. */
export function revealWay(open: readonly string[], way: readonly string[]): string[] {
  return [...new Set([...open, ...way])];
}

/**
 * What the tree's own toggles ask for (`next`), held to the rule: a folder
 * that left the set closes with everything under it, and no folder is open
 * under a closed one.
 */
export function settleOpen(was: readonly string[], next: readonly string[]): string[] {
  let now = [...next];
  for (const v of was) if (!next.includes(v)) now = closeFolder(now, v);
  return now.filter((v) => {
    const parts = v.split("/");
    return parts.every((_, i) => i === 0 || now.includes(parts.slice(0, i).join("/")));
  });
}
