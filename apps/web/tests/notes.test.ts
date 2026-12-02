/**
 * "Request a change" (convex/notes.ts): what a person's note may say, who
 * may leave or dismiss one, how it marks the tree, what an agent gets, and
 * how the write that answers it closes it.
 */

import { describe, expect, test } from "vitest";
import type { Doc, Id } from "../convex/_generated/dataModel";
import type { MutationCtx } from "../convex/_generated/server";
import { READ_ONLY } from "../convex/membership";
import {
  answerNote,
  askRefusal,
  mayDismiss,
  NOTE_EMPTY,
  NOTE_MAX,
  NOTE_SECRET,
  NOTE_TOO_LONG,
  notesForAgent,
  noteTarget,
  noteText,
  withNoteMarks,
} from "../convex/notes";

describe("a note's words", () => {
  test("trimmed, spaces folded", () => {
    expect(noteText("  The rollback   steps\nchanged  ")).toBe("The rollback steps changed");
  });

  test("empty, too long, or holding a secret is refused", () => {
    expect(() => noteText("   ")).toThrow(NOTE_EMPTY);
    expect(noteText("a".repeat(NOTE_MAX))).toHaveLength(NOTE_MAX);
    expect(() => noteText("a".repeat(NOTE_MAX + 1))).toThrow(NOTE_TOO_LONG);
    expect(() => noteText(`use ${"sk_live_"}${"a".repeat(24)} now`)).toThrow(NOTE_SECRET);
  });
});

describe("what a note is on", () => {
  test("one concept or one folder", () => {
    expect(noteTarget({ id: "deploys/rollback" })).toEqual({ cid: "deploys/rollback" });
    expect(noteTarget({ dir: "/deploys/run books/" })).toEqual({ dir: "deploys/run books" });
    expect(() => noteTarget({})).toThrow("one concept or one folder");
    expect(() => noteTarget({ id: "a", dir: "b" })).toThrow("one concept or one folder");
    expect(() => noteTarget({ dir: "a//b" })).toThrow("not a folder");
  });
});

describe("who may ask, and who may dismiss", () => {
  test("Editors and Admins ask; a Reader, or no member, is refused", () => {
    expect(askRefusal("admin")).toBeNull();
    expect(askRefusal("editor")).toBeNull();
    expect(askRefusal("reader")).toBe(READ_ONLY);
    expect(askRefusal(null)).toBe(READ_ONLY);
  });

  test("its asker or an Admin dismisses it", () => {
    const note = { userId: "u1" };
    expect(mayDismiss(note, "u1", "editor")).toBe(true);
    expect(mayDismiss(note, "u2", "admin")).toBe(true);
    expect(mayDismiss(note, "u2", "editor")).toBe(false);
    // No longer a member: not even their own.
    expect(mayDismiss(note, "u1", null)).toBe(false);
  });
});

describe("the tree's marks", () => {
  test("a note marks its concept, and counts in every folder above it", () => {
    const marks = withNoteMarks({ concepts: ["a/x"], folders: [["a", 1]] }, [
      { cid: "a/b/y" },
      { dir: "a/c" },
      { cid: "top" },
    ]);
    expect(new Set(marks.concepts)).toEqual(new Set(["a/x", "a/b/y", "top"]));
    expect(new Map(marks.folders)).toEqual(
      new Map([
        ["a", 3],
        ["a/b", 1],
        ["a/c", 1],
      ]),
    );
  });
});

describe("what an agent gets", () => {
  test("the person's words, who asked, and the target", () => {
    const out = notesForAgent([
      { id: "n1", text: "Say we use Fly now", by: "Maya", at: 5, target: { id: "x", title: "X" } },
      { id: "n2", text: "Split this", by: "Ann", at: 6, target: { dir: "ops", title: "ops" } },
    ]);
    expect(out[0]).toEqual({
      id: "n1",
      kind: "note",
      text: "Say we use Fly now",
      asked_by: "Maya",
      asked_at: 5,
      concept: "x",
      title: "X",
      route: "agent",
    });
    expect(out[1]).toMatchObject({ dir: "ops", kind: "note" });
    expect(out[1]).not.toHaveProperty("concept");
  });
});

describe("the write that answers a note closes it", () => {
  const fake = () => {
    const patches: unknown[] = [];
    const ctx = { db: { patch: async (_id: unknown, p: unknown) => patches.push(p) } };
    return { ctx: ctx as unknown as MutationCtx, patches };
  };
  const note = (status: "open" | "done") =>
    ({ _id: "n1" as Id<"changeNotes">, status }) as Doc<"changeNotes">;
  const writer = { by: "agent", userId: "u1", client: "claude-code" };

  test("held: linked to its change request", async () => {
    const { ctx, patches } = fake();
    const out = await answerNote(ctx, note("open"), { id: "x", request_id: "r1" }, writer);
    expect(out).toEqual({ for_note: "n1", note_closed: true });
    expect(patches[0]).toMatchObject({ status: "done", request: "r1", doneClient: "claude-code" });
    expect(patches[0]).not.toHaveProperty("concept");
  });

  test("written at once: the concept it wrote", async () => {
    const { ctx, patches } = fake();
    await answerNote(ctx, note("open"), { id: "x" }, writer);
    expect(patches[0]).toMatchObject({ status: "done", concept: "x" });
  });

  test("already closed: left as it is", async () => {
    const { ctx, patches } = fake();
    const out = await answerNote(ctx, note("done"), { request_id: "r2" }, writer);
    expect(out.note_closed).toBe(false);
    expect(patches).toHaveLength(0);
  });
});
