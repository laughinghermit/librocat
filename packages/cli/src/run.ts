/**
 * The processes ./librocat runs, and stopping them all on Ctrl+C.
 */

import { type ChildProcess, type SpawnOptions, spawn } from "node:child_process";

const children = new Set<ChildProcess>();
let stopping = false;

/** Start a process that's stopped with the rest. */
export function start(cmd: string, args: string[], options: SpawnOptions = {}): ChildProcess {
  const child = spawn(cmd, args, {
    shell: process.platform === "win32" && cmd === "pnpm",
    ...options,
  });
  children.add(child);
  child.on("exit", () => children.delete(child));
  return child;
}

/** Run a process to its end; its output, when not shown, comes back. */
export function run(
  cmd: string,
  args: string[],
  options: SpawnOptions & { input?: string; quiet?: boolean } = {},
): Promise<{ code: number; output: string }> {
  const { input, quiet, ...rest } = options;
  const child = start(cmd, args, {
    stdio: [
      input === undefined ? "ignore" : "pipe",
      quiet ? "pipe" : "inherit",
      quiet ? "pipe" : "inherit",
    ],
    ...rest,
  });
  let output = "";
  child.stdout?.on("data", (d) => {
    output += d;
  });
  child.stderr?.on("data", (d) => {
    output += d;
  });
  if (input !== undefined) child.stdin?.end(input);
  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? 1, output }));
  });
}

/** Run, and stop ./librocat with `what` and the output when it fails. */
export async function must(
  what: string,
  cmd: string,
  args: string[],
  options: Parameters<typeof run>[2] = {},
) {
  const { code, output } = await run(cmd, args, options);
  if (code !== 0) fail(`${what} failed.${output ? `\n${output.trim()}` : ""}`);
  return output;
}

/** Stop everything, then exit. */
export async function stopAll(code: number): Promise<never> {
  if (!stopping) {
    stopping = true;
    const left = [...children].filter((c) => c.exitCode === null && c.signalCode === null);
    await Promise.all(
      left.map(
        (c) =>
          new Promise<void>((resolve) => {
            const kill = setTimeout(() => c.kill("SIGKILL"), 10_000);
            c.once("exit", () => {
              clearTimeout(kill);
              resolve();
            });
            c.kill("SIGINT");
          }),
      ),
    );
  }
  process.exit(code);
}

export const isStopping = () => stopping;

/** Print why, stop everything, and exit 1. */
export function fail(message: string): never {
  console.error(`\n${message}`);
  void stopAll(1);
  // stopAll exits; until then nothing else runs on this path.
  throw new Stop();
}

class Stop extends Error {}

/** Ctrl+C (or a stop signal) stops everything cleanly. */
export function stopOnSignals() {
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(signal, () => {
      if (!stopping) console.log("\nStopping librocat...");
      void stopAll(0);
    });
  }
  process.on("uncaughtException", (err) => {
    if (err instanceof Stop) return;
    console.error(err);
    void stopAll(1);
  });
  process.on("unhandledRejection", (err) => {
    if (err instanceof Stop) return;
    console.error(err);
    void stopAll(1);
  });
}

/** Open a page in the browser, if there is one (BROWSER=none skips it). */
export function openBrowser(url: string) {
  if (process.env.BROWSER === "none") return;
  const [cmd, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", '""', url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // No browser here: the address is printed.
  }
}
