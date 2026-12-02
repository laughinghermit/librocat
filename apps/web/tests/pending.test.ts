/**
 * The one delay rule for waiting states (src/lib/pending.ts): nothing for
 * a quick wait, the indicator after 150ms, and once shown at least 300ms.
 */

import { describe, expect, test } from "vitest";
import { MIN_SHOWN, SHOW_AFTER, shownAt } from "../src/lib/pending";

describe("when a waiting indicator shows", () => {
  test("not before SHOW_AFTER; asks again then", () => {
    expect(shownAt({ started: 0, ended: null, appeared: null, now: 100 })).toEqual({
      shown: false,
      next: SHOW_AFTER,
    });
    expect(shownAt({ started: 0, ended: null, appeared: null, now: SHOW_AFTER })).toEqual({
      shown: true,
      next: null,
    });
  });

  test("a wait that ends before SHOW_AFTER shows nothing at all", () => {
    expect(shownAt({ started: 0, ended: 120, appeared: null, now: 200 })).toEqual({
      shown: false,
      next: null,
    });
  });

  test("once shown, it stays at least MIN_SHOWN, then goes", () => {
    expect(shownAt({ started: 0, ended: 200, appeared: 150, now: 210 })).toEqual({
      shown: true,
      next: 150 + MIN_SHOWN,
    });
    expect(shownAt({ started: 0, ended: 200, appeared: 150, now: 150 + MIN_SHOWN })).toEqual({
      shown: false,
      next: null,
    });
    // A long wait keeps it as long as it runs.
    expect(shownAt({ started: 0, ended: null, appeared: 150, now: 9000 }).shown).toBe(true);
  });
});
