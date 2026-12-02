// Server-side data access for the dashboard, backed by Convex. The dashboard
// is the control plane (browse, export/delete, billing, connected agents);
// concept writes go through the MCP, per docs/architecture.md.

import { fetchAction, fetchMutation, fetchQuery } from "convex/nextjs";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { headers } from "next/headers";
import { cache } from "react";
import { api } from "../../convex/_generated/api";
import { getToken } from "./auth-server";
import { dateRange, parseDate, type Range } from "./dates";
import { conceptKinds, conceptType } from "./filters";
import { configuredOrigin } from "./oauth";
import { failure } from "./skew";

export { conceptHref, sourceHref } from "./hrefs";

const CONVEX_URL = process.env.NEXT_PUBLIC_CONVEX_URL;

// The shapes the pages render are the Convex functions' own return types.
type Overview = FunctionReturnType<typeof api.dashboard.overview>;
export type Status = Overview["status"];
export type Me = NonNullable<FunctionReturnType<typeof api.workspaces.me>>;
export type IndexCredits = NonNullable<Me["workspace"]>["indexCredits"];
export type Proposal = Overview["shelf"][number];
/** A question this week's searches found no answer for (Home). */
export type Gap = Overview["questions"]["gaps"][number];
/** A source no concept cites yet (Home). */
export type Waiting = Overview["waiting"][number];
export type History = NonNullable<FunctionReturnType<typeof api.dashboard.concept>["history"]>;
/** A list or search row: a summary, with a snippet from search. */
export type Concept =
  | FunctionReturnType<typeof api.concepts.list>["concepts"][number]
  | FunctionReturnType<typeof api.concepts.search>[number];

export type ApiResult<T> = { data: T | null; error: string | null };

const NOT_CONFIGURED = "The workspace backend is not connected (NEXT_PUBLIC_CONVEX_URL is unset).";

async function call<Q extends FunctionReference<"query">>(
  fn: Q,
  args: FunctionArgs<Q>,
): Promise<ApiResult<FunctionReturnType<Q>>> {
  if (!CONVEX_URL) return { data: null, error: NOT_CONFIGURED };
  try {
    const token = await getToken();
    return { data: await fetchQuery(fn, args, { token }), error: null };
  } catch (exc) {
    return { data: null, error: await failure(exc) };
  }
}

/**
 * `call` for a mutation. Every read of a library is one: it counts what it
 * reads against the library's calls (convex/metered.ts), so a page that
 * reads the library makes one such call; the small reads stay queries.
 */
async function mutate<M extends FunctionReference<"mutation">>(
  fn: M,
  args: FunctionArgs<M>,
): Promise<ApiResult<FunctionReturnType<M>>> {
  if (!CONVEX_URL) return { data: null, error: NOT_CONFIGURED };
  try {
    const token = await getToken();
    return { data: await fetchMutation(fn, args, { token }), error: null };
  } catch (exc) {
    return { data: null, error: await failure(exc) };
  }
}

/** Needs you in one counted call: the counts, the review shelf, and this week's questions. */
export const getOverview = () => mutate(api.dashboard.overview, {});

/** Who is signed in, with their library: once a request, though the layout and the page both ask. */
export const getMe = cache(() => call(api.workspaces.me, {}));

/** Whether Libro's review comes to the signed-in member by email. */
export const getReportEmail = () => call(api.report.myReportEmail, {});

/** The signed-in user's libraries, for the switcher and Library settings (once a request). */
export const getLibraries = cache(() => call(api.workspaces.libraries, {}));

/** The agents (OAuth clients) this user approved, for the Connect page. */
export const getAgents = () => call(api.agents.list, {});

/** The team: members, seats, and (for admins) the invite link code. */
export const getTeam = () => call(api.team.overview, {});

/** What one more seat costs the open Team, from its subscription (convex/stripe.ts seatPrice); null when unknown. */
export async function getSeatPrice() {
  if (!CONVEX_URL) return null;
  try {
    return await fetchAction(api.stripe.seatPrice, {}, { token: await getToken() });
  } catch {
    return null;
  }
}

/** What Individual to Team would bill the open library (convex/stripe.ts switchPrice); null when unknown. */
export async function getSwitchPrice() {
  if (!CONVEX_URL) return null;
  try {
    return await fetchAction(api.stripe.switchPrice, {}, { token: await getToken() });
  } catch {
    return null;
  }
}

/** Where an invite leads, for /invite/[code]; data is null when revoked. */
export const getInvite = (code: string) => call(api.team.invite, { code });

/** Make the user a workspace when they have none. Idempotent; false when it failed. */
export async function ensureWorkspace(): Promise<boolean> {
  if (!CONVEX_URL) return false;
  try {
    const token = await getToken();
    await fetchMutation(api.workspaces.ensure, {}, { token });
    return true;
  } catch {
    // The dashboard still renders; queries surface their own errors.
    return false;
  }
}

/** The Library's filters, as its URL carries them. */
export type LibraryFilters = {
  q?: string;
  /** Concepts' kinds, `note,decision` (lib/filters.ts): the server's one `type` when just one. */
  kind?: string;
  /** An older link's one type (`Decision`): read as a kind. */
  type?: string;
  tag?: string;
  shelf?: string;
  after?: string;
  /** The page number `after`'s rows start at (the Library numbers its pages across reads). */
  from?: string;
  /** `oldest`: the list oldest first; none, newest first. */
  sort?: string;
  /** Who wrote it (Concepts' Who): an agent's name or a `people` entry's `author`. */
  who?: string;
  /** `recent`: the list, not the shelves. */
  view?: string;
  /** The Date filter (lib/dates.ts). */
  when?: string;
  since?: string;
  until?: string;
  tz?: string;
};

/**
 * The Library in one counted call: its shelves (`shelves`: the Shelves
 * view, which reads no concepts) or a page of concepts through its filters,
 * what each filter offers, the files, and (`review`) what needs the person.
 */
export const getLibrary = (
  // `from` only numbers the pages, `view` picks the list: not the call's.
  {
    q,
    after,
    sort,
    from: _from,
    view: _view,
    kind,
    type,
    who,
    when,
    since,
    until,
    tz,
    ...filters
  }: LibraryFilters,
  { review = false, shelves = false }: { review?: boolean; shelves?: boolean } = {},
) =>
  mutate(api.dashboard.library, {
    query: q?.trim() || undefined,
    ...filters,
    // Two types: one picked is the server's filter, both (or none) are all.
    type: conceptType(conceptKinds({ kind, type })),
    ...(who ? { author: who } : {}),
    ...dateRange(parseDate((key) => ({ when, since, until, tz })[key])),
    cursor: after ?? null,
    review,
    // Needs you with every kind (see also, shelf moves), who works each, and each shelf's count.
    ...(review ? { kinds: "all" as const } : {}),
    ...(shelves ? { shelves: true } : {}),
    // Who writes here, for the Filter's Who.
    people: true,
    order: sort === "oldest" ? "oldest" : "newest",
  });

export type Library = FunctionReturnType<typeof api.dashboard.library>;

/** What Libro answered (convex/ask.ts), as the Library's answer block shows it. */
export type Asked = Pick<
  FunctionReturnType<typeof api.dashboard.ask>,
  "question" | "answer" | "maybe" | "runners_up" | "results" | "gap" | "fallback"
>;

/**
 * Ask Libro (the Library's search, when it reads as a question): one
 * counted call and, when Libro reads, one credit; it brings the word
 * matches too, so the screen makes no second call. Null when it failed.
 */
export async function askLibro(question: string, shelf?: string): Promise<Asked | null> {
  if (!CONVEX_URL) return null;
  try {
    const r = await fetchAction(
      api.dashboard.ask,
      { question, ...(shelf ? { shelf } : {}) },
      { token: await getToken() },
    );
    return {
      question: r.question,
      answer: r.answer,
      maybe: r.maybe,
      runners_up: r.runners_up,
      results: r.results,
      gap: r.gap,
      fallback: r.fallback,
    };
  } catch {
    return null;
  }
}

/**
 * Who wrote something, one way everywhere: the person and their agent
 * ("maya@acme.test with Claude Code"), or whichever of the two is known.
 */
export function whoWrote(person: string | null, agent: string | null): string {
  if (person && agent) return `${person} with ${agent}`;
  return person ?? agent ?? "Libro";
}

/**
 * A concept's page in one counted call: the concept, its links both ways,
 * its history, `revision`'s snapshot, and the open proposals about it. A
 * null concept means it doesn't exist.
 */
export const getConceptPage = (id: string, revision?: string) =>
  mutate(api.dashboard.concept, { id, ...(revision ? { revision } : {}) });

/** One revision of a concept and what it changed from the one before (History, an entry opened). */
export const getRevision = (id: string, revision: string) =>
  mutate(api.dashboard.revision, { id, revision });

/** The library's changes, newest first, a page at a time (the Library's History tab). */
export const getLibraryHistory = (
  cursor: string | null,
  order: "newest" | "oldest" = "newest",
  range: Range = {},
) => mutate(api.dashboard.history, { cursor, order, ...range });
export type LibraryHistory = FunctionReturnType<typeof api.dashboard.history>;

/** One change request, for its page (convex/changes.ts view); null when there's no such request. */
export const getChange = (id: string) => call(api.changes.view, { id });
export type ChangeView = NonNullable<FunctionReturnType<typeof api.changes.view>>;

/** One kept source: its catalog record, who cites it, and one part of its text. */
export const readSource = (id: string, part?: number) => mutate(api.sources.read, { id, part });

/** What a source is, in a word (convex/sources.ts KINDS). */
const KIND: Record<string, string> = {
  md: "Markdown",
  txt: "Text",
  html: "Web page",
  pdf: "PDF",
  docx: "Word document",
  document: "Document",
  sheet: "Spreadsheet",
  slides: "Slides",
  transcript: "Transcript",
  other: "File",
};

/** What a source is and where it came from: "Web page · handbook.acme.test", "PDF · report.pdf". */
export function originOf(s: {
  kind: string;
  location?: string;
  file?: { name: string; mime: string };
}): string {
  const kind = s.file?.mime.startsWith("image/") ? "Picture" : (KIND[s.kind] ?? "File");
  let from = s.file?.name ?? s.location ?? "";
  try {
    if (s.location && /^https?:\/\//.test(s.location)) from = new URL(s.location).hostname;
  } catch {
    // Not a URL after all: the location as given.
  }
  return from ? `${kind} · ${from}` : kind;
}

/**
 * The remote MCP endpoint: `/mcp` on this site (a Next.js route on Vercel).
 * Derived from the request, so it is right in dev, preview, and production.
 */
export const mcpUrl = async (): Promise<string> => {
  const configured = configuredOrigin();
  if (configured) return `${configured}/mcp`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/mcp`;
};
