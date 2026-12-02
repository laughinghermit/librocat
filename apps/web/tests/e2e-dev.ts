/**
 * Internal Convex functions (convex/dev.ts and the like) for the e2e suites,
 * on the deployment the Convex CLI in LIBROCAT_E2E_CLI_CWD administers. On
 * an anonymous local one (what `pnpm run e2e` starts), they're called the
 * way `convex run` calls them: over the deployment's HTTP API with its admin
 * key, a few milliseconds a call instead of a CLI process's half second.
 * Anywhere else, through the CLI. `runDev` waits for the answer, as the
 * CLI's spawnSync did; `runDevAsync` leaves the event loop free, for a
 * function that fetches a page the test itself serves.
 */

import { execFile, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { convexToJson, type JSONValue, jsonToConvex, type Value } from "convex/values";

const cliCwd = process.env.LIBROCAT_E2E_CLI_CWD || new URL("..", import.meta.url).pathname;
const cli = {
  cwd: cliCwd,
  env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
  encoding: "utf8" as const,
};

let deployment: { url: string; adminKey: string } | null | undefined;

/** The anonymous local deployment the CLI in `cliCwd` uses, its URL and admin key; null for another kind. */
function local() {
  if (deployment === undefined) {
    deployment = null;
    try {
      const env = readFileSync(join(cliCwd, ".env.local"), "utf8");
      if (/^CONVEX_DEPLOYMENT=anonymous:/m.test(env)) {
        const config = JSON.parse(
          readFileSync(join(cliCwd, ".convex/local/default/config.json"), "utf8"),
        ) as { ports: { cloud: number }; adminKey: string };
        deployment = { url: `http://127.0.0.1:${config.ports.cloud}`, adminKey: config.adminKey };
      }
    } catch {
      // No .env.local or no local config: the CLI knows the deployment.
    }
  }
  return deployment;
}

function body(fn: string, args: Record<string, unknown>) {
  return JSON.stringify({
    path: fn,
    format: "convex_encoded_json",
    args: convexToJson(args as Record<string, Value>),
  });
}

// biome-ignore lint/suspicious/noExplicitAny: fixture JSON from the deployment
function answer(fn: string, text: string): any {
  let res: { status?: string; value?: unknown; errorMessage?: string };
  try {
    res = JSON.parse(text);
  } catch {
    throw new Error(`convex run ${fn} failed: ${text}`);
  }
  if (res.status !== "success") throw new Error(`convex run ${fn} failed: ${res.errorMessage}`);
  return jsonToConvex(res.value as JSONValue);
}

// biome-ignore lint/suspicious/noExplicitAny: fixture JSON from the CLI
const printed = (stdout: string): any => (stdout.trim() ? JSON.parse(stdout) : null);

/** An internal function on the deployment, as `convex run FN ARGS`: what it returns. */
// biome-ignore lint/suspicious/noExplicitAny: fixture JSON from the deployment
export function runDev(fn: string, args: Record<string, unknown> = {}): any {
  const at = local();
  if (!at) {
    const r = spawnSync("node_modules/.bin/convex", ["run", fn, JSON.stringify(args)], cli);
    if (r.status !== 0) throw new Error(`convex run ${fn} failed: ${r.stderr}`);
    return printed(r.stdout);
  }
  const r = spawnSync(
    "curl",
    [
      "-sS",
      "-X",
      "POST",
      `${at.url}/api/function`,
      "-H",
      "Content-Type: application/json",
      "-H",
      `Authorization: Convex ${at.adminKey}`,
      "--data-binary",
      "@-",
    ],
    { input: body(fn, args), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.status !== 0) throw new Error(`convex run ${fn} failed: ${r.stderr}`);
  return answer(fn, r.stdout);
}

/** runDev without blocking this process. */
// biome-ignore lint/suspicious/noExplicitAny: fixture JSON from the deployment
export async function runDevAsync(fn: string, args: Record<string, unknown> = {}): Promise<any> {
  const at = local();
  if (!at) {
    return await new Promise((resolve, reject) =>
      execFile("node_modules/.bin/convex", ["run", fn, JSON.stringify(args)], cli, (err, stdout) =>
        err ? reject(err) : resolve(printed(stdout)),
      ),
    );
  }
  const res = await fetch(`${at.url}/api/function`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Convex ${at.adminKey}` },
    body: body(fn, args),
  });
  return answer(fn, await res.text());
}
