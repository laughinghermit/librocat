/**
 * What a person's browser agent may do on the dashboard (src/lib/agent-policy.ts):
 * the two lists in full, so a control that moves between them shows here,
 * and the default-deny for anything not on them. Every control is the
 * agent's to drive (2026-12-01); what changes anything asks the person.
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
  "library.mode",
  "library.tree",
  "library.sort",
  "nav.path",
  "library.row-menu",
  "library.row",
  "library.view",
  "account.menu",
  "connect.open",
  "copy.prompt",
  "change.request",
  "file.download",
  "form.field",
  "form.cancel",
  "library.add-menu",
  "nav.update",
  "team.invites",
];

const ASK = [
  "needs.decide",
  "needs.dismiss",
  "change.approve",
  "change.reject",
  "change.withdraw",
  "change.send-back",
  "change.revert",
  "change.ask",
  "library.ask",
  "library.answer",
  "library.editor-approvals",
  "library.rename",
  "library.approvals",
  "library.add",
  "data.import",
  "data.export",
  "library.import",
  "library.export",
  "team.invite-role",
  "team.invite",
  "team.role",
  "account.name",
  "account.picture",
  "account.picture-remove",
  "account.report-email",
  "billing.pay-as-you-go",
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
  "team.revoke-invite",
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

describe("the two lists", () => {
  test("free: reading and moving around", () => {
    expect(idsIn("free")).toEqual(FREE);
  });
  test("ask first: every write, deleting, access and billing too, once the person allows it", () => {
    expect(idsIn("ask")).toEqual(ASK);
  });
  test("every control is on exactly one list", () => {
    expect([...FREE, ...ASK].sort()).toEqual(Object.keys(CONTROLS).sort());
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
    // A box that asks only on its own action (the search pair's submit) is asked on that.
    const d = decide(stepOn(id, id === "library.ask" ? "submit" : "press"));
    expect(d).toEqual({ ask: (CONTROLS[id] as { does: string }).does, control: id });
  });

  test("nothing is refused outright any more: deleting a library asks", () => {
    expect(decide(stepOn("library.delete"))).toEqual({
      ask: "Delete this library",
      control: "library.delete",
    });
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

  test("an ask control reached without its mark asks the person: never run, never refused unasked", () => {
    expect(decide({ action: "press", control: "library.rename" })).toEqual({
      ask: "Rename this library",
      control: "library.rename",
    });
  });

  test("a step touching several marks asks about each", () => {
    const ask = confirmOf("library.rename");
    expect(
      decide({ action: "press", confirm: `${ask}; ${confirmOf("library.delete")}` }),
    ).toMatchObject({ ask: "Rename this library; Delete this library" });
    expect(
      decide({ action: "press", confirm: `${ask}; ${confirmOf("library.approvals")}` }),
    ).toMatchObject({ ask: expect.stringContaining("Rename this library") });
  });

  test("a button inside a free control's open part, with an ask mark, asks", () => {
    // The account menu is free; its Sign out carries its own mark.
    expect(
      decide({ action: "press", control: "account.menu", confirm: confirmOf("account.sign-out") }),
    ).toMatchObject({ ask: "Sign out" });
  });
});

describe("asking Libro from the results' button", () => {
  test("its press asks the person: the pair's sentence, the button's own id", () => {
    // The trap: it shared library.ask, which asks only on submit, so a press was refused.
    expect(confirmOf("library.answer")).toBe(confirmOf("library.ask"));
    expect(decide(stepOn("library.answer", "press"))).toEqual({
      ask: "Ask Libro this question (one credit)",
      control: "library.answer",
    });
  });
});

describe("a control that asks only on some actions", () => {
  // Every id with `asksOn`, and the controls marked with it: the box's own action asks, and
  // any other action on the box itself still asks rather than being refused or run.
  const BOXES = (Object.keys(CONTROLS) as ControlId[]).filter(
    (id) => (CONTROLS[id] as { asksOn?: readonly string[] }).asksOn,
  );
  test("only the search pair is one", () => {
    expect(BOXES).toEqual(["library.ask"]);
  });
  test.each(BOXES)("%s: no action on it is refused or run unasked", (id) => {
    for (const action of ["submit", "press", "setValue", "setPressed", "clear", "setOpen"]) {
      expect(decide(stepOn(id, action)), action).toMatchObject({ control: id });
      expect(decide(stepOn(id, action)), action).toHaveProperty("ask");
    }
  });
});

describe("the search pair in Libro's mode", () => {
  // The pair carries library.ask's mark, which covers the field and Ask Libro inside it.
  const inside = (action: string, control: string) =>
    decide({ action, control, confirm: confirmOf("library.ask") });

  test("its submit asks: a question spends a credit", () => {
    expect(inside("submit", "library.ask")).toEqual({
      ask: "Ask Libro this question (one credit)",
      control: "library.ask",
    });
  });

  test("filling the field and the mode stay free: nothing is spent", () => {
    expect(inside("setValue", "library.search")).toEqual({ run: true });
    expect(inside("clear", "library.search")).toEqual({ run: true });
    expect(inside("setPressed", "library.mode")).toEqual({ run: true });
  });

  test("a word search's submit runs", () => {
    expect(decide({ action: "submit", control: "library.search" })).toEqual({ run: true });
  });
});

describe("Undo after an allowed change", () => {
  test("only the switches a toast can put back", () => {
    expect((Object.keys(CONTROLS) as ControlId[]).filter((id) => undoable(id)).sort()).toEqual([
      "account.report-email",
      "billing.pay-as-you-go",
      "library.approvals",
      "library.editor-approvals",
    ]);
    expect(undoable("needs.decide")).toBe(false);
    expect(undoable(null)).toBe(false);
  });
});
