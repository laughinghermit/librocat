/**
 * The folders open in the explorer's tree, as a set of their values
 * (`needs`, `needs/confirm`, `concepts/api/auth`, `files/pdf`): one level
 * opens at a time. Opening a folder adds it alone, so its own folders show
 * closed; closing one forgets everything under it, so it opens again one
 * level deep; and only the way down to where the screen is opens by itself.
 * With nothing remembered every folder is closed, the four roots too: the
 * tree is four rows until the person opens one, or lands on a deep address
 * (an IDE's "reveal": the folders above it open, nothing else). Pure.
 */

/**
 * Where what's open is remembered (sessionStorage, by library). The number
 * goes up when the default changes, so nothing kept under an older rule
 * (roots that opened by themselves) comes back.
 */
export const OPEN_STORE = "librocat:tree3";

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
