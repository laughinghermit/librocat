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
// The pages for each are in the knowledge-review skill.
const PERSONS_OWN = [
  "approving changes",
  "removing people",
  "disconnecting agents",
  ...(selfHost ? [] : ["billing"]),
  "deleting the library or their account",
].join(", ");

// A few lines, read once per session: what librocat is, the safety facts, and
// which skill covers what. The workflow and the craft are the skills'; the
// last clause is for hosts that don't load skills from MCP.
const INSTRUCTIONS =
  "librocat is this library's shared knowledge base: before answering a question about the " +
  "project, `ask` it (or `search` for exact words), and search before you write. A write " +
  "that returns `proposed: true` waits for a person: tell them and give them its `url`; " +
  "`decide` only on the person's explicit yes, and never to approve a change request. " +
  `What only the person does (${PERSONS_OWN}) is on the dashboard: give them ` +
  `${SITE}/dashboard. The skills cover the rest: librocat-write (writing), ingest-document ` +
  "(files, pages, repositories), knowledge-review (the review shelf, the library's " +
  "settings), drive-dashboard (the dashboard in a browser); if your host hasn't loaded " +
  `them, read ${WRITE_SKILL_URI} before your first write.`;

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

// The 401's WWW-Authenticate names the metadata on the configured origin when
// there is one, the same origin that metadata names as the resource (lib/oauth.ts
// originOf), so a proxy without forwarding headers can't split them.
// mcp-handler's `resourceUrl` is that origin; unset, it reads the request's.
const origin = configuredOrigin();
const authed = withMcpAuth(handler, verifyToken, {
  required: true,
  resourceMetadataPath: "/.well-known/oauth-protected-resource/mcp",
  ...(origin ? { resourceUrl: origin } : {}),
});

export { authed as GET, authed as POST, authed as DELETE };
