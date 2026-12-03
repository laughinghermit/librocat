/**
 * The folders open in the explorer's tree, as a set of their values
 * (`needs`, `concepts`, `concepts/api/auth`, `files/pdf`): one level
 * opens at a time. Opening a folder adds it alone, so its own folders show
 * closed; closing one forgets everything under it, so it opens again one
 * level deep; and only the way down to where the screen is opens by itself.
 * The tree opens along the path to what the pane shows, and stays as the
 * person leaves it while they move around (in memory, nothing stored); a
 * reload shows that path open and everything else closed: the four roots
 * are four rows until the person opens one, or lands on a deep address (an
 * IDE's "reveal": the folders above it open, nothing else). Pure.
 */

/** The most folders the server reads for one paint of the tree (convex/explorer.ts tree). */
export const PAINT_FOLDERS = 12;

/**
 * What the server paints open (`open`), and what it reads for that: the way
 * down to the address (`way`, lib/explorer.ts wayAbove). `folders`: the
 * concepts' folders on the way whose insides it reads, at most
 * PAINT_FOLDERS (one past that paints closed and reads when pressed).
 * `periods`: History's branches on the way (read only where the address
 * says the viewer's zone). Pure: the layout and convex/explorer.ts agree.
 */
export function paintPlan(way: readonly string[]): {
  open: string[];
  folders: string[];
  periods: string[];
} {
  const open = [...new Set(way)];
  const folders = open
    .filter((v) => v.startsWith("concepts/"))
    .map((v) => v.slice(9))
    .slice(0, PAINT_FOLDERS);
  const periods = open.filter((v) => v === "history" || /^(year|month|week):/.test(v));
  return { open, folders, periods };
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
