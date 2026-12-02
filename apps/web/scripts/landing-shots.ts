/**
 * The landing page's pictures of the product (src/app/page.tsx), one beside
 * each promise, taken from a throwaway local stack with the demo library:
 * Acme engineering (convex/demo.ts), four fictional teammates at
 * example.com, their agents in several apps, change requests waiting, and
 * two months of changes, in its folders. From the repository root:
 *
 *   pnpm run shots              # HEAD: the stack is a worktree of a commit
 *
 * It starts the e2e harness's stack (scripts/e2e.sh with E2E_SERVE=1: a
 * local Convex backend, the fake AI Gateway, and `next dev` on 3100, 3200,
 * or 3300, never 3000 or 3001), seeds the demo with Maya, its owner, signed
 * in, takes each picture in light mode at the width the landing page shows
 * it (so its text is the real size) with three times the pixels (crisp on
 * 2x and fractionally scaled screens), saves it as lossless WebP in
 * public/landing/ (lossy smears small text), and stops everything it
 * started.
 */

import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright";
import sharp from "sharp";

const web = new URL("..", import.meta.url).pathname;
const out = new URL("../public/landing/", import.meta.url).pathname;

type Box = { x: number; y: number; width: number; height: number };

/**
 * The window's width for every picture: the landing page shows each at this size
 * beside its words (a 30rem column), and a phone a little smaller, its text still
 * readable. The dashboard's phone layout, so a row says who wrote it under its title.
 */
const WIDTH = 480;
/** Device pixels per CSS pixel: room for 2x and fractionally scaled screens. */
const SCALE = 3;

/**
 * What each picture shows, beside its promise (page.tsx PROMISES): the page,
 * a link to follow there (`open`), and the part to keep, from the section
 * that shows `from` to the one that shows `until` (the page's main column
 * when absent).
 */
const SHOTS: {
  name: string;
  path: string;
  open?: string;
  from?: string;
  until?: string;
  /** `from` and `until` name rows of a list, not sections: from the one's top to the other's bottom. */
  rows?: boolean;
  /** `until` is that text's own element, not its row or section: the picture ends under it. */
  cut?: boolean;
  /** The window as it is, this tall, instead of a part of the page. */
  window?: number;
  /**
   * The window this wide too (with `window`, its height): the desktop's layout, the tree and
   * both side bars in it, saved at four device pixels to each CSS pixel the landing page gives it.
   */
  wide?: number;
}[] = [
  // Change agents, keep your memory: the Library as an IDE shows a file, the tree at
  // the left, a concept's document in the middle, its facts at the right.
  {
    name: "library",
    path: "/dashboard/concepts/deploys/canary",
    window: 800,
    wide: 1280,
  },
  // Your whole team, in sync: the people in Settings › Team, the demo's four.
  {
    name: "team",
    path: "/dashboard/settings/team",
    from: "Name",
    until: "omar@example.com",
    rows: true,
  },
  // Libro keeps it current: a teammate's agent's change, line by line, waiting for an Admin.
  {
    name: "changes",
    path: "/dashboard/concepts/deploys/runbooks/rollback",
    open: "A change is waiting.",
    // From its title (the badge beside it): the header row over it isn't the picture.
    from: "Waiting",
    until: "unchanged lines",
    cut: true,
  },
];

const children: ChildProcess[] = [];
/** Stop what this script started: the harness's trap stops its own services. */
function stopAll() {
  for (const c of children) if (c.exitCode === null) c.kill("SIGTERM");
}
process.on("exit", stopAll);
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    stopAll();
    process.exit(1);
  });
}

/** Start the e2e stack and wait until it serves: its site and its worktree. */
async function startStack(): Promise<{ site: string; cwd: string; convexLog: string }> {
  const ref = process.argv[2] ?? "HEAD";
  const child = spawn("bash", ["scripts/e2e.sh", ref], {
    cwd: web,
    env: { ...process.env, E2E_SERVE: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(child);
  let text = "";
  return await new Promise((resolve, reject) => {
    const read = (chunk: Buffer) => {
      process.stderr.write(chunk);
      text += chunk.toString();
      const m =
        /e2e: in (\S+) with .*LIBROCAT_E2E_SITE_URL=(\S+) LIBROCAT_E2E_CONVEX_LOG=(\S+)/.exec(text);
      if (m?.[1] && m[2] && m[3])
        resolve({ cwd: m[1].replace(/,$/, ""), site: m[2], convexLog: m[3] });
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
    child.on("exit", (code) => reject(new Error(`the e2e stack stopped (${code})`)));
  });
}

/** An internal Convex function against the stack's local deployment. */
function runDev<T>(cwd: string, fn: string, args: Record<string, unknown>): T {
  const r = spawnSync("node_modules/.bin/convex", ["run", fn, JSON.stringify(args)], {
    cwd,
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`convex run ${fn} failed: ${r.stderr}`);
  return (r.stdout.trim() ? JSON.parse(r.stdout) : null) as T;
}

/**
 * The box from the top of the section that shows `from` to the bottom of the
 * one that shows `until`, as wide as the page's main column; either end, the
 * main column's own when absent.
 */
async function part(
  page: Page,
  from?: string,
  until?: string,
  rows = false,
  cut = false,
): Promise<Box> {
  // The one on screen: a phone keeps the tree, which may say it too, in a closed drawer.
  if (until) await page.getByText(until).locator("visible=true").first().waitFor();
  const box = await page.evaluate(
    ([top, bottom, byRow, cutAt]) => {
      const main = document.querySelector("main") ?? document.body;
      // A text exactly `needle`, else the first that holds it.
      const find = (needle: string) => {
        for (const exact of [true, false]) {
          const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const t = n.textContent?.trim() ?? "";
            const el = n.parentElement;
            if (!el || el.getClientRects().length === 0) continue;
            if (exact ? t === needle : t.includes(needle)) return el;
          }
        }
        return null;
      };
      // The section around each: the nearest <section>, else the element.
      const around = (needle: string | undefined, alone = false) => {
        if (!needle) return main;
        const el = find(needle);
        if (alone) return el;
        return (byRow ? el?.closest('[role="row"]') : el?.closest("section")) ?? el;
      };
      const a = around(top);
      const b = around(bottom, cutAt);
      if (!a || !b) return null;
      // The main column's content, inside the frame's gutter, and a little air.
      const r = main.getBoundingClientRect();
      const style = getComputedStyle(main);
      const left = Number.parseFloat(style.paddingLeft);
      const right = Number.parseFloat(style.paddingRight);
      const m = { x: r.x + left, width: r.width - left - right };
      const pad = 16;
      // A section starts at its top rule, which stays out of the picture; one without
      // a rule gets a little air above it.
      const top0 = a.getBoundingClientRect().y + window.scrollY;
      const ruled = Number.parseFloat(getComputedStyle(a).borderTopWidth) > 0;
      const y = a === main ? top0 : ruled ? top0 + 2 : Math.max(0, top0 - pad);
      const x = Math.max(0, m.x - pad);
      return {
        x,
        y,
        width: Math.min(document.documentElement.clientWidth - x, m.width + 2 * pad),
        // To the end of its content: its own bottom padding, and the next rule, left out.
        height:
          b.getBoundingClientRect().bottom -
          Number.parseFloat(getComputedStyle(b).paddingBottom) +
          window.scrollY +
          pad -
          y,
      };
    },
    [from, until, rows, cut] as const,
  );
  if (!box) throw new Error(`nothing on ${page.url()} shows "${from}" and "${until}"`);
  return box;
}

// Maya, the demo's owner, with a password, then the demo around her.
// SHOTS_SITE and SHOTS_PASSWORD: a stack already up, the demo seeded and Maya
// given that password; nothing is started, seeded, or stopped here.
// SHOTS_EMAIL: who signs in on a stack already up (an Admin of the demo library).
const email = process.env.SHOTS_EMAIL ?? "maya@example.com";
let site = process.env.SHOTS_SITE ?? "";
let password = process.env.SHOTS_PASSWORD ?? "";
if (!site || !password) {
  const stack = await startStack();
  site = stack.site;
  console.log(`shots: the stack is up at ${site}`);
  password = `shots-${randomBytes(9).toString("base64url")}`;
  runDev(stack.cwd, "dev:createBrowserUser", { email, password, plan: "team" });
  console.log("shots: seeding the demo library", runDev(stack.cwd, "dev:seedDemo", {}));
}

const res = await fetch(`${site}/api/auth/sign-in/email`, {
  method: "POST",
  redirect: "manual",
  headers: { "content-type": "application/json", origin: site },
  body: JSON.stringify({ email, password }),
});
if (!res.ok) throw new Error(`sign-in answered ${res.status}`);
const cookies = res.headers.getSetCookie().map((c) => {
  const [pair = ""] = c.split(";");
  const i = pair.indexOf("=");
  return { name: pair.slice(0, i).trim(), value: pair.slice(i + 1), url: site };
});

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: 900 },
    deviceScaleFactor: SCALE,
    colorScheme: "light",
  });
  await context.addCookies(cookies);
  const page = await context.newPage();
  for (const shot of SHOTS) {
    if (shot.wide) await page.setViewportSize({ width: shot.wide, height: shot.window ?? 900 });
    await page.goto(`${site}${shot.path}`, { waitUntil: "networkidle" });
    if (shot.wide) {
      // The tree reads the open file's folder after the page: wait until it marks the file.
      await page.waitForFunction((path) => {
        const here = document.querySelector('[role="tree"] [aria-current="page"]');
        const link = here?.matches("a") ? here : here?.querySelector("a");
        return link?.getAttribute("href") === path;
      }, shot.path);
    }
    if (shot.open) {
      // A link the dashboard follows in place: wait for the new page.
      const link = page.getByRole("link", { name: shot.open }).first();
      const href = (await link.getAttribute("href")) ?? "";
      await page.goto(new URL(href, site).toString(), { waitUntil: "networkidle" });
    }
    // The dev server's badge and the scrollbar aren't the product.
    await page.addStyleTag({
      content: "nextjs-portal { display: none !important } ::-webkit-scrollbar { display: none }",
    });
    await page.evaluate(() => document.fonts.ready);
    // SHOTS_PAGES=<dir>: each whole page too, to choose what to take.
    if (process.env.SHOTS_PAGES) {
      await page.screenshot({
        path: `${process.env.SHOTS_PAGES}/${shot.name}.png`,
        fullPage: true,
      });
    }
    if (shot.window && !shot.wide) {
      await page.setViewportSize({ width: WIDTH, height: shot.window });
    }
    const png = shot.window
      ? await page.screenshot({ animations: "disabled", caret: "hide" })
      : await page.screenshot({
          fullPage: true,
          clip: await part(page, shot.from, shot.until, shot.rows, shot.cut),
          animations: "disabled",
          caret: "hide",
        });
    if (shot.window) await page.setViewportSize({ width: WIDTH, height: 900 });
    const file = `${out}${shot.name}.webp`;
    // A wide picture is shown at the landing page's width all the same: four pixels to each of its.
    const image = shot.wide ? sharp(png).resize({ width: WIDTH * 4 }) : sharp(png);
    const info = await image.webp({ lossless: true, effort: 6 }).toFile(file);
    console.log(
      `shots: ${shot.name}.webp ${info.width}×${info.height} ${Math.round(info.size / 1024)} KB`,
    );
  }
} finally {
  await browser.close();
  stopAll();
}
