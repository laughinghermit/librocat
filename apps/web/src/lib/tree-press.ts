/**
 * What pressing a row of the explorer's tree does, a file explorer's
 * contract (Windows Explorer, Finder, VS Code). Pure; explorer.tsx asks it
 * for every row, the four roots and every depth alike.
 *
 * 1. A row's name or icon shows it in the pane, always; a closed folder
 *    also opens one level in the tree. It never only folds.
 * 2. The chevron opens or closes in the tree alone: the pane and the mark
 *    stay.
 * 3. The name of the row the pane already shows (the marked one) opens or
 *    closes it, and the pane stays: the only press on a name that folds.
 *    A file shown already stays as it is.
 * A modified press (Ctrl, ⌘, Shift, a middle button) is the browser's: a
 * new tab or window, the tree left as it is.
 */

export type RowKind = "root" | "folder" | "file" | "more";

export type PressIn = {
  kind: RowKind;
  /** It has rows inside (a chevron). */
  branch: boolean;
  /** Open in the tree now. */
  open: boolean;
  /** The row the pane shows (marked). */
  selected: boolean;
  /** The press was on the chevron. */
  onChevron: boolean;
  /** Ctrl, ⌘, Shift, or not the main button. */
  modified: boolean;
};

export type PressOut = {
  /** Follow the row's link: the pane shows it. */
  go: boolean;
  /** What happens to it in the tree. */
  open: "open" | "close" | "keep";
  /** The browser does it all (a new tab): nothing here acts. */
  native?: boolean;
};

export function pressOf(p: PressIn): PressOut {
  if (p.modified) return { go: true, open: "keep", native: true };
  const toggle = p.branch ? (p.open ? "close" : "open") : "keep";
  if (p.onChevron) return { go: false, open: toggle };
  if (p.selected) return { go: false, open: toggle };
  return { go: true, open: p.branch && !p.open ? "open" : "keep" };
}
