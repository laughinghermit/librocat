"use node";

/**
 * Read a piece of an import (convex/imports.ts) and write what it holds: the
 * concepts (every `.md` but OKF's reserved index.md and log.md), the
 * thesaurus's terms, the kept sources' text from `_sources/`, and, from
 * `history.jsonl` at the zip's root (convex/portable.ts), the history of the
 * concepts it creates. The browser cuts a big zip into pieces, each concept
 * with its own history, and attaches its files itself, as the dashboard
 * attaches one (src/lib/import-zip.ts).
 */

import {
  type Concept,
  parse,
  RESERVED_NAMES,
  sourcesOf,
  staleAfterOf,
  tagsOf,
} from "@librocat/core/format";
import {
  type ConceptHistory,
  groupHistory,
  HISTORY_FILE,
  HistoryError,
  type HistoryHeader,
  type HistoryRequest,
  parseHistory,
} from "@librocat/core/history-file";
import { THESAURUS_ID, type Thesaurus, thesaurusFrom } from "@librocat/core/library";
import { ConvexError, v } from "convex/values";
import JSZip from "jszip";
import { internal } from "./_generated/api";
import { action } from "./_generated/server";
import { authUserId } from "./identity";
import { MAX_IMPORT_BYTES } from "./imports";
import { emailsIn, isCurrent, restoreRequest, restoreRevision, sendable } from "./portable";

type ConceptWrite = {
  id: string;
  type: string;
  title?: string;
  description?: string;
  body?: string;
  tags?: string[];
  status?: string;
  stale_after?: string;
  sources?: string[];
};
type SourceWrite = { id?: string; title: string; text: string; location?: string; kind?: string };
type Failure = { id: string; error: string };

/** The history file's part of a bundle: each concept's, with whether its newest revision is its Markdown. */
export type BundleHistory = {
  header: HistoryHeader;
  byConcept: Map<string, ConceptHistory & { current: boolean }>;
  others: HistoryRequest[];
};

export type Bundle = {
  concepts: ConceptWrite[];
  terms: Thesaurus;
  sources: SourceWrite[];
  failed: Failure[];
  history?: BundleHistory;
};

const str = (x: unknown) => (typeof x === "string" && x.trim() ? x : undefined);

/** A concept as `ingest` takes it. */
function toWrite(c: Concept): ConceptWrite {
  const fm = c.frontmatter;
  const sources = sourcesOf(fm);
  return {
    id: c.id,
    type: c.type,
    title: str(fm.title),
    description: str(fm.description),
    body: c.body,
    tags: tagsOf(c),
    status: str(fm.status),
    stale_after: staleAfterOf(fm) ?? undefined,
    ...(sources.length ? { sources } : {}),
  };
}

/**
 * What a zip holds. The bundle is its `okf/` folder when it has one (what
 * Export makes), else the zip's top. A concept's id is its path there,
 * without `.md`. A history file at the zip's root is checked whole
 * (parseHistory): one that breaks a rule throws HistoryError.
 */
export async function readBundle(bytes: ArrayBuffer | Uint8Array): Promise<Bundle> {
  const zip = await JSZip.loadAsync(bytes);
  const files = Object.values(zip.files).filter(
    (f) => !f.dir && !f.name.startsWith("__MACOSX/") && !f.name.endsWith(".DS_Store"),
  );
  const root = files.some((f) => f.name.startsWith("okf/")) ? "okf/" : "";
  const out: Bundle = { concepts: [], terms: {}, sources: [], failed: [] };
  const texts = new Map<string, string>();
  let records: Record<string, unknown>[] = [];
  const historyFile = files.find((f) => f.name === HISTORY_FILE);
  // Every concept file's id, parsed or not (the thesaurus aside): what the history may name.
  const ids = new Set<string>();
  const parsed = new Map<string, Concept>();
  for (const f of files) {
    if (f === historyFile || !f.name.startsWith(root)) continue;
    const rel = f.name.slice(root.length);
    if (rel.startsWith("_sources/")) {
      const name = rel.slice("_sources/".length);
      if (name === "sources.json") {
        try {
          const parsed = JSON.parse(await f.async("string"));
          if (Array.isArray(parsed)) records = parsed;
        } catch {
          out.failed.push({ id: "_sources/sources.json", error: "not valid JSON" });
        }
      } else if (name.endsWith(".txt") && !name.includes("/")) {
        texts.set(name.slice(0, -".txt".length), await f.async("string"));
      }
      continue;
    }
    const base = rel.split("/").pop() ?? rel;
    if (!rel.endsWith(".md") || RESERVED_NAMES.has(base)) continue;
    const id = rel.slice(0, -".md".length);
    if (id !== THESAURUS_ID) ids.add(id);
    try {
      const concept = parse(await f.async("string"), { conceptId: id });
      if (concept.id === THESAURUS_ID) out.terms = thesaurusFrom(concept.frontmatter);
      else {
        out.concepts.push(toWrite(concept));
        parsed.set(concept.id, concept);
      }
    } catch (err) {
      out.failed.push({ id, error: err instanceof Error ? err.message : String(err) });
    }
  }
  for (const r of records) {
    const id = str(r.id);
    const title = str(r.title);
    const text = id ? texts.get(id) : undefined;
    // A file's text is read again when the file is attached; a source without text stays out.
    if (!id || !title || r.file || !text?.trim()) continue;
    out.sources.push({ id, title, text, location: str(r.location), kind: str(r.kind) });
  }
  if (historyFile) {
    const h = parseHistory(await historyFile.async("string"), { concepts: ids });
    const { byConcept, others } = groupHistory(h, ids);
    out.history = {
      header: h.header,
      others,
      byConcept: new Map(
        [...byConcept].map(([id, g]) => [
          id,
          { ...g, current: isCurrent(g.revisions.at(-1), parsed.get(id)) },
        ]),
      ),
    };
  }
  return out;
}

/** Change requests apart from the zip's concepts, written so many at a time. */
const REQUESTS_A_WRITE = 50;

const why = (err: unknown) =>
  err instanceof ConvexError ? String(err.data) : err instanceof Error ? err.message : String(err);

/** Import an uploaded zip into the library the person has open, then delete the upload. */
export const run = action({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    try {
      const userId = await authUserId(ctx);
      if (!userId) throw new ConvexError("not signed in");
      const workspaceId = await ctx.runQuery(internal.imports.target, { userId });
      if (!workspaceId) throw new ConvexError("no library yet");
      const blob = await ctx.storage.get(storageId);
      if (!blob) throw new ConvexError("the upload is gone: import the zip again");
      if (blob.size > MAX_IMPORT_BYTES) {
        throw new ConvexError(
          "this piece of the import is over 50 MB: import from the dashboard, which sends a zip in pieces",
        );
      }
      let bundle: Bundle;
      try {
        bundle = await readBundle(await blob.arrayBuffer());
      } catch (err) {
        // A history that breaks a rule stops the whole piece: nothing of it is written.
        if (err instanceof HistoryError) throw new ConvexError(err.message);
        throw new ConvexError("this file isn't a zip librocat can read");
      }
      const failed = [...bundle.failed];
      const history = bundle.history;
      // Who the history's people are here: members by email, else their recorded text.
      let members: Record<string, string> = {};
      if (history) {
        const emails = emailsIn([
          ...[...history.byConcept.values()].flatMap((g) => [
            ...g.revisions.flatMap((r) => [r.person, r.approved_by]),
            ...g.requests.flatMap((r) => [r.person, r.decided_by]),
          ]),
          ...history.others.flatMap((r) => [r.person, r.decided_by]),
        ]);
        if (emails.length > 0) {
          members = await ctx.runQuery(internal.imports.membersByEmail, { workspaceId, emails });
        }
        // Before any concept is written, while the library may still be empty.
        if (history.header.approve_changes) {
          await ctx.runMutation(internal.imports.approvalsFromHistory, { workspaceId, userId });
        }
      }
      // The vocabulary first, so the concepts' tags meet their terms.
      const terms = Object.entries(bundle.terms).map(([tag, term]) => ({ tag, term }));
      if (terms.length > 0) {
        try {
          await ctx.runMutation(internal.imports.writeTerms, { workspaceId, userId, terms });
        } catch (err) {
          failed.push({ id: "thesaurus", error: why(err) });
        }
      }
      let concepts = 0;
      let revisions = 0;
      let requests = 0;
      for (const concept of bundle.concepts) {
        const g = history?.byConcept.get(concept.id);
        const recorded = g?.revisions.map((x) => restoreRevision(x, members)) ?? [];
        const send = sendable(recorded);
        // `current` speaks of the newest recorded version: it holds only if that one is sent.
        const newest = send.at(-1)?.seq === recorded.at(-1)?.seq;
        try {
          const r = await ctx.runMutation(internal.imports.writeConcept, {
            workspaceId,
            userId,
            concept,
            ...(g
              ? {
                  history: {
                    current: g.current && newest,
                    revisions: send,
                    requests: g.requests.map((x) => restoreRequest(x, members)),
                  },
                }
              : {}),
          });
          concepts += 1;
          revisions += r.revisions;
          requests += r.requests;
          const left = r.restored ? recorded.length - r.revisions : 0;
          if (left > 0) {
            failed.push({
              id: concept.id,
              error:
                `${left} past version(s) stayed out: past this library's room for history, ` +
                "over its size limits, or holding a secret",
            });
          }
        } catch (err) {
          failed.push({ id: concept.id, error: why(err) });
        }
      }
      const others = history?.others ?? [];
      for (let i = 0; i < others.length; i += REQUESTS_A_WRITE) {
        try {
          requests += await ctx.runMutation(internal.imports.writeRequests, {
            workspaceId,
            userId,
            requests: others.slice(i, i + REQUESTS_A_WRITE).map((x) => restoreRequest(x, members)),
          });
        } catch (err) {
          failed.push({ id: "change requests", error: why(err) });
        }
      }
      let sources = 0;
      for (const source of bundle.sources) {
        try {
          await ctx.runMutation(internal.imports.writeSource, { workspaceId, userId, source });
          sources += 1;
        } catch (err) {
          failed.push({ id: `source:${source.id}`, error: why(err) });
        }
      }
      return {
        concepts,
        terms: terms.length,
        sources,
        revisions,
        requests,
        failed: failed.length,
        // The first few, for the dashboard to show.
        failures: failed.slice(0, 5),
      };
    } finally {
      await ctx.storage.delete(storageId);
    }
  },
});
