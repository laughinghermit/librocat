/**
 * Helpers for the browser suite: people on each plan, signed in over HTTP so
 * no password is typed on screen (a typed secret would hide the screen from
 * the model and from screenshots), and the codes the local stack "emails" to
 * its log.
 */

import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Browser } from "@e2e-dev/web";
import { ConvexHttpClient } from "convex/browser";
import type { Screen } from "e2e";
import { api } from "../convex/_generated/api";
import { runDev as runDevOnce } from "../tests/e2e-dev.ts";

export const site = process.env.LIBROCAT_E2E_SITE_URL ?? "http://localhost:3100";

export type Plan = "free" | "individual" | "team";

/** An internal Convex function on the local deployment (tests/e2e-dev.ts). */
export function runDev<T>(fn: string, args: Record<string, unknown>): T {
  return runDevOnce(fn, args) as T;
}

export interface Person {
  email: string;
  password: string;
  userId: string;
  workspaceId: string;
}

/** A new person whose library is on `plan`. */
export function person(label: string, plan: Plan = "free"): Person {
  const email = `browser-${label}-${Date.now()}@example.com`;
  const password = `fixture-${randomBytes(9).toString("base64url")}`;
  const { userId, workspaceId } = runDev<{ userId: string; workspaceId: string }>(
    "dev:createBrowserUser",
    { email, password, plan },
  );
  return { email, password, userId, workspaceId };
}

/** The session cookies a sign-in sets, for `browser.setCookies`. */
export async function sessionCookies(who: Person) {
  const res = await fetch(`${site}/api/auth/sign-in/email`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/json", origin: site },
    body: JSON.stringify({ email: who.email, password: who.password }),
  });
  if (!res.ok) throw new Error(`sign-in answered ${res.status}`);
  return res.headers.getSetCookie().map((c) => {
    const [pair = ""] = c.split(";");
    const i = pair.indexOf("=");
    return { name: pair.slice(0, i).trim(), value: pair.slice(i + 1), url: site };
  });
}

/** The last code the stack "emailed" to `email` (AUTH_DEV_LOG_CODES writes it to the Convex log). */
export function emailedCode(email: string): string | null {
  const path = process.env.LIBROCAT_E2E_CONVEX_LOG;
  if (!path) throw new Error("LIBROCAT_E2E_CONVEX_LOG is not set: run the suite with pnpm run e2e");
  const log = readFileSync(path, "utf8");
  const at = log.lastIndexOf(`[dev] email to ${email}:`);
  if (at < 0) return null;
  // The subject starts with the code (convex/email.ts codeEmail); the log
  // may quote the entry and escape its line breaks, so read it from there.
  return /: (\d+) is your librocat/.exec(log.slice(at, at + 400))?.[1] ?? null;
}

/** A new person on `plan`, signed in in this browser. */
export async function signIn(
  browser: Browser,
  label: string,
  plan: Plan = "free",
): Promise<Person> {
  const who = person(label, plan);
  await browser.setCookies(await sessionCookies(who));
  return who;
}

/**
 * For `browser.evaluate`: the explorer's list on screen, once it has measured
 * its window. `rows` on the page, `over` px the page scrolls (0: it fits),
 * `foot` px from the page numbers to the window's last line.
 */
/**
 * Opens one of the tree's roots in place, by its chevron, unless it is open
 * already (the tree opens along the path to what the pane shows).
 */
export async function openRoot(browser: Browser, root: "needs" | "concepts" | "files") {
  const link = `[role="tree"] a[href="/dashboard/${root}"]`;
  const open = await browser.evaluate(
    (q: string) =>
      document.querySelector(q)?.closest('[role="treeitem"]')?.getAttribute("aria-expanded") ===
      "true",
    link,
  );
  if (!open) await browser.locator(`${link} [data-slot="tree-indicator"]`).tap();
}

/**
 * Taps the breadcrumb's step `name`: its link when it shows, else the item
 * in "More of the path", the menu a long path folds its middle into.
 */
export async function crumb(screen: Screen, name: string | RegExp) {
  const bar = screen.getByRole("navigation", "Breadcrumb");
  const link = bar.getByRole("link", name);
  if (await link.isVisible()) return link.tap();
  await bar.getByRole("button", "More of the path").tap();
  await screen.getByRole("menuitem", name).tap();
}

export const fitted = (paged = true) =>
  new Promise<{ rows: number; over: number; foot: number; off: number }>((done, fail) => {
    const seen = <T extends Element>(q: string) =>
      Array.from(document.querySelectorAll<T & HTMLElement>(q)).filter((e) => e.offsetParent);
    const started = Date.now();
    const look = () => {
      const list = seen("[data-fit][data-measured]")[0];
      const pager = seen('[data-fit][data-measured] [data-slot="pagination"]')[0];
      if (!list || (paged && !pager)) {
        if (Date.now() - started > 10_000) fail(new Error("no fitted list with pages"));
        else setTimeout(look, 50);
        return;
      }
      // Wait out the resize's settling (paged.tsx measures again 100ms after).
      setTimeout(() => {
        const pane = list.closest("main");
        const box = list.getBoundingClientRect();
        const at = pager?.getBoundingClientRect();
        done({
          rows: seen("[data-fit-row]").length,
          // Neither the window nor the pane scrolls.
          over: Math.max(
            document.documentElement.scrollHeight - window.innerHeight,
            pane ? pane.scrollHeight - pane.clientHeight : 0,
          ),
          foot: at ? Math.round(window.innerHeight - at.bottom) : 0,
          // How far the page numbers sit from the list's centre (0: centred).
          off: at ? Math.round(Math.abs(at.left + at.width / 2 - (box.left + box.width / 2))) : 0,
        });
      }, 250);
    };
    look();
  });

export interface Concept {
  type: string;
  id: string;
  title: string;
  description?: string;
  tags?: string[];
  body?: string;
  status?: string;
}

/** Concepts in `who`'s library, written the way an agent writes them (the MCP's ingest). */
export async function seedConcepts(who: Person, concepts: Concept[]) {
  const { token } = runDev<{ token: string }>("dev:issueTestAccessToken", { email: who.email });
  const client = new ConvexHttpClient(
    process.env.LIBROCAT_E2E_CONVEX_URL ?? "http://127.0.0.1:3210",
  );
  client.setAuth(token);
  for (const c of concepts) await client.mutation(api.mcp.ingest, c);
}

/** Text sources in `who`'s library, added in turn the way an agent adds them (the MCP's add_source). */
export async function seedSources(who: Person, titles: string[]) {
  const { token } = runDev<{ token: string }>("dev:issueTestAccessToken", { email: who.email });
  const client = new ConvexHttpClient(
    process.env.LIBROCAT_E2E_CONVEX_URL ?? "http://127.0.0.1:3210",
  );
  client.setAuth(token);
  for (const title of titles) await client.mutation(api.mcp.addSource, { title, text: title });
}

/** A search by `who`'s agent that finds nothing: Needs you lists it as Couldn't find. */
export async function askUnanswered(who: Person, query: string) {
  const { token } = runDev<{ token: string }>("dev:issueTestAccessToken", { email: who.email });
  const client = new ConvexHttpClient(
    process.env.LIBROCAT_E2E_CONVEX_URL ?? "http://127.0.0.1:3210",
  );
  client.setAuth(token);
  await client.mutation(api.mcp.searchWords, { query });
}

/**
 * Libro's review of `who`'s library, now (its weekly run): waits until Needs
 * you holds `count` proposals of `kind`, which Jev's screens file a moment
 * after the run (the stack's fake gateway answers them, tests/fake-gateway.ts).
 */
export async function reviewNow(who: Person, kind: string, count: number) {
  const { token } = runDev<{ token: string }>("dev:issueTestAccessToken", { email: who.email });
  const client = new ConvexHttpClient(
    process.env.LIBROCAT_E2E_CONVEX_URL ?? "http://127.0.0.1:3210",
  );
  client.setAuth(token);
  await client.mutation(api.libro.runNow, {});
  for (let i = 0; i < 80; i++) {
    const { shelf } = await client.mutation(api.dashboard.overview, {});
    if (shelf.filter((p) => p.kind === kind).length >= count) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Libro filed fewer than ${count} ${kind} proposals`);
}
