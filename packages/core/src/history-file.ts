/**
 * The export's audit trail, `history.jsonl`: one file at the zip's root,
 * beside `okf/`, so an importer that doesn't know it reads the Markdown as
 * before. JSON Lines: the first line a header (the format, its version, the
 * library's "Approve changes"), then one record a line:
 *
 * - `revision`: one version of a concept, the snapshot whole (its id then,
 *   frontmatter, body), with who wrote it: `by`, the agent (`client`), the
 *   person and the Admin who approved it as text (a name, and an email only
 *   when an Admin exported it);
 * - `request`: a change request (add, edit, delete), open or decided, with
 *   what it asked, the revision it was filed against (`base`), who asked
 *   and decided, and a rejection's note.
 *
 * Validated strictly (parseHistory) before anything is written: a file that
 * breaks a rule fails the whole import, with the line that broke it. Pure.
 */

import { canonicalId, isReservedId } from "./format.ts";

export const HISTORY_FILE = "history.jsonl";
export const HISTORY_FORMAT = "librocat-history";
export const HISTORY_VERSION = 1;

/**
 * The file's bounds. A hosted library keeps at most 30,000 revisions (Team's
 * REVISIONS_KEPT), each up to a 16 KB body and a 4 KB record; 256 MB and
 * 200,000 lines hold that and its change requests, and a browser reads it
 * whole. A line holds one revision: a 64 KB body (a self-hosted librocat's)
 * and its record, escaped, fit in 512 KB.
 */
export const HISTORY_MAX_BYTES = 256 * 1024 * 1024;
export const HISTORY_MAX_LINES = 200_000;
export const HISTORY_MAX_LINE_BYTES = 512 * 1024;

const TEXT_MAX = 2_000;
const NAME_MAX = 200;
const EMAIL_MAX = 320;
const NOTE_MAX = 1_000;
const SEQ_MAX = 1_000_000_000;
const TIME_MAX = 8.64e15;

/** A person as the library that exported them recorded them. */
export interface HistoryPerson {
  name?: string;
  email?: string;
}

export interface HistoryHeader {
  type: "header";
  format: typeof HISTORY_FORMAT;
  version: number;
  exported_at: number;
  /** The library's "Approve changes" when it was exported. */
  approve_changes: boolean;
  /** Whether people's emails are in it (an Admin exported it). */
  emails: boolean;
}

export const REVISION_KINDS = ["create", "update", "rename", "index"] as const;
export type RevisionKind = (typeof REVISION_KINDS)[number];

export interface HistoryRevision {
  type: "revision";
  /** The concept it belongs to: its id now, its file `okf/<concept>.md`. */
  concept: string;
  seq: number;
  kind: RevisionKind;
  /** When it was written (ms). */
  at: number;
  /** "agent", "human", "indexer", "libro". */
  by: string;
  client?: string;
  person?: HistoryPerson;
  approved_by?: HistoryPerson;
  /** The snapshot: the concept's id then, its frontmatter, its body. */
  cid: string;
  frontmatter: Record<string, unknown>;
  body: string;
}

export const REQUEST_KINDS = ["add", "edit", "delete"] as const;
export const REQUEST_STATUSES = ["open", "approved", "dismissed"] as const;

/** What a change request asks (convex/schema.ts proposals.change). */
export interface HistoryChange {
  type?: string;
  title?: string;
  description?: string;
  body?: string;
  tags?: string[];
  status?: string;
  stale_after?: string;
  sources?: string[];
  superseded_by?: string;
  new_id?: string;
  verify?: boolean;
}

export interface HistoryRequest {
  type: "request";
  kind: (typeof REQUEST_KINDS)[number];
  /** The concept it's about; an add's, the id it will take. */
  concept: string;
  status: (typeof REQUEST_STATUSES)[number];
  reason: string;
  change?: HistoryChange;
  /** The concept's newest revision when it was filed. */
  base?: number;
  by: string;
  client?: string;
  person?: HistoryPerson;
  at: number;
  decided_at?: number;
  decided_by?: HistoryPerson;
  note?: string;
}

export type HistoryRecord = HistoryHeader | HistoryRevision | HistoryRequest;

export interface ParsedHistory {
  header: HistoryHeader;
  /** Each concept's revisions, in seq order. */
  revisions: Map<string, HistoryRevision[]>;
  requests: HistoryRequest[];
}

export class HistoryError extends Error {}

/** One record as its line (without the newline). */
export const historyLine = (r: HistoryRecord) => JSON.stringify(r);

/** A person as one line of text: "Maya <maya@acme.test>", "Maya", or the email. */
export function personText(p: HistoryPerson | undefined): string | undefined {
  if (!p) return undefined;
  if (p.name && p.email) return `${p.name} <${p.email}>`;
  return p.name || p.email || undefined;
}

/** The text personText made, back as a person. */
export function personOfText(text: string | undefined): HistoryPerson | undefined {
  const t = text?.trim();
  if (!t) return undefined;
  const m = /^(.*\S)\s*<([^<>\s]+@[^<>\s]+)>$/.exec(t);
  if (m) return { name: m[1], email: m[2] };
  if (/^[^\s@]+@[^\s@]+$/.test(t)) return { email: t };
  return { name: t };
}

const mb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${Math.round(bytes / 1024 / 1024)} MB` : `${bytes} bytes`;

/** UTF-8 length, without allocating the bytes. */
function utf8Length(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);

/** Check one line's record; `fail` throws with the line's number. */
function checker(fail: (why: string) => never) {
  const keys = (o: Obj, allowed: readonly string[], required: readonly string[]) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) fail(`unknown field "${k}"`);
    for (const k of required) if (o[k] === undefined) fail(`missing "${k}"`);
  };
  const str = (o: Obj, k: string, max: number, optional = false) => {
    const x = o[k];
    if (x === undefined && optional) return;
    if (typeof x !== "string" || (!optional && x === "")) fail(`"${k}" must be text`);
    if (x.length > max) fail(`"${k}" is over ${max} characters`);
  };
  const int = (o: Obj, k: string, min: number, optional = false) => {
    const x = o[k];
    if (x === undefined && optional) return;
    if (typeof x !== "number" || !Number.isInteger(x) || x < min || x > SEQ_MAX) {
      fail(`"${k}" must be a whole number from ${min}`);
    }
  };
  const time = (o: Obj, k: string, optional = false) => {
    const x = o[k];
    if (x === undefined && optional) return;
    if (typeof x !== "number" || !Number.isFinite(x) || x <= 0 || x > TIME_MAX) {
      fail(`"${k}" must be a time in milliseconds`);
    }
  };
  const oneOf = (o: Obj, k: string, values: readonly string[]) => {
    if (typeof o[k] !== "string" || !values.includes(o[k] as string)) {
      fail(`"${k}" must be one of ${values.join(", ")}`);
    }
  };
  const id = (o: Obj, k: string) => {
    str(o, k, 1_000);
    const x = o[k] as string;
    let ok = false;
    try {
      ok = canonicalId(x) === x && !isReservedId(x);
    } catch {
      ok = false;
    }
    if (!ok) fail(`"${k}" isn't a concept id: ${JSON.stringify(x)}`);
  };
  const person = (o: Obj, k: string) => {
    const p = o[k];
    if (p === undefined) return;
    if (!isObj(p)) fail(`"${k}" must be a person (name, email)`);
    keys(p, ["name", "email"], []);
    str(p, "name", NAME_MAX, true);
    str(p, "email", EMAIL_MAX, true);
    if (typeof p.email === "string" && !/^[^\s@<>]+@[^\s@<>]+$/.test(p.email)) {
      fail(`"${k}.email" isn't an email`);
    }
  };
  // Stored as Convex values: no key may be empty or start with "$".
  const storable = (x: unknown, where: string, depth = 0): void => {
    if (depth > 32) fail(`"${where}" is nested too deeply`);
    if (Array.isArray(x)) for (const i of x) storable(i, where, depth + 1);
    else if (isObj(x)) {
      for (const [k, v] of Object.entries(x)) {
        if (k === "" || k.startsWith("$")) fail(`"${where}" has a key librocat can't store`);
        storable(v, where, depth + 1);
      }
    }
  };
  const change = (o: Obj) => {
    const c = o.change;
    if (c === undefined) return;
    if (!isObj(c)) fail(`"change" must be an object`);
    const texts = ["type", "title", "description", "body", "status", "stale_after"];
    const ids = ["superseded_by", "new_id"];
    keys(c, [...texts, ...ids, "tags", "sources", "verify"], []);
    for (const k of texts) str(c, k, HISTORY_MAX_LINE_BYTES, true);
    for (const k of ids) str(c, k, 1_000, true);
    for (const k of ["tags", "sources"]) {
      const a = c[k];
      if (a !== undefined && (!Array.isArray(a) || a.some((t) => typeof t !== "string"))) {
        fail(`"change.${k}" must be a list of text`);
      }
    }
    if (c.verify !== undefined && typeof c.verify !== "boolean") {
      fail(`"change.verify" must be true or false`);
    }
  };
  return { keys, str, int, time, oneOf, id, person, storable, change };
}

/**
 * Read and check a history file. `concepts` holds the ids of the concepts in
 * the same zip (its `.md` files, the thesaurus aside): every revision must
 * belong to one, with strictly increasing `seq`, and so must every open
 * request but an add of a new id (one without `base`). Throws HistoryError,
 * naming the line, on the first thing wrong.
 */
export function parseHistory(
  text: string,
  opts: {
    concepts: ReadonlySet<string>;
    /** Lower bounds than the file's, for tests. */
    limits?: { bytes?: number; lines?: number; line?: number };
  },
): ParsedHistory {
  const maxBytes = Math.min(opts.limits?.bytes ?? HISTORY_MAX_BYTES, HISTORY_MAX_BYTES);
  const maxLines = Math.min(opts.limits?.lines ?? HISTORY_MAX_LINES, HISTORY_MAX_LINES);
  const maxLine = Math.min(opts.limits?.line ?? HISTORY_MAX_LINE_BYTES, HISTORY_MAX_LINE_BYTES);
  if (utf8Length(text) > maxBytes) {
    throw new HistoryError(`${HISTORY_FILE} is over ${mb(maxBytes)}, librocat's most`);
  }
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  if (lines.length === 0) throw new HistoryError(`${HISTORY_FILE} is empty`);
  if (lines.length > maxLines) {
    throw new HistoryError(
      `${HISTORY_FILE} has over ${maxLines.toLocaleString("en-US")} lines, librocat's most`,
    );
  }
  let header: HistoryHeader | undefined;
  const revisions = new Map<string, HistoryRevision[]>();
  const requests: HistoryRequest[] = [];
  for (const [i, raw] of lines.entries()) {
    const fail: (why: string) => never = (why) => {
      throw new HistoryError(`${HISTORY_FILE}, line ${i + 1}: ${why}`);
    };
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (utf8Length(line) > maxLine) fail(`over ${Math.round(maxLine / 1024)} KB`);
    let rec: unknown;
    try {
      rec = JSON.parse(line);
    } catch {
      fail("not valid JSON");
    }
    if (!isObj(rec)) fail("not a JSON object");
    const o = rec as Obj;
    const c = checker(fail);
    if (i === 0) {
      if (o.type !== "header" || o.format !== HISTORY_FORMAT) {
        fail(
          `the first line must be the header, {"type":"header","format":"${HISTORY_FORMAT}",...}`,
        );
      }
      if (typeof o.version === "number" && o.version > HISTORY_VERSION) {
        fail("made by a newer librocat: update this one, then import it");
      }
      c.keys(
        o,
        ["type", "format", "version", "exported_at", "approve_changes", "emails"],
        ["version", "exported_at", "approve_changes", "emails"],
      );
      if (o.version !== HISTORY_VERSION) fail(`"version" must be ${HISTORY_VERSION}`);
      c.time(o, "exported_at");
      if (typeof o.approve_changes !== "boolean") fail(`"approve_changes" must be true or false`);
      if (typeof o.emails !== "boolean") fail(`"emails" must be true or false`);
      header = o as unknown as HistoryHeader;
      continue;
    }
    if (o.type === "revision") {
      c.keys(
        o,
        [
          "type",
          "concept",
          "seq",
          "kind",
          "at",
          "by",
          "client",
          "person",
          "approved_by",
          "cid",
          "frontmatter",
          "body",
        ],
        ["concept", "seq", "kind", "at", "by", "cid", "frontmatter", "body"],
      );
      c.id(o, "concept");
      const concept = o.concept as string;
      if (!opts.concepts.has(concept)) fail(`concept "${concept}" isn't in this export`);
      c.int(o, "seq", 1);
      c.oneOf(o, "kind", REVISION_KINDS);
      c.time(o, "at");
      c.str(o, "by", 64);
      c.str(o, "client", NAME_MAX, true);
      c.person(o, "person");
      c.person(o, "approved_by");
      c.id(o, "cid");
      if (!isObj(o.frontmatter)) fail(`"frontmatter" must be an object`);
      c.storable(o.frontmatter, "frontmatter");
      if (typeof o.body !== "string") fail(`"body" must be text`);
      const list = revisions.get(concept) ?? [];
      const last = list.at(-1);
      if (last && (o.seq as number) <= last.seq) {
        fail(
          `revision ${o.seq} of "${concept}" comes after revision ${last.seq}: seq must increase`,
        );
      }
      list.push(o as unknown as HistoryRevision);
      revisions.set(concept, list);
      continue;
    }
    if (o.type === "request") {
      c.keys(
        o,
        [
          "type",
          "kind",
          "concept",
          "status",
          "reason",
          "change",
          "base",
          "by",
          "client",
          "person",
          "at",
          "decided_at",
          "decided_by",
          "note",
        ],
        ["kind", "concept", "status", "reason", "by", "at"],
      );
      c.oneOf(o, "kind", REQUEST_KINDS);
      c.id(o, "concept");
      c.oneOf(o, "status", REQUEST_STATUSES);
      c.str(o, "reason", TEXT_MAX);
      c.change(o);
      c.int(o, "base", 0, true);
      c.str(o, "by", 64);
      c.str(o, "client", NAME_MAX, true);
      c.person(o, "person");
      c.time(o, "at");
      c.time(o, "decided_at", true);
      c.person(o, "decided_by");
      c.str(o, "note", NOTE_MAX, true);
      if (o.status === "open") {
        if (o.decided_at !== undefined || o.decided_by !== undefined || o.note !== undefined) {
          fail("an open request has no decision");
        }
        const known = opts.concepts.has(o.concept as string);
        if (!known && !(o.kind === "add" && o.base === undefined)) {
          fail(`the open request names concept "${o.concept}", which isn't in this export`);
        }
      }
      requests.push(o as unknown as HistoryRequest);
      continue;
    }
    if (o.type === "header") fail("a second header");
    fail(`unknown record type ${JSON.stringify(o.type)}`);
  }
  if (!header) throw new HistoryError(`${HISTORY_FILE} has no header`);
  return { header, revisions, requests };
}

/** A concept's part of the history: its revisions, and the requests about it. */
export interface ConceptHistory {
  revisions: HistoryRevision[];
  requests: HistoryRequest[];
}

/**
 * The history split the way Import writes it: each concept's revisions and
 * the requests about it travel with the concept (`concepts`: the zip's);
 * the rest (decided requests about concepts no longer there, open adds of
 * new ids) on their own. Pure.
 */
export function groupHistory(
  h: ParsedHistory,
  concepts: ReadonlySet<string>,
): {
  byConcept: Map<string, ConceptHistory>;
  others: HistoryRequest[];
} {
  const byConcept = new Map<string, ConceptHistory>();
  const of = (id: string) => {
    let g = byConcept.get(id);
    if (!g) {
      g = { revisions: [], requests: [] };
      byConcept.set(id, g);
    }
    return g;
  };
  for (const [id, revs] of h.revisions) of(id).revisions.push(...revs);
  const others: HistoryRequest[] = [];
  for (const r of h.requests) {
    if (concepts.has(r.concept)) of(r.concept).requests.push(r);
    else others.push(r);
  }
  return { byConcept, others };
}

/** A key-order-free JSON of a value, to compare two snapshots. Pure. */
export function canonicalJson(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonicalJson).join(",")}]`;
  if (isObj(x)) {
    return `{${Object.keys(x)
      .filter((k) => x[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(x[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(x) ?? "null";
}
