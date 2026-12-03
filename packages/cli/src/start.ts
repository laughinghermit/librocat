/**
 * ./librocat: librocat on this machine, with no Docker. Builds the site
 * when the code changed, runs the open-source Convex backend and the site
 * on loopback, deploys the functions when the code or settings changed, and
 * stops it all on Ctrl+C. Data and secrets live in ~/.librocat
 * (LIBROCAT_HOME).
 */

import { execFileSync } from "node:child_process";
import { lookup } from "node:dns/promises";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import {
  BACKEND_VERSION,
  backendAsset,
  backendUrl,
  CONVEX_PORT,
  CONVEX_SITE_PORT,
  type Config,
  chooseSiteUrl,
  deployMarker,
  homeDir,
  isLocalAddress,
  isLoopback,
  mcpLine,
  newConfig,
  PORTS,
  portBusy,
  SETTINGS,
  SITE_PORT,
  settingsOf,
} from "./local.ts";
import { fail, isStopping, must, openBrowser, start, stopOnSignals } from "./run.ts";

export const root = path.resolve(import.meta.dirname, "../../..");
const web = path.join(root, "apps/web");
const home = homeDir();
const configFile = path.join(home, "config.json");
const stateFile = path.join(home, "state.json");
const logs = path.join(home, "logs");
const convexUrl = `http://127.0.0.1:${CONVEX_PORT}`;
const convexSite = `http://127.0.0.1:${CONVEX_SITE_PORT}`;
/** Written into the build once it's done: the version it was built from. */
const builtStamp = path.join(web, ".next", "LIBROCAT_LOCAL_BUILD");

// Data changes a new version needs (apps/web/convex/migrations.ts); each does only what's left.
const MIGRATIONS = [
  "backfillStems",
  "backfillTextBytes",
  "indexCatalog",
  "pruneUnattached",
  "indexPaths",
  "dropSearchText",
  "indexSourceTitles",
  "backfillShelves",
  "countSourceKinds",
  "backfillFolders",
  "backfillRecordedAt",
  "backfillTitleKeys",
];

const readJson = <T>(file: string): T | undefined => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return undefined;
  }
};

/** Kept readable by this user only: it holds the keys to the data. */
export function saveConfig(config: Config) {
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  fs.chmodSync(configFile, 0o600);
}

/** This checkout's version: its commit, or the package version outside git. */
function codeVersion(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, stdio: "pipe" })
      .toString()
      .trim();
  } catch {
    return readJson<{ version: string }>(path.join(web, "package.json"))?.version ?? "unknown";
  }
}

/** Whether nothing listens on a port of this machine's loopback. */
const portFree = (port: number) =>
  new Promise<boolean>((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });

async function resolvesLocal(name: string): Promise<boolean> {
  try {
    return isLoopback((await lookup(name, { all: true })).map((a) => a.address));
  } catch {
    return false;
  }
}

/** The saved config, made on the first run; the address chosen once and kept. */
export async function loadConfig(): Promise<Config> {
  const saved = readJson<Config>(configFile);
  const override = process.env.LIBROCAT_SITE_URL;
  const siteUrl =
    override || !saved
      ? chooseSiteUrl(override, !override && (await resolvesLocal("librocat.localhost")))
      : saved.siteUrl;
  const config = saved ?? newConfig(siteUrl);
  config.siteUrl = siteUrl;
  // A setting given in the environment is kept for the next runs.
  for (const name of SETTINGS) {
    const value = process.env[name];
    if (value) config.env = { ...config.env, [name]: value };
  }
  saveConfig(config);
  return config;
}

async function buildIfNeeded(version: string) {
  if (readJson<string>(builtStamp) === version) return;
  console.log("Installing and building librocat (a few minutes, once per version)...");
  await must("Installing", "pnpm", ["install", "--frozen-lockfile"], { cwd: root });
  await must("The build", "pnpm", ["--filter", "web", "run", "build"], {
    cwd: root,
    env: {
      ...process.env,
      LIBROCAT_SELF_HOST: "1",
      NEXT_PUBLIC_CONVEX_URL: convexUrl,
      NEXT_PUBLIC_CONVEX_SITE_URL: convexSite,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  fs.writeFileSync(builtStamp, JSON.stringify(version));
}

/** The pinned backend binary, downloaded once into ~/.librocat/bin. */
async function backendBinary(): Promise<string> {
  const name = process.platform === "win32" ? "convex-local-backend.exe" : "convex-local-backend";
  const binary = path.join(home, "bin", BACKEND_VERSION, name);
  if (fs.existsSync(binary)) return binary;
  const asset = backendAsset(process.platform, process.arch);
  if (!asset) fail(`The Convex backend has no build for ${process.platform} ${process.arch}.`);
  console.log(`Downloading the Convex backend (${BACKEND_VERSION}, about 65 MB, once)...`);
  const res = await fetch(backendUrl(asset));
  if (!res.ok) fail(`Downloading ${backendUrl(asset)} answered HTTP ${res.status}.`);
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await res.arrayBuffer());
  const entry = zip.file(name);
  if (!entry) fail(`${asset} has no ${name} in it.`);
  fs.mkdirSync(path.dirname(binary), { recursive: true });
  const partial = `${binary}.download`;
  fs.writeFileSync(partial, await entry.async("nodebuffer"), { mode: 0o755 });
  fs.renameSync(partial, binary);
  return binary;
}

async function waitFor(url: string, what: string, log: string) {
  for (let i = 0; i < 240; i++) {
    if (isStopping()) return;
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  fail(`${what} did not start within two minutes: see ${log}`);
}

/** Start a long-running part; if it stops on its own, everything stops. */
function keep(what: string, cmd: string, args: string[], log: string, env: NodeJS.ProcessEnv) {
  fs.mkdirSync(logs, { recursive: true });
  const out = fs.openSync(log, "a");
  // From apps/web: Next reads its build there.
  const child = start(cmd, args, { stdio: ["ignore", out, out], env, cwd: web });
  child.on("exit", (code, signal) => {
    if (!isStopping()) {
      fail(`${what} stopped (${signal ?? `exit code ${code}`}): see ${log}`);
    }
  });
  return child;
}

/** Push the functions and their settings, as librocat.com's deploy does. */
const convexCli = path.join(web, "node_modules/convex/bin/main.js");

/** The Convex CLI's environment, pointed at this backend. */
const cliEnv = (config: Config) => ({
  ...process.env,
  CONVEX_SELF_HOSTED_URL: convexUrl,
  CONVEX_SELF_HOSTED_ADMIN_KEY: config.adminKey,
  CONVEX_DEPLOYMENT: "",
});

async function deploy(config: Config, settings: Record<string, string>) {
  console.log("Deploying librocat's functions...");
  const env = cliEnv(config);
  const convex = (what: string, args: string[], input?: string) =>
    must(what, process.execPath, [convexCli, ...args], { cwd: web, env, quiet: true, input });
  // With no email service, codes go to the log; on this machine's own
  // address, sign-up needs none (LIBROCAT_LOCAL). A public one keeps them.
  const email: Record<string, string> = settings.AUTH_RESEND_KEY
    ? { AUTH_RESEND_KEY: settings.AUTH_RESEND_KEY }
    : {
        AUTH_DEV_LOG_CODES: "1",
        ...(isLocalAddress(config.siteUrl) ? { LIBROCAT_LOCAL: "1" } : {}),
      };
  const values: Record<string, string> = {
    SITE_URL: config.siteUrl,
    BETTER_AUTH_SECRET: config.betterAuthSecret,
    LIBROCAT_SELF_HOST: "1",
    ...email,
    ...(settings.AI_GATEWAY_API_KEY ? { AI_GATEWAY_API_KEY: settings.AI_GATEWAY_API_KEY } : {}),
  };
  // Through stdin, so no secret shows in the process list.
  const dotenv = Object.entries(values)
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  await convex("Setting the functions' settings", ["env", "set", "--force"], `${dotenv}\n`);
  const names = (await convex("Listing the settings", ["env", "list", "--names-only"])).split(
    /\s+/,
  );
  for (const name of [
    "AUTH_RESEND_KEY",
    "AUTH_DEV_LOG_CODES",
    "LIBROCAT_LOCAL",
    "AI_GATEWAY_API_KEY",
  ]) {
    if (!(name in values) && names.includes(name)) {
      await convex(`Removing ${name}`, ["env", "remove", name]);
    }
  }
  await convex("Deploying the functions", ["deploy", "--yes", "--typecheck", "disable"]);
  for (const m of MIGRATIONS) await convex(`The ${m} migration`, ["run", `migrations:${m}`]);
}

export async function startLocal() {
  stopOnSignals();
  for (const port of PORTS) if (!(await portFree(port))) fail(portBusy(port));
  const config = await loadConfig();
  const version = codeVersion();
  await buildIfNeeded(version);

  const binary = await backendBinary();
  if (!config.adminKey) {
    config.adminKey = execFileSync(binary, [
      "keygen",
      "admin-key",
      "--instance-name",
      "librocat",
      "--instance-secret",
      config.instanceSecret,
    ])
      .toString()
      .trim();
    saveConfig(config);
  }

  const data = path.join(home, "data");
  fs.mkdirSync(data, { recursive: true });
  console.log("Starting librocat...");
  const convexLog = path.join(logs, "convex.log");
  keep(
    "The Convex backend",
    binary,
    [
      "--interface",
      "127.0.0.1",
      "--port",
      String(CONVEX_PORT),
      "--site-proxy-port",
      String(CONVEX_SITE_PORT),
      "--convex-origin",
      convexUrl,
      "--convex-site",
      convexSite,
      "--instance-name",
      "librocat",
      "--instance-secret",
      config.instanceSecret,
      "--local-storage",
      path.join(data, "storage"),
      "--disable-beacon",
      path.join(data, "convex.sqlite3"),
    ],
    convexLog,
    process.env,
  );
  await waitFor(`${convexUrl}/version`, "The Convex backend", convexLog);

  const settings = settingsOf(config, process.env);
  const marker = deployMarker(version, config.siteUrl, settings);
  const state = readJson<{ deployed?: string }>(stateFile) ?? {};
  if (state.deployed !== marker) {
    await deploy(config, settings);
    fs.writeFileSync(stateFile, `${JSON.stringify({ ...state, deployed: marker }, null, 2)}\n`);
  }
  // The functions' own log (errors, and a password reset's code with no email service).
  const functionLog = fs.openSync(path.join(logs, "functions.log"), "a");
  start(process.execPath, [convexCli, "logs"], {
    cwd: web,
    env: cliEnv(config),
    stdio: ["ignore", functionLog, functionLog],
  });

  const siteLog = path.join(logs, "site.log");
  keep(
    "The site",
    process.execPath,
    [
      path.join(web, "node_modules/next/dist/bin/next"),
      "start",
      "--port",
      String(SITE_PORT),
      "--hostname",
      "127.0.0.1",
    ],
    siteLog,
    {
      ...process.env,
      NODE_ENV: "production",
      LIBROCAT_SELF_HOST: "1",
      LIBROCAT_SITE_URL: config.siteUrl,
      NEXT_PUBLIC_CONVEX_URL: convexUrl,
      NEXT_PUBLIC_CONVEX_SITE_URL: convexSite,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  );
  await waitFor(`http://127.0.0.1:${SITE_PORT}/`, "The site", siteLog);

  console.log(`\nlibrocat is running at ${config.siteUrl}`);
  if (config.siteUrl.startsWith("http://localhost:")) {
    console.log("(librocat.localhost doesn't resolve on this machine, so it's localhost.)");
  }
  if (!settingsOf(config, process.env).AUTH_RESEND_KEY && !isLocalAddress(config.siteUrl)) {
    console.log(`Sign-up codes go to ${path.join(logs, "functions.log")} (no AUTH_RESEND_KEY).`);
  }
  console.log(`\nConnect an agent:\n  ${mcpLine(config.siteUrl)}\n`);
  console.log(`Data: ${home}. Logs: ${logs}. Ctrl+C stops librocat.`);
  openBrowser(config.siteUrl);
  // Runs until Ctrl+C (stopOnSignals) or a part stops on its own (keep).
  await new Promise(() => {});
}
