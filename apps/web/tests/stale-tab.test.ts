/** What a tab from before a deploy does when the person comes back to it (src/lib/stale-tab.ts). */

import { describe, expect, it } from "vitest";
import { fieldDirty, pageBusy, plainSameOriginClick, staleAction } from "../src/lib/stale-tab";

describe("staleAction", () => {
  it("carries on when the tab is current, or when it can't tell", () => {
    expect(staleAction({ mine: "dpl_a", live: "dpl_a", busy: false })).toBe("stay");
    expect(staleAction({ mine: "dpl_a", live: null, busy: false })).toBe("stay");
    expect(staleAction({ mine: null, live: "dpl_b", busy: false })).toBe("stay");
  });

  it("reloads at once a tab that is behind with nothing unsaved", () => {
    expect(staleAction({ mine: "dpl_a", live: "dpl_b", busy: false })).toBe("reload");
  });

  it("never interrupts input: the next link loads in full instead", () => {
    expect(staleAction({ mine: "dpl_a", live: "dpl_b", busy: true })).toBe("full-links");
  });

  it("reloads once per deploy, never in a loop", () => {
    expect(staleAction({ mine: "dpl_a", live: "dpl_b", busy: false, reloaded: "dpl_b" })).toBe(
      "full-links",
    );
    expect(staleAction({ mine: "dpl_a", live: "dpl_c", busy: false, reloaded: "dpl_b" })).toBe(
      "reload",
    );
  });
});

describe("pageBusy", () => {
  const clean = { focused: false, value: "", defaultValue: "" };

  it("counts a focused field, a changed one, a ticked box, and an open popup", () => {
    expect(fieldDirty(clean)).toBe(false);
    expect(fieldDirty({ ...clean, focused: true })).toBe(true);
    expect(fieldDirty({ ...clean, value: "half a sentence" })).toBe(true);
    expect(fieldDirty({ focused: false, checked: true, defaultChecked: false })).toBe(true);
    expect(fieldDirty({ focused: false, checked: true, defaultChecked: true })).toBe(false);
    expect(fieldDirty({ focused: true })).toBe(true);
    expect(pageBusy([clean, clean], false)).toBe(false);
    expect(pageBusy([clean, { ...clean, value: "x" }], false)).toBe(true);
    expect(pageBusy([], true)).toBe(true);
  });
});

describe("plainSameOriginClick", () => {
  const click = {
    button: 0,
    modified: false,
    target: null,
    download: false,
    origin: "https://librocat.com",
    here: "https://librocat.com",
  };

  it("takes a plain click on a link of this site that opens here", () => {
    expect(plainSameOriginClick(click)).toBe(true);
    expect(plainSameOriginClick({ ...click, target: "_self" })).toBe(true);
  });

  it("leaves new tabs, downloads, other buttons and other sites alone", () => {
    expect(plainSameOriginClick({ ...click, modified: true })).toBe(false);
    expect(plainSameOriginClick({ ...click, button: 1 })).toBe(false);
    expect(plainSameOriginClick({ ...click, target: "_blank" })).toBe(false);
    expect(plainSameOriginClick({ ...click, download: true })).toBe(false);
    expect(plainSameOriginClick({ ...click, origin: "https://github.com" })).toBe(false);
  });
});
