/**
 * What a person's browser agent may do on the dashboard (src/lib/agent-policy.ts):
 * the three lists in full, so a control that moves between them shows here,
 * and the default-deny for anything not on them.
 */

import { describe, expect, test } from "vitest";
import {
  agentMark,
  CONTROLS,
  type ControlId,
  confirmOf,
  decide,
  idsIn,
  tierOf,
  undoable,
} from "../src/lib/agent-policy";

const FREE = [
  "nav.link",
  "nav.reload",
  "list.more",
  "library.switch",
  "library.search",
  "library.filter",
  "library.row",
  "library.view",
  "account.menu",
  "connect.open",
  "copy.prompt",
  "file.download",
  "form.field",
  "form.cancel",
  "library.add-menu",
];

const ASK = [
  "needs.decide",
  "needs.bulk",
  "needs.dismiss",
  "change.approve",
  "change.reject",
  "change.withdraw",
  "library.rename",
  "library.approvals",
  "library.add",
  "data.import",
  "data.export",
  "team.invite-role",
  "team.invite",
  "team.role",
  "account.name",
  "account.report-email",
  "billing.pay-as-you-go",
];

const PERSON = [
  "nav.update",
  "account.sign-out",
  "account.delete",
  "library.create",
  "library.delete",
  "library.empty",
  "library.leave",
  "file.delete",
  "team.remove",
  "team.seat",
  "team.revoke",
  "agents.disconnect",
  "billing.plan",
  "billing.seats",
  "billing.portal",
  "billing.cap",
];

/** A step as the bridge asks it: the control's own mark, as its element carries it. */
const stepOn = (id: ControlId, action = "press") => {
  const mark = agentMark(id);
  return { action, confirm: mark["data-agent-confirm"], control: mark["data-control"] };
};

describe("the three lists", () => {
  test("free: reading and moving around", () => {
    expect(idsIn("free")).toEqual(FREE);
  });
  test("ask first: ordinary writes, once the person allows them", () => {
    expect(idsIn("ask")).toEqual(ASK);
  });
  test("person only: access, billing, deleting, signing out", () => {
    expect(idsIn("person")).toEqual(PERSON);
  });
  test("every control is on exactly one list", () => {
    expect([...FREE, ...ASK, ...PERSON].sort()).toEqual(Object.keys(CONTROLS).sort());
  });
});

describe("what a step on each control does", () => {
  test.each(FREE as ControlId[])("%s runs, with no mark for the person", (id) => {
    expect(confirmOf(id)).toBeUndefined();
    expect(decide(stepOn(id))).toEqual({ run: true });
    expect(decide(stepOn(id, "setValue"))).toEqual({ run: true });
  });

  test.each(ASK as ControlId[])("%s asks the person, in their words", (id) => {
    expect(confirmOf(id)).toMatch(/^Asks the person first: .+\.$/);
    const d = decide(stepOn(id));
    expect(d).toEqual({ ask: (CONTROLS[id] as { does: string }).does, control: id });
  });

  test.each(PERSON as ControlId[])("%s is refused outright", (id) => {
    expect(confirmOf(id)).toMatch(/^Only the person can do this: .+\.$/);
    expect(decide(stepOn(id))).toMatchObject({ run: false });
  });
});

describe("default-deny", () => {
  test("a control with no id, or an id not on the lists, is refused", () => {
    expect(decide({ action: "press" })).toMatchObject({ run: false });
    expect(decide({ action: "press", control: null })).toMatchObject({ run: false });
    expect(decide({ action: "press", control: "settings.everything" })).toMatchObject({
      run: false,
    });
    expect(decide({ action: "press", control: "toString" })).toMatchObject({ run: false });
    expect(tierOf("constructor")).toBeNull();
  });

  test("a mark this file didn't write is refused, even on a free control", () => {
    expect(
      decide({ action: "press", control: "nav.link", confirm: "Charges $20 to your card" }),
    ).toMatchObject({ run: false });
  });

  test("an ask or person control reached without its mark is refused", () => {
    expect(decide({ action: "press", control: "library.rename" })).toMatchObject({ run: false });
    expect(decide({ action: "press", control: "library.delete" })).toMatchObject({ run: false });
  });

  test("a step touching several marks: the strictest decides", () => {
    const ask = confirmOf("library.rename");
    const person = confirmOf("library.delete");
    expect(decide({ action: "press", confirm: `${ask}; ${person}` })).toMatchObject({
      run: false,
    });
    expect(
      decide({ action: "press", confirm: `${ask}; ${confirmOf("library.approvals")}` }),
    ).toMatchObject({ ask: expect.stringContaining("Rename this library") });
  });

  test("a button inside a free control's open part, with a person's mark, is refused", () => {
    // The account menu is free; its Sign out carries its own mark.
    expect(
      decide({ action: "press", control: "account.menu", confirm: confirmOf("account.sign-out") }),
    ).toMatchObject({ run: false });
  });
});

describe("Undo after an allowed change", () => {
  test("only the switches a toast can put back", () => {
    expect((Object.keys(CONTROLS) as ControlId[]).filter((id) => undoable(id)).sort()).toEqual([
      "account.report-email",
      "billing.pay-as-you-go",
      "library.approvals",
    ]);
    expect(undoable("needs.decide")).toBe(false);
    expect(undoable(null)).toBe(false);
  });
});
