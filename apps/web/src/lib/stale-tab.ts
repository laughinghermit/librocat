// A tab opened before a deploy keeps its deployment (skew.ts) until a full
// load: what it does about that when the person comes back to it
// (refresh-on-return.tsx). Pure, so tests/stale-tab.test.ts can check it.

/** What a returned tab does: carry on, reload now, or load the next link it follows in full. */
export type StaleAction = "stay" | "reload" | "full-links";

/**
 * `mine` is the deployment the page loaded with, `live` the one serving now
 * (null when unknown: off Vercel, or the check failed). Behind and idle, the
 * tab reloads at once; behind with something unsaved on screen, it never
 * interrupts: the next link it follows is a full load instead. `reloaded`
 * is the live id an earlier automatic reload already went for: a second
 * one for the same id would loop, so it waits for a link instead.
 */
export function staleAction({
  mine,
  live,
  busy,
  reloaded = null,
}: {
  mine: string | null;
  live: string | null;
  busy: boolean;
  reloaded?: string | null;
}): StaleAction {
  if (!mine || !live || mine === live) return "stay";
  return busy || reloaded === live ? "full-links" : "reload";
}

/** A form field as the page has it: enough to tell whether it holds unsaved input. */
export interface Field {
  focused: boolean;
  /** A text field's value and the one it loaded with. */
  value?: string;
  defaultValue?: string;
  /** A checkbox's or radio's state and the one it loaded with. */
  checked?: boolean;
  defaultChecked?: boolean;
}

/** Whether a field holds input a reload would lose: focused (someone is typing), or changed. */
export const fieldDirty = (f: Field) =>
  f.focused || f.value !== f.defaultValue || f.checked !== f.defaultChecked;

/** Whether the page has unsaved input: an open dialog or menu, or any dirty field. */
export const pageBusy = (fields: Field[], popupOpen: boolean) =>
  popupOpen || fields.some(fieldDirty);

/**
 * Whether a click on a link should leave as a full load: a plain click
 * (main button, no modifier) on a same-origin link that opens here.
 */
export function plainSameOriginClick({
  button,
  modified,
  target,
  download,
  origin,
  here,
}: {
  button: number;
  modified: boolean;
  target: string | null;
  download: boolean;
  origin: string;
  here: string;
}) {
  return (
    button === 0 && !modified && !download && (!target || target === "_self") && origin === here
  );
}
