// Server-side data access for the dashboard, backed by Convex. The dashboard
// is the control plane (browse, export/delete, billing, connected agents);
// concept writes go through the MCP, per docs/architecture.md.

import { fetchAction, fetchMutation, fetchQuery } from "convex/nextjs";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { api } from "../../convex/_generated/api";
import { getToken } from "./auth-server";
import { placeOf, tzOf, wayAbove } from "./explorer";
import { configuredOrigin } from "./oauth";
import { failure } from "./skew";
import { decodeOpen, OPEN_COOKIE } from "./tree-open";

export { conceptHref } from "./hrefs";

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

/** The agents (OAuth clients) this user approved, for Settings › Team. */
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

/**
 * The explorer's four roots with their counts, and what the screen around
 * them needs (convex/explorer.ts tree): one counted call, shared by the
 * explorer's layout and the page under it in one request.
 */
export const getTree = cache(async () => mutate(api.explorer.tree, await paintArgs()));

/** The address a dashboard request was for (proxy.ts sets it): pathname and query. */
export const PATH_HEADER = "x-librocat-path";

/**
 * What the tree's first paint opens (lib/tree-open.ts paintPlan): each
 * library's remembered opens (their cookies), the way down to the address,
 * and the viewer's zone where the address says it (History's `?tz=`).
 */
async function paintArgs() {
  const [jar, head] = await Promise.all([cookies(), headers()]);
  const open: Record<string, string[]> = {};
  for (const c of jar.getAll().slice(0, 50)) {
    if (!c.name.startsWith(`${OPEN_COOKIE}.`)) continue;
    const library = c.name.slice(OPEN_COOKIE.length + 1);
    // A Convex id: letters and digits.
    if (/^[a-z0-9]{1,64}$/i.test(library)) open[library] = decodeOpen(c.value);
    if (Object.keys(open).length >= 20) break;
  }
  const at = URL.parse(head.get(PATH_HEADER) ?? "", "http://x");
  const place = at ? placeOf(at.pathname, at.searchParams) : null;
  // History's address carries the viewer's zone (`?tz=`, left out at 0), as its pages read it:
  // any History address, so a span or a change paints its way open and its row marked.
  const zoned = place?.root === "history";
  return {
    ...(Object.keys(open).length > 0 ? { open } : {}),
    ...(place ? { way: wayAbove(place) } : {}),
    ...(zoned ? { tz: tzOf(at?.searchParams.get("tz") ?? undefined) } : {}),
  };
}
export type Tree = FunctionReturnType<typeof api.explorer.tree>;

/** One folder: its folders, a page of its concepts, what it's connected to. One counted call. */
export const getFolder = (
  path: string,
  order: "newest" | "oldest" | "name",
  cursor?: string,
  /** What waits for the person first (convex/explorer.ts folder `waiting`). */
  waiting = false,
) =>
  mutate(api.explorer.folder, {
    path,
    order,
    cursor: cursor ?? null,
    limit: 100,
    ...(waiting ? { waiting: true } : {}),
  });
export type Folder = FunctionReturnType<typeof api.explorer.folder>;

/** The folders inside one, for opening a branch of the tree. One counted call. */
export const getChildren = (path: string, files = false) =>
  mutate(api.explorer.children, { path, ...(files ? { files: true } : {}) });

/** The kept files, one kind or all, newest first. One counted call. */
export const getFiles = (kind?: string, cursor?: string, limit = 100) =>
  mutate(api.explorer.files, { ...(kind ? { kind } : {}), cursor: cursor ?? null, limit });
export type Files = FunctionReturnType<typeof api.explorer.files>;

/** Needs you: its groups, what waits for an agent, and the items (one group's, when named). One counted call. */
export const getNeeds = (group?: "approve_change" | "check_merge" | "confirm" | "retire") =>
  mutate(api.explorer.needs, group ? { group } : {});
export type Needs = FunctionReturnType<typeof api.explorer.needs>;
export type Need = Needs["items"][number];

/** History: a page of the library's changes with its days, or one day's. One counted call. */
export const getHistory = (opts: { from?: string; to?: string; cursor?: string; offset: number }) =>
  mutate(api.explorer.history, {
    ...(opts.from && opts.to ? { from: opts.from, to: opts.to } : {}),
    ...(opts.cursor ? { cursor: opts.cursor } : {}),
    offset: opts.offset,
  });
export type HistoryRows = FunctionReturnType<typeof api.explorer.history>;

/** Which of History's years, a year's months, or a month's days hold changes (the tree's branches): one counted call. */
export const getHistoryPeriods = (
  unit: "year" | "month" | "day",
  of: string | undefined,
  offset: number,
) => mutate(api.explorer.historyPeriods, { unit, ...(of ? { of } : {}), offset });
export type HistoryPeriods = FunctionReturnType<typeof api.explorer.historyPeriods>;

/** A word search over the library's concepts (convex/dashboard.ts library): one counted call, no credit. */
export const searchLibrary = (query: string) =>
  mutate(api.dashboard.library, { query: query.trim(), cursor: null });

export type Library = FunctionReturnType<typeof api.dashboard.library>;

/** What Libro answered (convex/ask.ts, convex/librarian.ts), as the search's answer block shows it. */
export type Asked = FunctionReturnType<typeof api.dashboard.ask>;

/**
 * Ask Libro (a search's "Ask Libro"): one counted call and, when Libro
 * reads, one credit; it brings the word matches too, so the screen makes
 * no second call. `offset`: the person's minutes east of UTC, for "today"
 * and "last week". Null when it failed.
 */
export async function askLibro(question: string, offset = 0): Promise<Asked | null> {
  if (!CONVEX_URL) return null;
  try {
    return await fetchAction(api.dashboard.ask, { question, offset }, { token: await getToken() });
  } catch {
    return null;
  }
}

/** The person's libraries as the switcher lists them (library-switcher.tsx). */
export const libraryItems = (
  libraries: FunctionReturnType<typeof api.workspaces.libraries> | null,
) =>
  (libraries ?? []).map((l) => ({
    id: l.id,
    name: l.name,
    plan: l.plan,
    current: l.current,
    role: l.owner ? "owner" : l.role,
  }));

/** The place an agent asked this person's dashboard to show, if one waits (convex/show.ts). A query: not counted. */
export const getShown = () => call(api.show.pendingNow, {});

/** The dashboard went where an agent's pointer said: clear it (`at` is the pointer's own). */
export async function consumeShown(at: number): Promise<void> {
  if (!CONVEX_URL) return;
  try {
    await fetchMutation(api.show.consumeShown, { at }, { token: await getToken() });
  } catch {
    // It expires by itself.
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

/** One change request in full (convex/changes.ts request): who asked, how it stands, each change's fields and diff, and what the viewer may do. */
export const getRequest = (id: string) => call(api.changes.request, { id });
export type ChangeRequest = NonNullable<FunctionReturnType<typeof api.changes.request>>;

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
