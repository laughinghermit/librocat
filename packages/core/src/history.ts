/**
 * What one revision of a concept changed, from two adjacent snapshots: the
 * audit trail's "who changed what" (the dashboard's History, `get_concept`'s
 * `changed`). A snapshot holds the concept whole (its id, its frontmatter,
 * its body), so every field is compared; a concept's links live in its body
 * and its shelf in its id, so they show there. Pure, computed on read.
 */

import { type DiffLine, lineDiff } from "./line-diff.ts";

/** One revision as stored: its id at the time, how it was written, its frontmatter, its body. */
export interface Snapshot {
  cid: string;
  kind: "create" | "update" | "rename" | "index";
  frontmatter: Record<string, unknown> | null | undefined;
  body: string;
}

/** A field a revision changed, its value before and after (null: not set). */
export interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface RevisionChanges {
  kind: Snapshot["kind"];
  /** `none`: the first version; `missing`: the one before isn't kept, so what changed isn't recorded. */
  previous: "kept" | "none" | "missing";
  /** Fields changed, in a fixed order; `id` for a rename. The body is apart. */
  fields: FieldChange[];
  /** The body's line diff, when the body changed (and the version before is kept). */
  body: DiffLine[] | null;
  added: number;
  removed: number;
}

/** The fields compared, in the order they're named; any other key follows by its own name. */
const ORDER = [
  "id",
  "title",
  "description",
  "type",
  "status",
  "tags",
  "stale_after",
  "sources",
  "superseded_by",
  "verified",
] as const;

/** Bookkeeping, not content: which catalog fields Libro filled in. */
const SKIPPED = new Set(["cataloged"]);

/** Frontmatter keys under the names the tools use. */
const KEY: Record<string, string> = { supersededBy: "superseded_by" };

const strings = (v: unknown): string[] =>
  Array.isArray(v)
    ? v
        .map((s) =>
          typeof s === "string" ? s : String((s as { resource?: unknown } | null)?.resource ?? ""),
        )
        .filter(Boolean)
    : [];

/** A field's value, comparable and plain: strings, string lists, or null when unset. */
function fieldValue(field: string, fm: Record<string, unknown>): unknown {
  const raw = fm[field === "superseded_by" ? "supersededBy" : field];
  switch (field) {
    case "tags":
    case "sources": {
      const list = strings(raw);
      return list.length ? list : null;
    }
    case "status":
      return typeof raw === "string" && raw ? raw : "stable";
    case "verified": {
      // The latest check: who and when (format.ts markVerified keeps the last ten).
      const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : [];
      const last = list.at(-1) as { by?: unknown; at?: unknown } | undefined;
      return last ? { by: String(last.by ?? ""), at: String(last.at ?? "") } : null;
    }
    default:
      return raw === undefined || raw === null || raw === "" ? null : raw;
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What `cur` changed from `prev`, the revision just before it (null when
 * there is none: `cur` is the first, or the one before is no longer kept).
 */
export function revisionChanges(prev: Snapshot | null, cur: Snapshot): RevisionChanges {
  const empty = { fields: [] as FieldChange[], body: null, added: 0, removed: 0 };
  if (cur.kind === "create") return { kind: cur.kind, previous: "none", ...empty };
  if (!prev) return { kind: cur.kind, previous: "missing", ...empty };
  const a = prev.frontmatter ?? {};
  const b = cur.frontmatter ?? {};
  const fields: FieldChange[] = [];
  if (prev.cid !== cur.cid) fields.push({ field: "id", from: prev.cid, to: cur.cid });
  const others = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .map((k) => KEY[k] ?? k)
    .filter((k) => !SKIPPED.has(k) && !(ORDER as readonly string[]).includes(k))
    .sort();
  for (const field of [...ORDER.slice(1), ...others]) {
    const from = fieldValue(field, a);
    const to = fieldValue(field, b);
    if (!same(from, to)) fields.push({ field, from, to });
  }
  if (prev.body === cur.body) {
    return { kind: cur.kind, previous: "kept", fields, body: null, added: 0, removed: 0 };
  }
  const body = lineDiff(prev.body, cur.body);
  return {
    kind: cur.kind,
    previous: "kept",
    fields,
    body,
    added: body.filter((l) => l.op === "add").length,
    removed: body.filter((l) => l.op === "remove").length,
  };
}

/** A field in a sentence: "the review date". */
const NOUN: Record<string, string> = {
  id: "the id",
  title: "the title",
  description: "the description",
  type: "the type",
  status: "the status",
  tags: "the tags",
  stale_after: "the review date",
  sources: "the sources",
  superseded_by: "what replaces it",
  body: "the body",
};

/** "a", "a and b", "a, b and c", each after its first without "the". */
function listOf(nouns: string[]): string {
  const words = nouns.map((n, i) => (i === 0 ? n : n.replace(/^the /, "")));
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** The names of what a revision changed, the body last among the fields it sits with. */
export function changedNames(c: RevisionChanges): string[] {
  return [...c.fields.map((f) => f.field), ...(c.body ? ["body"] : [])];
}

/**
 * What a revision did, as a verb phrase for "<who> <phrase>.": "created this
 * concept", "updated the body and tags", "renamed it from a to b", "filled in
 * the description and tags" (Libro's cataloging).
 */
export function phraseOf(c: RevisionChanges): string {
  if (c.previous === "none") return "created this concept";
  if (c.previous === "missing") {
    return c.kind === "rename" ? "renamed it" : c.kind === "index" ? "cataloged it" : "changed it";
  }
  const rename = c.fields.find((f) => f.field === "id");
  const verified = c.fields.some((f) => f.field === "verified");
  // Bring the body in where it reads naturally: after the title and description.
  const names = changedNames(c).filter((n) => n !== "id" && n !== "verified");
  const nouns = names
    .sort((x, y) => rank(x) - rank(y))
    .map((n) => NOUN[n] ?? `the ${n.replace(/_/g, " ")}`);
  const parts: string[] = [];
  if (rename) parts.push(`renamed it from ${rename.from} to ${rename.to}`);
  if (verified) parts.push("checked it still holds");
  if (nouns.length) {
    parts.push(`${c.kind === "index" ? "filled in" : "updated"} ${listOf(nouns)}`);
  }
  if (parts.length === 0) return c.kind === "index" ? "cataloged it" : "updated it";
  return listOf(parts);
}

const RANK = ["title", "description", "body", "type", "status", "tags", "stale_after", "sources"];
const rank = (n: string) => {
  const i = RANK.indexOf(n);
  return i === -1 ? RANK.length : i;
};

/**
 * Who did it, as the subject of History's sentence: "Maya, with Claude
 * Code," when both are known, else whichever is, "Libro" for Libro's own.
 */
export function sentenceOf(
  who: { libro?: boolean; person?: string | null; agent?: string | null },
  phrase: string,
): string {
  if (who.libro) return `Libro ${phrase}.`;
  if (who.person && who.agent) return `${who.person}, with ${who.agent}, ${phrase}.`;
  return `${who.person || who.agent || "An agent"} ${phrase}.`;
}

/** A revision's `by` that is Libro's own work: the cataloger, Libro, or an older name of it. */
export const isLibro = (by: string) =>
  by === "libro" || by === "indexer" || by.startsWith("libro-");

/** A revision's changes, compact, for a list: what it did, the names of what it changed, line counts. */
export interface ChangeSummary {
  summary: string;
  fields: string[];
  lines?: { added: number; removed: number };
  /** The version before isn't kept, so what changed isn't recorded. */
  previous?: "not recorded";
}

export function changeSummary(c: RevisionChanges): ChangeSummary {
  return {
    summary: phraseOf(c),
    fields: changedNames(c),
    ...(c.body ? { lines: { added: c.added, removed: c.removed } } : {}),
    ...(c.previous === "missing" ? { previous: "not recorded" as const } : {}),
  };
}

/** The most diff lines and characters one revision's `changed.diff` carries. */
export const DIFF_MAX_LINES = 80;
export const DIFF_MAX_CHARS = 6_000;
/** The longest a field's value reads in `changed.values` before it's cut. */
const VALUE_MAX = 500;

/** One revision's changes in full, for `get_concept` with `revision`: values and a unified diff, capped. */
export interface ChangeDetail extends ChangeSummary {
  values?: Record<string, { from: unknown; to: unknown }>;
  diff?: string;
  diff_truncated?: string;
}

const cut = (v: unknown): unknown => {
  if (typeof v === "string") return v.length > VALUE_MAX ? `${v.slice(0, VALUE_MAX)}…` : v;
  if (v === null || typeof v !== "object") return v;
  const s = JSON.stringify(v);
  return s.length > VALUE_MAX ? `${s.slice(0, VALUE_MAX)}…` : v;
};

export function changeDetail(c: RevisionChanges): ChangeDetail {
  const out: ChangeDetail = changeSummary(c);
  if (c.fields.length) {
    out.values = Object.fromEntries(
      c.fields.map((f) => [f.field, { from: cut(f.from), to: cut(f.to) }]),
    );
  }
  if (c.body) {
    const { text, shown, total } = unifiedDiff(c.body);
    out.diff = text;
    if (shown < total) {
      out.diff_truncated =
        `Showing ${shown} of ${total} diff lines. Read this revision and the one ` +
        "before it in full to compare the rest.";
    }
  }
  return out;
}

/**
 * A line diff as a unified diff's hunks ("@@ -3,4 +3,5 @@", then " ", "-",
 * "+" lines), with `context` unchanged lines around each change, cut at
 * DIFF_MAX_LINES lines or DIFF_MAX_CHARS characters.
 */
export function unifiedDiff(
  lines: DiffLine[],
  { context = 2, maxLines = DIFF_MAX_LINES, maxChars = DIFF_MAX_CHARS } = {},
): { text: string; shown: number; total: number } {
  const hunks = hunksOf(lines, context);
  const out: string[] = [];
  let total = 0;
  let shown = 0;
  let chars = 0;
  let full = false;
  for (const h of hunks) {
    const header = `@@ -${h.a},${h.aLen} +${h.b},${h.bLen} @@`;
    const body = h.lines.map(
      (l) => `${l.op === "add" ? "+" : l.op === "remove" ? "-" : " "}${l.text}`,
    );
    total += body.length;
    for (const [i, line] of [header, ...body].entries()) {
      if (full) continue;
      if (out.length >= maxLines || chars + line.length + 1 > maxChars) {
        full = true;
        continue;
      }
      out.push(line);
      chars += line.length + 1;
      if (i > 0) shown++;
    }
  }
  return { text: out.join("\n"), shown, total };
}

/** A diff's runs around its changes, each with its starting line numbers before and after. */
export function hunksOf(lines: DiffLine[], context = 2) {
  const hunks: { a: number; b: number; aLen: number; bLen: number; lines: DiffLine[] }[] = [];
  // Line numbers before and after, at each line of the diff.
  let na = 1;
  let nb = 1;
  const at = lines.map((l) => {
    const pos = { a: na, b: nb };
    if (l.op !== "add") na++;
    if (l.op !== "remove") nb++;
    return pos;
  });
  const changed = lines.map((l, i) => (l.op === "same" ? -1 : i)).filter((i) => i >= 0);
  let i = 0;
  while (i < changed.length) {
    const start = Math.max(0, (changed[i] as number) - context);
    let end = Math.min(lines.length, (changed[i] as number) + context + 1);
    while (i + 1 < changed.length && (changed[i + 1] as number) - context <= end) {
      i++;
      end = Math.min(lines.length, (changed[i] as number) + context + 1);
    }
    const run = lines.slice(start, end);
    const first = at[start] as { a: number; b: number };
    hunks.push({
      a: first.a,
      b: first.b,
      aLen: run.filter((l) => l.op !== "add").length,
      bLen: run.filter((l) => l.op !== "remove").length,
      lines: run,
    });
    i++;
  }
  return hunks;
}
