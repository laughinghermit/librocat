/**
 * The one delay rule for waiting states (docs/design.md, "Waiting"): an
 * indicator appears only once the work has run SHOW_AFTER ms, so a quick
 * one shows nothing, and once shown stays at least MIN_SHOWN ms, so it
 * never flickers. Pure; `useShownAfter` (components/ui/nav-progress.tsx)
 * runs it on timers.
 */

export const SHOW_AFTER = 150;
export const MIN_SHOWN = 300;

export type PendingClock = {
  /** When the work began (ms). */
  started: number;
  /** When it ended, or null while it runs. */
  ended: number | null;
  /** When the indicator appeared, or null if it hasn't. */
  appeared: number | null;
  now: number;
};

/** Whether the indicator shows now, and when to ask again (null: nothing changes by itself). */
export function shownAt({ started, ended, appeared, now }: PendingClock): {
  shown: boolean;
  next: number | null;
} {
  if (appeared === null) {
    if (ended !== null) return { shown: false, next: null };
    if (now - started >= SHOW_AFTER) return { shown: true, next: null };
    return { shown: false, next: started + SHOW_AFTER };
  }
  if (ended === null) return { shown: true, next: null };
  if (now - appeared >= MIN_SHOWN) return { shown: false, next: null };
  return { shown: true, next: appeared + MIN_SHOWN };
}

/**
 * Whether a dialog refuses a close while its action runs: Escape, a press
 * outside or Cancel would otherwise close it mid-action and hide what
 * follows (components/confirm-button.tsx). Opening is never refused.
 */
export function refusesClose(nextOpen: boolean, busy: boolean): boolean {
  return !nextOpen && busy;
}
