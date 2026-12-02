/**
 * The MCP endpoint of librocat: https://librocat.com/mcp on librocat.com,
 * and the same route on a self-hosted librocat.
 *
 * mcp-handler (Vercel) serves the official MCP SDK v2 over stateless
 * Streamable HTTP; the tools are the shared table in
 * `@librocat/server/tools`, here over Convex, and the Agent Skills are
 * `@librocat/server/skills` (the MCP Skills extension: `skills/list`, and
 * each `skill://<name>/SKILL.md` as a resource).
 *
 * Auth is OAuth 2.1, the way the Stripe, Vercel, and Resend MCP servers work:
 * an agent without a token gets a 401 whose WWW-Authenticate header points at
 * /.well-known/oauth-protected-resource; from there it finds the
 * authorization server (Better Auth, /api/auth), registers itself, opens the
 * browser for the user to sign in and approve, and comes back with an access
 * token bound to this resource. That token is verified here and again by
 * Convex, which resolves the workspace from the user it names.
 */

import { librocatSkills, WRITE_SKILL_URI } from "@librocat/server/skills";
import { registerTools } from "@librocat/server/tools";
import { PACKAGE_VERSION } from "@librocat/server/version";
import type { AuthInfo, Implementation } from "@modelcontextprotocol/server";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { convexBackend } from "@/lib/mcp-backend";
import { configuredOrigin, verifyMcpToken } from "@/lib/oauth";
import { selfHost } from "@/lib/self-host";

// This deployment's address when it names one, else librocat.com's.
const SITE = configuredOrigin() ?? "https://librocat.com";

// What only the person does, on the dashboard: an agent gives the link (#154).
const PERSONS_OWN = [
  `removing people ${SITE}/dashboard/settings/team`,
  ...(selfHost ? [] : [`billing ${SITE}/dashboard/billing`]),
  `deleting the library ${SITE}/dashboard/settings`,
  `their account ${SITE}/dashboard/account`,
  `approving changes ${SITE}/dashboard/review`,
  `disconnecting agents ${SITE}/dashboard/settings/team`,
].join(", ");

// The workflow the tool descriptions can't carry, read once per session.
// The craft (what to write, and how) is the skills'; the last sentence is for
// hosts that don't load skills from MCP.
const INSTRUCTIONS =
  "librocat is this library's knowledge base. Before answering a question about the " +
  "project, `ask` it (or `search` for exact words); search before you write. When a " +
  "decision is made, offer to save it. If `ingest` " +
  "returns `possible_duplicates` about the same subject, update that concept or propose a " +
  "merge. Put a kept source's `cite` in the `sources` of each concept written from it. " +
  "After a commit, call `files_changed` with the changed paths. When `status` shows " +
  "`libro.for_agents` above 0 and your task allows, work `review_shelf` with " +
  '`route: "agent"` and `take: true` without being asked; what you write or propose waits ' +
  "for the person. `decide` only on the person's yes (`verify` on a `stale` item you " +
  "checked is yours). A write that returns `proposed: true` waits " +
  "for approval: tell the person and give them its `url`; group related writes with " +
  "`request`, and send one back to you again with `request_id`. " +
  "If `status` gives your `library.role` as " +
  "`reader`, only read: tell the person their admins can make them an Editor. " +
  "`manage_library` changes the library itself, only when the person asks: show them its " +
  "`preview` and confirm only on their yes. These are " +
  `the person's own, on the dashboard, so give them the link: ${PERSONS_OWN}. If your host ` +
  `hasn't loaded librocat's skills, read the resource ${WRITE_SKILL_URI} before your first ` +
  'write. In short: one concept per idea (a title that needs "and" is two), and a complete ' +
  "record on each: the claim as its title, a one-sentence description, 2 to 4 tags from " +
  "`thesaurus`, and its `sources`.";

// The server's name card in hosts that show one (ChatGPT, Claude). mcp-handler
// types only the name and version, but hands the whole card to the SDK.
const SERVER_INFO: Implementation = {
  name: "librocat",
  title: "librocat",
  version: PACKAGE_VERSION,
  websiteUrl: SITE,
  icons: [{ src: `${SITE}/icon.svg`, mimeType: "image/svg+xml", sizes: ["any"] }],
};

const handler = createMcpHandler(
  async (server) => {
    // Before the server connects: mcp-handler awaits this callback first.
    (await librocatSkills()).attach(server);
    registerTools(server, (ctx) => {
      const token = ctx.http?.authInfo?.token;
      if (!token) throw new Error("not signed in");
      // `?library=<slug>` on the MCP URL picks one of the user's libraries;
      // without it, their default one.
      const library = ctx.http?.authInfo?.extra?.library;
      return convexBackend(token, typeof library === "string" ? library : undefined);
    });
  },
  {
    serverInfo: SERVER_INFO,
    capabilities: { tools: {} },
    instructions: INSTRUCTIONS,
  },
);

const verifyToken = async (req: Request, token?: string): Promise<AuthInfo | undefined> => {
  const payload = token ? await verifyMcpToken(req, token) : null;
  if (!token || !payload) return undefined;
  const library = new URL(req.url).searchParams.get("library")?.trim();
  return {
    token,
    clientId: typeof payload.azp === "string" ? payload.azp : "unknown",
    scopes: typeof payload.scope === "string" ? payload.scope.split(" ") : [],
    expiresAt: payload.exp,
    extra: { userId: payload.sub, ...(library ? { library } : {}) },
  };
};

const authed = withMcpAuth(handler, verifyToken, {
  required: true,
  resourceMetadataPath: "/.well-known/oauth-protected-resource/mcp",
});

export { authed as GET, authed as POST, authed as DELETE };
