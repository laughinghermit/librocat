/**
 * The pure parts of ./librocat: where things live, the address, the secrets,
 * and when to build or deploy again. No processes, no network (tests/).
 */

import { createHash, randomBytes } from "node:crypto";
import * as os from "node:os";
import * as path from "node:path";

/** The site's port; Convex takes the next two. Fixed, so the address never moves. */
export const SITE_PORT = 3737;
export const CONVEX_PORT = SITE_PORT + 1;
export const CONVEX_SITE_PORT = SITE_PORT + 2;
export const PORTS = [SITE_PORT, CONVEX_PORT, CONVEX_SITE_PORT];

/** The open-source Convex backend, pinned (github.com/get-convex/convex-backend releases). */
export const BACKEND_VERSION = "precompiled-2026-11-30-e48d3c8";

/** The settings passed on to the Convex functions when set (SELF_HOSTING.md, Settings). */
export const SETTINGS = ["AUTH_RESEND_KEY", "AI_GATEWAY_API_KEY"] as const;

export type Config = {
  /** The address people and agents use: the OAuth issuer and token audience. */
  siteUrl: string;
  instanceSecret: string;
  adminKey?: string;
  betterAuthSecret: string;
  /** Settings kept across runs (SETTINGS); the environment wins. */
  env?: Record<string, string>;
};

/** ~/.librocat, or LIBROCAT_HOME. */
export const homeDir = (env: NodeJS.ProcessEnv = process.env) =>
  env.LIBROCAT_HOME || path.join(os.homedir(), ".librocat");

/** Whether every address a name resolved to is this machine. */
export const isLoopback = (addresses: string[]) =>
  addresses.length > 0 && addresses.every((a) => a === "::1" || a.startsWith("127."));

/**
 * Whether an address is this machine's alone (localhost, *.localhost,
 * 127.0.0.1, [::1]): only there does sign-up skip the emailed code.
 */
export function isLocalAddress(siteUrl: string): boolean {
  const host = new URL(siteUrl).hostname;
  return (
    host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "[::1]"
  );
}

/**
 * The address: LIBROCAT_SITE_URL when set (a server behind its own proxy),
 * else librocat.localhost where this machine resolves it to itself, else
 * localhost.
 */
export function chooseSiteUrl(override: string | undefined, resolvesLocal: boolean): string {
  if (override) return new URL(override).origin;
  return `http://${resolvesLocal ? "librocat.localhost" : "localhost"}:${SITE_PORT}`;
}

/** A first run's secrets; the admin key comes from the backend binary once it's here. */
export function newConfig(siteUrl: string, random = randomBytes): Config {
  return {
    siteUrl,
    instanceSecret: random(32).toString("hex"),
    betterAuthSecret: random(32).toString("base64"),
  };
}

/** The settings in effect: each one from the environment, else from config.json. */
export function settingsOf(config: Config, env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of SETTINGS) {
    const value = env[name] || config.env?.[name];
    if (value) out[name] = value;
  }
  return out;
}

/**
 * What the deployed functions were pushed with: the code's version, the
 * address, and the settings. A new marker means a new deploy.
 */
export function deployMarker(
  version: string,
  siteUrl: string,
  settings: Record<string, string>,
): string {
  const hash = createHash("sha256");
  const local = isLocalAddress(siteUrl);
  hash.update(JSON.stringify([version, siteUrl, local, Object.entries(settings).sort()]));
  return hash.digest("hex");
}

/** The message for a port something else holds. */
export const portBusy = (port: number) =>
  `Port ${port} is in use (librocat uses ${PORTS.join(", ")}). Stop what is using it, ` +
  "or a librocat already running, then run ./librocat again.";

/** The backend's zip for this machine, or null where Convex builds none. */
export function backendAsset(platform: string, arch: string): string | null {
  const target =
    platform === "darwin"
      ? arch === "arm64"
        ? "aarch64-apple-darwin"
        : "x86_64-apple-darwin"
      : platform === "linux"
        ? arch === "arm64"
          ? "aarch64-unknown-linux-gnu"
          : "x86_64-unknown-linux-gnu"
        : platform === "win32" && arch === "x64"
          ? "x86_64-pc-windows-msvc"
          : null;
  return target && `convex-local-backend-${target}.zip`;
}

export const backendUrl = (asset: string) =>
  `https://github.com/get-convex/convex-backend/releases/download/${BACKEND_VERSION}/${asset}`;

/** The one line that connects an agent. */
export const mcpLine = (siteUrl: string) => `npx add-mcp ${siteUrl}/mcp --name librocat -g`;
