/**
 * The librocat tool surface: the table the MCP endpoint serves
 * (`apps/web/src/app/mcp/route.ts`, over a Convex-backed Backend, with
 * mcp-handler), on librocat.com and on a self-hosted instance alike.
 *
 * Every description is read by the agent on every session, so each says
 * what the agent needs to call the tool well and nothing more; the docs
 * (docs/mcp-tools.md) and the skills carry the rest.
 *
 * Built on the official MCP TypeScript SDK v2. This file imports only the
 * pure core (`@librocat/core/format`), so the web app imports it as
 * `@librocat/server/tools`.
 */

import { STATUSES, type Status } from "@librocat/core/format";
import type { McpServer, ServerContext } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

type Maybe<T> = T | Promise<T>;

export interface ConceptFilters {
  type?: string;
  tag?: string;
  status?: string;
  /** Scope to one shelf: the leading directory of the concept id, e.g. "acme". */
  shelf?: string;
  /** Only concepts this writer wrote: an agent's name, a person, or "me". */
  author?: string;
  limit?: number;
}

export interface ConceptWrite {
  type: string;
  title?: string;
  description?: string;
  body?: string;
  tags?: string[];
  id?: string;
  status?: Status;
  /** OKF `stale_after`: when to check this concept again (ISO date). */
  stale_after?: string;
  /** What the concept describes (OKF `sources`): repository paths or URLs. */
  sources?: string[];
}

export interface ConceptPatch {
  body?: string;
  title?: string;
  description?: string;
  tags?: string[];
  type?: string;
  status?: Status;
  /** Retire this concept in favor of another ("see" reference); implies deprecated. */
  superseded_by?: string;
  /** OKF `stale_after`: when to check this concept again; "" clears it. */
  stale_after?: string;
  /** Record that the writer checked the concept still holds (OKF `verified`). */
  verify?: boolean;
  /** What the concept describes (OKF `sources`), replacing the list; [] clears it. */
  sources?: string[];
  /** Move the concept to this id and rewrite every link to it (authority control). */
  new_id?: string;
  /** See also: concepts a reader may want next (frontmatter `related`), replacing the list; [] clears it. */
  related?: string[];
  /** The `updated_at` read with `get_concept`: if the concept changed since, nothing is written. */
  base?: number;
}

/**
 * How a write held for approval is grouped: `request` opens a request of
 * several (a title and the agent's message for the reviewer); `request_id`
 * adds to one of the agent's own, or sends a sent-back one again. Ignored
 * when the write goes in at once.
 */
export interface HeldAs {
  request?: { title: string; message?: string };
  request_id?: string;
  /** The person's note (`review_shelf`'s `notes`) this write answers: it closes, linked to it. */
  for_note?: string;
}

/** What `get_concept` adds to a concept: its revisions, or one revision in place of it. */
export interface ConceptRead {
  history?: boolean;
  revision?: string;
}

/**
 * A source to keep, for `add_source`: its text (a document, page, or
 * transcript); or a URL `location` alone, which librocat fetches (the reading
 * list, on paid plans); or a file, in two steps: `file` asks for an upload
 * URL, and `storage_id` attaches what was uploaded there.
 */
export interface SourceWrite {
  title?: string;
  text?: string;
  /** Where the original lives: its URL, or a path. */
  location?: string;
  kind?: string;
  /** Replace the kept source with this id, or give a new one this id. */
  id?: string;
  /** A file to upload: its name, type, and size in bytes. The reply has the upload URL. */
  file?: { name: string; type?: string; size: number };
  /** The storageId an upload returned: attach that file. */
  storage_id?: string;
  /** The uploaded file's name, when attaching it. */
  filename?: string;
}

/** One place on the dashboard, for `show`: a concept, a folder, a kept file, a Needs you group, a History day, or a search. */
export interface ShowPlace {
  id?: string;
  dir?: string;
  source?: string;
  needs?: "approve" | "merges" | "confirm" | "retire" | "agent" | "all";
  history?: string;
  query?: string;
}

/** A proposal a person's agent files on Libro's review shelf, for `propose`. */
export interface ProposalWrite {
  kind: "merge" | "supersede" | "deprecate" | "synonym";
  subject: string;
  target?: string;
  reason: string;
  /** merge: `target` as it reads after the merge. */
  draft?: { title?: string; description?: string; tags?: string[]; body?: string };
}

export type Decision = "approve" | "dismiss" | "verify" | "withdraw";

/** One preferred tag's thesaurus entry, Z39.19-shaped (see @librocat/core library.ts). */
export interface TermPatch {
  broader?: string[];
  narrower?: string[];
  related?: string[];
  use_for?: string[];
  scope_note?: string;
}

/**
 * A change to the library itself, for `manage_library`: its name, Approve
 * changes, an invite emailed to someone (or revoking it), or a person's role. Without
 * `confirm`, the backend changes nothing and returns a `preview`.
 */
export interface ManageCall {
  action:
    | "rename"
    | "set_approvals"
    | "set_editor_approvals"
    | "invite"
    | "revoke_invite"
    | "set_role";
  name?: string;
  on?: boolean;
  email?: string;
  person?: string;
  role?: "admin" | "editor" | "reader";
  confirm?: boolean;
}

/**
 * What a library provides to the tools: the web app implements it over
 * Convex (apps/web/src/lib/mcp-backend.ts). A method returns a
 * JSON-serializable value, or throws an Error whose message becomes the
 * `{"error": ...}` tool result.
 */
export interface Backend {
  search(query: string, filters: ConceptFilters & { sources?: boolean }): Maybe<unknown>;
  /**
   * A question in plain words: Libro reads what the words find and returns
   * the concept and passage that answer it, how sure it is, the runners-up,
   * and the word hits; `gap` when nothing answers.
   */
  ask(question: string, opts: { shelf?: string }): Maybe<unknown>;
  /**
   * Make the person's open dashboard go to one place: `{ url, shown }`, the
   * place's address always, and whether a pointer was left for the dashboard.
   * Optional: a backend with no dashboard leaves it out.
   */
  show?(place: ShowPlace): Maybe<unknown>;
  /**
   * One concept with its `links` (outbound and inbound), and its revisions
   * with `history`; with `revision`, that revision instead. Null when the
   * concept does not exist.
   */
  getConcept(id: string, opts?: ConceptRead): Maybe<unknown>;
  /** Up to 20 concepts as they are, `{ concepts, missing? }` (a library copied a page at a time). */
  getConcepts(ids: string[]): Maybe<unknown>;
  /** By `cursor` (null for the first page), `{ concepts, cursor }`; else by `offset`, an array. */
  list(filters: ConceptFilters & { offset?: number; cursor?: string | null }): Maybe<unknown>;
  graph(id: string, opts: { depth?: number }): Maybe<unknown>;
  /**
   * Write one concept. A new one's result carries `possible_duplicates`
   * unless `duplicates` is false (the batch form sets it past its first
   * BATCH_DUPLICATE_LOOKUPS concepts).
   */
  ingestText(opts: ConceptWrite & HeldAs, lookup?: { duplicates?: boolean }): Maybe<unknown>;
  /** Change some fields; with `new_id`, move the concept first and rewrite the links to it. */
  update(id: string, opts: ConceptPatch & HeldAs): Maybe<unknown>;
  /**
   * Delete one concept (weeding); inbound links from other concepts become
   * broken links. `source:<id>` deletes a kept source copy instead.
   */
  deleteConcept(id: string, held?: HeldAs): Maybe<unknown>;
  /**
   * Files changed (paths from the repository root): the live concepts whose
   * OKF `resource` or `sources` name one are marked for review.
   */
  filesChanged(paths: string[], opts: { commit?: string; shelf?: string }): Maybe<unknown>;
  /** The tag thesaurus (controlled vocabulary). */
  thesaurus(): Maybe<unknown>;
  /** Set (or remove with null) one preferred tag's relations. */
  setTerm(tag: string, term: TermPatch | null): Maybe<unknown>;
  /** Finding aids: one Markdown shelf list per directory (`list` with `format: "markdown"`). */
  findingAid(opts: { dir?: string }): Maybe<unknown>;
  /**
   * The library's shelves (`list` with `format: "shelves"`), most recently
   * changed first: `{ shelves: [{ shelf, count, total, updated_at }], total }`;
   * `shelf: ""` holds the ids with no shelf. With `dir`, the folders inside
   * that folder: `count` directly in each, `total` beneath it.
   */
  shelves(opts?: { dir?: string }): Maybe<unknown>;
  status(): Maybe<unknown>;
  /** Keep a source's text, so it can be quoted exactly later. */
  addSource(source: SourceWrite): Maybe<unknown>;
  /** Kept sources: the list, passages for a query, or one source's parts. */
  getSource(opts: {
    ref?: string;
    query?: string;
    part?: number;
    parts?: number;
    limit?: number;
    cursor?: string;
  }): Maybe<unknown>;
  /**
   * Libro's review shelf: the open proposals, oldest first, and `weeding`,
   * the CREW/MUSTIE report (deprecated, broken links, orphans, blank
   * records, past their review date, and circulation over `days`).
   */
  reviewShelf(opts: {
    kind?: string;
    limit?: number;
    days?: number;
    route?: "agent" | "person";
    take?: boolean;
    kinds?: "all";
  }): Maybe<unknown>;
  /** File a proposal on the shelf, for a person to decide. */
  propose(p: ProposalWrite): Maybe<unknown>;
  /** A person's decision on a proposal; `withdraw`, the agent's own change request. */
  decide(id: string, decision: Decision, date?: string): Maybe<unknown>;
  /** An Admin's change to the library, previewed until `confirm` (see ManageCall). */
  manage(call: ManageCall): Maybe<unknown>;
}

/** The web app resolves its backend per request, from the bearer token in `ctx.http.authInfo`. */
export type BackendFactory = (ctx: ServerContext) => Backend;

function json(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

/**
 * Run a tool body; a thrown Error becomes an `{"error": ...}` result. A
 * result with an `image` ({data, mimeType}, from a kept source) also comes
 * back as an image, which an agent that reads images sees.
 */
async function run(body: () => Maybe<unknown>) {
  try {
    const out = await body();
    const image = (out as { image?: { data?: unknown; mimeType?: unknown } } | null)?.image;
    if (image && typeof image.data === "string" && typeof image.mimeType === "string") {
      const { image: _, ...rest } = out as Record<string, unknown>;
      return {
        content: [
          ...json(rest).content,
          { type: "image" as const, data: image.data, mimeType: image.mimeType },
        ],
      };
    }
    return json(out);
  } catch (exc) {
    return json({ error: exc instanceof Error ? exc.message : String(exc) });
  }
}

const statusArg = z.enum(STATUSES).optional().describe("draft, stable (default), or deprecated");

const authorArg = z
  .string()
  .optional()
  .describe("Its writer: an agent's name, a member's email, or 'me'");

const shelfArg = z.string().optional().describe("The leading directory of ids, e.g. 'acme'");

const sourcesArg = z
  .array(z.string().max(500))
  .max(50)
  .optional()
  .describe("Repository paths ('src/auth/' for a directory), links, or a kept source's `cite`");

const staleAfterArg = z
  .string()
  .optional()
  .describe("ISO date to check it again, for anything time-bound");

const reads = (title: string) => ({
  title,
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
});
const writes = (
  title: string,
  hints: { destructive?: boolean; idempotent?: boolean; openWorld?: boolean } = {},
) => ({
  title,
  annotations: {
    readOnlyHint: false,
    destructiveHint: hints.destructive ?? false,
    idempotentHint: hints.idempotent ?? false,
    openWorldHint: hints.openWorld ?? false,
  },
});

/** A held write's grouping, the same on `ingest`, `update`, and `delete` (HeldAs). */
const heldArgs = {
  request: z
    .object({
      title: z.string().min(1).max(120),
      message: z.string().max(1000).optional().describe("Why, in your words, for the reviewer"),
    })
    .optional()
    .describe("If held: open a request of several with this title"),
  request_id: z
    .string()
    .optional()
    .describe("If held: add to your open request, or send a sent-back one again"),
  for_note: z.string().optional().describe("The id of the person's note this write answers"),
};

/**
 * The concepts of one `ingest` batch that are compared with the library for
 * `possible_duplicates`: each is a lookup in the word index, so a batch of
 * 100 stays a bounded read. Later concepts in the batch get none.
 */
export const BATCH_DUPLICATE_LOOKUPS = 20;

/**
 * Each tool's title and behavior hints (MCP tool annotations). Hosts show the
 * title and act on the hints: a host may ask before a call that isn't
 * read-only, and ChatGPT's directory requires all three hints on every tool.
 * Destructive: it can delete or overwrite with no revision to restore from
 * (every concept write keeps one). Open world: it reaches past the library
 * (a page librocat fetches). docs/mcp-tools.md gives each one's reason.
 */
export const TOOLS = {
  search: reads("Search the library"),
  ask: reads("Ask Libro"),
  // Not read-only: it leaves a pointer for the person's open dashboard.
  show: writes("Show in the dashboard", { idempotent: true }),
  get_concept: reads("Read a concept"),
  list: reads("List concepts"),
  graph: reads("Concept graph"),
  ingest: writes("Write concepts"),
  update: writes("Update a concept"),
  delete: writes("Delete a concept or source", { destructive: true, idempotent: true }),
  files_changed: writes("Mark changed files' concepts for review", { idempotent: true }),
  thesaurus: reads("Read the thesaurus"),
  set_term: writes("Set a thesaurus entry", { destructive: true, idempotent: true }),
  status: reads("Library status"),
  add_source: writes("Keep a source", { destructive: true, openWorld: true }),
  get_source: reads("Read a kept source"),
  // Not read-only: `take: true` claims items for an hour.
  review_shelf: writes("Libro's review shelf", { idempotent: true }),
  propose: writes("Propose a change to the shelf"),
  decide: writes("Decide a shelf proposal"),
  manage_library: writes("Manage the library", { destructive: true, openWorld: true }),
} as const;

/** Register the librocat tools on an MCP server over the given backend. */
export function registerTools(server: McpServer, backend: Backend | BackendFactory): void {
  const be = (ctx: ServerContext): Backend =>
    typeof backend === "function" ? backend(ctx) : backend;

  server.registerTool(
    "search",
    {
      ...TOOLS.search,
      description:
        "Search by words, in any of their forms and through the thesaurus; title, " +
        "description, and tag matches rank first. Returns concepts with snippets, then " +
        'matching kept sources (`type: "Source"`). Nothing found? Try the words a concept ' +
        "about it would use.",
      inputSchema: z.object({
        query: z.string().describe("Words to find"),
        type: z.string().optional().describe("Only this concept type"),
        tag: z.string().optional().describe("Only this tag and its narrower tags"),
        status: z.string().optional(),
        shelf: shelfArg,
        author: authorArg,
        limit: z.number().int().min(1).max(100).default(20).describe("At most 50 come back"),
        sources: z.boolean().default(true).describe("false: concepts only"),
      }),
    },
    ({ query, type, tag, status, shelf, author, limit, sources }, ctx) =>
      run(() => be(ctx).search(query, { type, tag, status, shelf, author, limit, sources })),
  );

  server.registerTool(
    "ask",
    {
      ...TOOLS.ask,
      description:
        "Ask the library a question in plain words, before answering one about the project. " +
        "Libro reads what the words find and returns `answer`: the concept, the `passage` " +
        'that answers, and `sure` ("Libro is 91% sure"); `maybe` and `runners_up` when ' +
        "it isn't sure. `gap: true`: nothing answers, so it waits in `review_shelf` for an " +
        "agent to write. Asked about the library itself (what waits, what changed, where " +
        "something is, who wrote it, its numbers), it reports from records: `kind` is " +
        "`list`, `place`, `stats`, or `none`, and `understood` says how it read the question. " +
        "One Libro credit when Libro reads; for exact words, `search` (free).",
      inputSchema: z.object({
        question: z.string().min(1).max(300).describe("The question, as the person asked it"),
        shelf: shelfArg,
      }),
    },
    ({ question, shelf }, ctx) => run(() => be(ctx).ask(question, { shelf })),
  );

  server.registerTool(
    "show",
    {
      ...TOOLS.show,
      description:
        "Make the person's open librocat dashboard go to one place, when they ask where " +
        "something is: a concept (`id`), a folder (`dir`), a kept file (`source`), a Needs " +
        "you group (`needs`), a History day (`history`, YYYY-MM-DD), or a word search " +
        "(`query`). Returns its `url` (give it to the person) and `shown`: the dashboard " +
        "goes there when they return to it, within 10 minutes.",
      inputSchema: z.object({
        id: z.string().optional().describe("A concept id"),
        dir: z.string().optional().describe("A folder path, e.g. 'platform/deploys'"),
        source: z.string().optional().describe("A kept source's id or `cite`"),
        needs: z.enum(["approve", "merges", "confirm", "retire", "agent", "all"]).optional(),
        history: z.string().optional().describe("A day, YYYY-MM-DD"),
        query: z.string().max(300).optional().describe("Words to search"),
      }),
    },
    (place, ctx) =>
      run(() => {
        const b = be(ctx);
        if (!b.show) return { error: "this librocat has no dashboard to show" };
        const given = Object.fromEntries(
          Object.entries(place).filter(([, v]) => v !== undefined),
        ) as ShowPlace;
        return b.show(given);
      }),
  );

  server.registerTool(
    "get_concept",
    {
      ...TOOLS.get_concept,
      description:
        "Read one concept in full, with its `links` (outbound and inbound). `history: true` " +
        "adds its revisions, newest first, each with who wrote it (`person`, `client`) and " +
        "`changed` (what it did, the fields it changed, body lines added/removed); `revision` " +
        "reads one revision instead, its `changed` with each field's `from`/`to` and the body " +
        "as a unified `diff` (capped; `diff_truncated` says so). With `ids`, up to 20 " +
        "concepts as they are (for copying a library).",
      inputSchema: z.object({
        id: z.string().optional().describe("Concept id, e.g. 'code/auth/login'"),
        ids: z.array(z.string()).min(1).max(20).optional(),
        history: z.boolean().optional().describe("Add the revision list"),
        revision: z.string().optional().describe("A revision from the list"),
      }),
    },
    ({ id, ids, history, revision }, ctx) =>
      run(async () => {
        if (ids) return await be(ctx).getConcepts(ids);
        if (!id) return { error: "get_concept needs an `id`, or `ids`" };
        return (
          (await be(ctx).getConcept(id, { history, revision })) ?? {
            error: `concept not found: ${id}`,
          }
        );
      }),
  );

  server.registerTool(
    "list",
    {
      ...TOOLS.list,
      description:
        "List concepts' catalog records, by type, tag, status, shelf, or author. Page a " +
        "whole library with `cursor`: null, then each page's `cursor` until it's null. " +
        "`format: \"shelves\"` returns the library's shelves instead (an id's part before its " +
        "first '/'), each with its concept count, most recently changed first: look here " +
        "before filing a new concept; with `dir`, the folders inside that folder. " +
        '`format: "markdown"` returns the finding aids: a ' +
        "Markdown shelf list per directory.",
      inputSchema: z.object({
        type: z.string().optional(),
        tag: z.string().optional(),
        status: z.string().optional(),
        shelf: shelfArg,
        author: authorArg,
        limit: z.number().int().min(1).max(500).default(100).describe("At most 100 come back"),
        offset: z.number().int().min(0).default(0).describe("Through the first 500"),
        cursor: z.string().nullable().optional(),
        format: z.enum(["json", "markdown", "shelves"]).default("json"),
        dir: z
          .string()
          .optional()
          .describe("markdown: only this directory and below; shelves: the folders inside it"),
      }),
    },
    ({ type, tag, status, shelf, author, limit, offset, cursor, format, dir }, ctx) =>
      run(() =>
        format === "markdown"
          ? be(ctx).findingAid({ dir })
          : format === "shelves"
            ? dir
              ? be(ctx).shelves({ dir })
              : be(ctx).shelves()
            : be(ctx).list({
                type,
                tag,
                status,
                shelf,
                author,
                limit,
                ...(cursor !== undefined ? { cursor } : { offset }),
              }),
      ),
  );

  server.registerTool(
    "graph",
    {
      ...TOOLS.graph,
      description: "The concepts around `id`, breadth first, as nodes and edges.",
      inputSchema: z.object({
        id: z.string(),
        depth: z.number().int().min(1).max(4).default(1),
      }),
    },
    ({ id, depth }, ctx) => run(() => be(ctx).graph(id, { depth })),
  );

  // A batch item has the same fields as a single write, described once (on the single form).
  const conceptWrite = z.object({
    type: z.string(),
    title: z.string().optional(),
    description: z.string().optional(),
    body: z.string().default(""),
    tags: z.array(z.string()).optional(),
    id: z.string().optional(),
    status: z.enum(STATUSES).optional(),
    stale_after: z.string().optional(),
    sources: z.array(z.string().max(500)).max(50).optional(),
  });

  server.registerTool(
    "ingest",
    {
      ...TOOLS.ingest,
      description:
        "Write an OKF concept and index it; returns its id. An existing `id` is overwritten " +
        "in full (`update` changes some fields). A new concept may come back with " +
        "`possible_duplicates`, concepts that share its words: if one is the same subject, " +
        "`update` it and `delete` the new one, or `propose` a merge. `concepts` writes up to " +
        `100, with a result per item (the first ${BATCH_DUPLICATE_LOOKUPS} get duplicates). ` +
        "A body over 2,000 characters still writes and comes back with a `note` to split it. " +
        "May be held for approval: `proposed: true` and a `url` mean it waits, unsearchable; " +
        "tell the person. Related writes go in one request: `request` on the first, then its " +
        "`request_id`.",
      inputSchema: conceptWrite.extend({
        type: z
          .string()
          .optional()
          .describe("'Note' or 'Decision'; any other type is filed as 'Note'"),
        description: z.string().optional().describe("One sentence"),
        id: z.string().optional().describe("Path without .md; omit to derive one"),
        status: statusArg,
        stale_after: staleAfterArg,
        sources: sourcesArg,
        concepts: z.array(conceptWrite).min(1).max(100).optional(),
        ...heldArgs,
      }),
    },
    async ({ concepts, request, request_id, for_note, ...single }, ctx) => {
      const note = for_note ? { for_note } : {};
      if (concepts) {
        const b = be(ctx);
        const results = [];
        // Held, the batch is one request: the first item opens it, the rest join it.
        let held: HeldAs = {
          ...(request ? { request } : {}),
          ...(request_id ? { request_id } : {}),
        };
        for (const [i, c] of concepts.entries()) {
          try {
            const duplicates = i < BATCH_DUPLICATE_LOOKUPS;
            const result = await b.ingestText({ ...c, ...held, ...note }, { duplicates });
            const joined = (result as { request_id?: unknown } | null)?.request_id;
            if (typeof joined === "string" && held.request) held = { request_id: joined };
            results.push({ ok: true, result });
          } catch (exc) {
            results.push({ ok: false, error: exc instanceof Error ? exc.message : String(exc) });
          }
        }
        return json({ written: results.filter((r) => r.ok).length, results });
      }
      if (!single.type) return json({ error: "`type` is required (or pass `concepts`)" });
      return run(() =>
        be(ctx).ingestText({
          ...single,
          type: single.type as string,
          ...(request ? { request } : {}),
          ...(request_id ? { request_id } : {}),
          ...note,
        }),
      );
    },
  );

  server.registerTool(
    "update",
    {
      ...TOOLS.update,
      description:
        "Change some of a concept's fields; the rest stay. `new_id` moves it and rewrites " +
        "every link to it. `base`: the `updated_at` you read; if it changed since, you get " +
        "`conflict: true` and nothing is written. May be held for approval (`proposed: true`; " +
        "`request`/`request_id` as on `ingest`).",
      inputSchema: z.object({
        id: z.string(),
        new_id: z.string().optional(),
        body: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        tags: z.array(z.string()).optional(),
        type: z.string().optional(),
        status: statusArg,
        superseded_by: z.string().optional().describe("Its replacement; sets status deprecated"),
        stale_after: staleAfterArg.describe('Review date, ISO; "" clears it'),
        verify: z
          .boolean()
          .optional()
          .describe("You checked it holds; a passed review date moves 90 days on"),
        sources: sourcesArg.describe("Replaces the list; [] clears it"),
        related: z
          .array(z.string())
          .max(10)
          .optional()
          .describe("See also: ids a reader may want next, replacing the list; [] clears it"),
        base: z.number().optional().describe("The `updated_at` get_concept returned"),
        ...heldArgs,
      }),
    },
    ({ id, ...patch }, ctx) => run(() => be(ctx).update(id, patch)),
  );

  server.registerTool(
    "delete",
    {
      ...TOOLS.delete,
      description:
        "Delete a concept (weeding): links to it break until fixed, and its id is never " +
        "given out again. `source:<id>` deletes a kept source. Deleting a concept may be held " +
        "for approval (`proposed: true`; `request`/`request_id` as on `ingest`).",
      inputSchema: z.object({ id: z.string(), ...heldArgs }),
    },
    ({ id, request, request_id, for_note }, ctx) =>
      run(() =>
        request || request_id || for_note
          ? be(ctx).deleteConcept(id, {
              ...(request ? { request } : {}),
              ...(request_id ? { request_id } : {}),
              ...(for_note ? { for_note } : {}),
            })
          : be(ctx).deleteConcept(id),
      ),
  );

  server.registerTool(
    "files_changed",
    {
      ...TOOLS.files_changed,
      description:
        "After a commit, merge, or pull request: every live concept whose `sources` name a " +
        "changed file comes up for review (`stale: true`, and on Libro's shelf) until it is " +
        "`update`d with `verify: true` or retired. Returns the concepts marked.",
      inputSchema: z.object({
        paths: z
          .array(z.string().max(500))
          .min(1)
          .max(1000)
          .describe("As `git diff --name-only` prints them"),
        commit: z.string().max(200).optional(),
        shelf: shelfArg,
      }),
    },
    ({ paths, commit, shelf }, ctx) => run(() => be(ctx).filesChanged(paths, { commit, shelf })),
  );

  server.registerTool(
    "thesaurus",
    {
      ...TOOLS.thesaurus,
      description:
        "Read the tag vocabulary: each preferred tag's broader, narrower, and related " +
        "tags, `use_for` synonyms, and scope note. Reuse its tags before coining one.",
    },
    (ctx) => run(() => be(ctx).thesaurus()),
  );

  server.registerTool(
    "set_term",
    {
      ...TOOLS.set_term,
      description:
        "Set one preferred tag's thesaurus entry. Writes map `use_for` synonyms onto the " +
        "tag, and a tag filter includes its `narrower` tags. Omitted fields are kept, `[]` " +
        'or `""` clears one, and `remove: true` drops the entry. Refused while the library ' +
        "approves changes: `propose` a synonym instead.",
      inputSchema: z.object({
        tag: z.string().describe("The preferred tag, lowercase"),
        broader: z.array(z.string()).optional(),
        narrower: z.array(z.string()).optional(),
        related: z.array(z.string()).optional(),
        use_for: z.array(z.string()).optional(),
        scope_note: z.string().max(500).optional().describe("What the tag covers"),
        remove: z.boolean().default(false),
      }),
    },
    ({ tag, broader, narrower, related, use_for, scope_note, remove }, ctx) =>
      run(() =>
        be(ctx).setTerm(tag, remove ? null : { broader, narrower, related, use_for, scope_note }),
      ),
  );

  server.registerTool(
    "status",
    {
      ...TOOLS.status,
      description:
        "The library: counts, `libro` (items waiting for an agent, for the person, and what " +
        "agents did this week), the type and tag vocabulary, links, plan, quota, Libro's " +
        "credits used and left this month, kept sources, your role in it (a reader only " +
        "reads), its people and each one's connected agents (app, last connected), and " +
        "the other libraries you can reach, whether Approve changes is on, and for an admin " +
        "the seats and the invites waiting. Read-only: `manage_library` changes the name, " +
        "Approve changes, invites, and roles; billing is on the dashboard.",
    },
    (ctx) => run(() => be(ctx).status()),
  );

  server.registerTool(
    "add_source",
    {
      ...TOOLS.add_source,
      description:
        "Keep a document or picture (PDF, Office, text, code, an image) or text you read, " +
        "so any agent can find and quote it; a recording, as its transcript. A file: " +
        "`file` returns an upload URL and a `curl` line; POST the bytes, then pass " +
        "`storage_id`. No shell: ask the person to add it on the dashboard (Add). " +
        "Text: `title` and `text`. A URL alone keeps the page, or the PDF, Office file, or picture it points to (paid plans). Put the " +
        "returned `cite` in each concept's `sources`. Title a picture by what it shows. New " +
        "text for a kept URL or `id` replaces it and puts its concepts up for review.",
      inputSchema: z.object({
        title: z.string().min(1).max(200).optional(),
        text: z.string().min(1).optional().describe("Markdown or plain text"),
        location: z.string().max(500).optional().describe("Its URL or path"),
        kind: z
          .enum([
            "md",
            "txt",
            "html",
            "pdf",
            "docx",
            "document",
            "sheet",
            "slides",
            "transcript",
            "other",
          ])
          .optional(),
        id: z.string().optional().describe("Replace this kept source, or name a new one"),
        file: z
          .object({
            name: z.string().min(1).max(200),
            type: z.string().optional(),
            size: z.number().int().min(1),
          })
          .optional()
          .describe("Step 1: name, MIME type, size in bytes"),
        storage_id: z.string().optional().describe("Step 2: what the upload returned"),
        filename: z.string().max(200).optional(),
      }),
    },
    (args, ctx) =>
      run(() => {
        if (!args.file && !args.storage_id) {
          if (!args.text && !args.location)
            throw new Error(
              "pass `text`, a URL as `location`, or a file (`file`, then `storage_id`)",
            );
          if (args.text && !args.title) throw new Error("a source with `text` needs a `title`");
        }
        return be(ctx).addSource(args);
      }),
  );

  server.registerTool(
    "get_source",
    {
      ...TOOLS.get_source,
      description:
        "Read kept sources, for the exact words a concept summarizes. No `ref`: the list, " +
        "unread first, or with `query` passages from all. With `ref` (a `sources` entry): " +
        "who cites it and its first part (about a page); `part` reads on, `query` finds " +
        "passages. A file has a `download_url` for an hour or two (past 16 MB, " +
        "`download_parts`); a picture comes back as an image too.",
      inputSchema: z.object({
        ref: z.string().optional().describe("`source:<id>` or its URL"),
        query: z.string().optional(),
        part: z.number().int().min(1).optional(),
        parts: z.number().int().min(1).max(50).optional().describe("Parts to read from `part`"),
        limit: z.number().int().min(1).max(200).optional(),
        cursor: z.string().optional().describe("'' lists every source in id order"),
      }),
    },
    ({ ref, query, part, parts, limit, cursor }, ctx) =>
      run(() => be(ctx).getSource({ ref, query, part, parts, limit, cursor })),
  );

  server.registerTool(
    "review_shelf",
    {
      ...TOOLS.review_shelf,
      description:
        "Libro's shelf, oldest first, and `weeding`: deprecated, broken links, orphans, blank " +
        "records, past review dates, not retrieved in `days`. Each item has a `route`: " +
        "`agent` (needs writing or checking: work it without being asked, leaving the result " +
        "for the person) or `person` (ready for the person to decide; never `decide` it " +
        'without their yes). `route: "agent"` lists only yours, and `take: true` claims them ' +
        "for an hour so another agent doesn't. `supersede`: `target` replaces `subject` (if " +
        "`subject` says more, `propose` a merge). `merge`: `draft` is `target` after it; " +
        "`support`, Libro's confidence it adds nothing. `stale`: check it, then `verify` or " +
        "fix it. `date`: `target` is a review date. `related`: `target` as a see-also of " +
        "`subject`. `shelve`: move `subject` onto shelf `target`. Also `deprecate`, `synonym` " +
        "(tags), and `add`, `edit`, `delete`: agents' writes waiting for approval (`changes`: " +
        "how many in one request). `sure`: Libro is sure. With no `kind`, `missing`: questions " +
        "nothing answered this week and files no concept cites yet, for you to fill; `notes`: " +
        "what a person asked to change, to write with `for_note`. " +
        "`your_requests`: your own held writes and their `state`; `changes_requested` (fix as " +
        "the `note` says) and `out_of_date` (redo from the current text) are yours to send " +
        "again with `request_id`.",
      inputSchema: z.object({
        kind: z
          .enum([
            "supersede",
            "merge",
            "deprecate",
            "synonym",
            "stale",
            "date",
            "related",
            "shelve",
            "add",
            "edit",
            "delete",
          ])
          .optional(),
        route: z
          .enum(["agent", "person"])
          .optional()
          .describe("Only items for an agent, or ready for the person"),
        take: z.boolean().optional().describe("With route agent: claim them for an hour"),
        limit: z.number().int().min(1).max(200).default(50),
        days: z.number().int().min(1).max(3650).default(90),
      }),
    },
    ({ kind, route, take, limit, days }, ctx) =>
      run(() => be(ctx).reviewShelf({ kind, route, take, limit, days, kinds: "all" })),
  );

  server.registerTool(
    "propose",
    {
      ...TOOLS.propose,
      description:
        "File a proposal for the person to decide. A duplicate: read both, then `merge` with " +
        "a `draft` of `target` after it, every fact and link from both and nothing invented " +
        "(Libro scores it). Or `supersede`, `deprecate`, `synonym` (tags). Nothing changes " +
        "until `decide`.",
      inputSchema: z.object({
        kind: z.enum(["merge", "supersede", "deprecate", "synonym"]),
        subject: z.string().describe("The concept, or tag, that goes"),
        target: z.string().optional().describe("The one that stays"),
        reason: z.string().min(1).max(1000).describe("Why, in a sentence"),
        draft: z
          .object({
            title: z.string().optional(),
            description: z.string().optional(),
            tags: z.array(z.string()).optional(),
            body: z.string().optional(),
          })
          .optional(),
      }),
    },
    (p, ctx) => run(() => be(ctx).propose(p)),
  );

  server.registerTool(
    "decide",
    {
      ...TOOLS.decide,
      description:
        "Carry out the person's decision on a proposal: `approve` applies it as a revision, " +
        "`dismiss` drops it, `verify` (a `stale` one) records that it holds. Approving a " +
        "`date` proposal sets `target`, or `date` if the person picked another. Only once the " +
        "person said yes to it; never on your own. Refused while the library approves " +
        "changes: a person decides on the dashboard. `withdraw` takes back a request of your " +
        "own (its `request` from `your_requests`).",
      inputSchema: z.object({
        id: z.string(),
        decision: z.enum(["approve", "dismiss", "verify", "withdraw"]),
        date: z
          .string()
          .optional()
          .describe(
            "Approving a `date` proposal only: the review date the person picked instead, " +
              "YYYY-MM-DD, after today",
          ),
      }),
    },
    ({ id, decision, date }, ctx) => run(() => be(ctx).decide(id, decision, date)),
  );

  server.registerTool(
    "manage_library",
    {
      ...TOOLS.manage_library,
      description:
        "An admin's changes to this library, as the person: `rename` it (`name`), " +
        "`set_approvals` (`on: true`: agents' writes wait for approval; turning it off is " +
        "an admin's, on the dashboard), `set_editor_approvals` (`on: false`: only admins " +
        "approve; letting Editors approve is on the dashboard), `invite` someone by " +
        "`email` (`role` editor or reader; librocat emails them a link), `revoke_invite` " +
        "(the `email` of an invite waiting), or `set_role` of a " +
        "`person` in it (email or name; admin, editor, reader). Only when the person asks. " +
        "Call first without `confirm`: nothing changes, and `preview` says exactly what " +
        "will. Show the person that preview, word for word. Send `confirm: true`, with the " +
        "same arguments, only after the person has seen the preview and said yes. Anyone " +
        "else is refused, with " +
        "whom to ask. Removing people, billing, and deleting stay on the dashboard.",
      inputSchema: z.object({
        action: z.enum([
          "rename",
          "set_approvals",
          "set_editor_approvals",
          "invite",
          "revoke_invite",
          "set_role",
        ]),
        name: z.string().max(200).optional().describe("rename: the new name"),
        on: z
          .boolean()
          .optional()
          .describe(
            "set_approvals: true; set_editor_approvals: false (the rest is the dashboard's)",
          ),
        email: z
          .string()
          .max(254)
          .optional()
          .describe("invite, revoke_invite: their email address"),
        person: z.string().max(254).optional().describe("set_role: their email or name"),
        role: z
          .enum(["admin", "editor", "reader"])
          .optional()
          .describe("invite (editor by default) or set_role"),
        confirm: z.boolean().optional().describe("Only after the person said yes to the preview"),
      }),
    },
    (call, ctx) => run(() => be(ctx).manage(call)),
  );
}
