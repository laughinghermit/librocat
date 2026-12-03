# Notes for AI agents

For AI coding agents working in this repository (Claude Code reads it through
CLAUDE.md). People start with README.md, CONTRIBUTING.md, and DEVELOPERS.md;
this file keeps what an agent tends to forget.

## Before you change anything

- Check a change with `pnpm run lint && pnpm run typecheck && pnpm run build
  && pnpm test` and `pnpm run skills`. The e2e suites run on GitHub, once
  a pull request is ready (a draft runs nothing): one branch and one PR a
  session, so every suite runs once. Read the `e2e` run (CONTRIBUTING.md);
  after a fix, retest only what failed, by suite or browser file:
  `gh workflow run e2e --ref <branch> -f suites="limits dashboard tree"`.
  The e2e runs on GitHub's runners, not on a laptop: no local stack, build
  or browser (they have taken the laptop down). Read a failure in the run's
  log and its `e2e-logs-*` artifact (each browser test's trace.md), fix,
  and have it retested on GitHub. Only on a machine with memory to spare,
  and only if asked: one suite or one browser file with one worker
  (`E2E_JOBS=1 pnpm run e2e -- mcp`, `E2E_JOBS=1 pnpm run e2e -- tree`).
- One e2e run per machine at a time: `e2e.sh` takes a machine-wide lock and
  checks free memory. If it says another run holds the lock, wait for it;
  never start a second stack, on other ports or otherwise.
- Browser tests (`apps/web/browser`, TesterArmy's e2e) run in `pnpm run e2e`.
  Write them with exact steps (locators), not `agent.*`: they call no model
  and need no token, and an agent step fails the run. The model is for a bug
  bash (`e2e explore`, browser/README.md), with a Vercel OIDC token in
  `apps/web/.env.e2e.local` (`vercel env pull .env.e2e.local`). Keep them
  few: one thin test per screen or flow a person uses, located by role and
  name; rules, limits and permissions belong in the API suites
  (`apps/web/tests/*.e2e.test.ts`) and unit tests, not in a browser.
- A deployed browser tab stays on the site deployment it loaded, and its
  server keeps calling the one Convex backend with that release's
  arguments. So a change to a Convex function the site (or `/mcp`) calls
  stays backward compatible for one release: add optional arguments, keep
  old ones accepted, and don't delete or rename a called function in the
  release that stops calling it; remove it in a later one, with a dated
  "kept for tabs opened before …" comment until then
  (`tests/compat.e2e.test.ts` calls the kept ones).
- UI: `pnpm run lint` also runs @shadcn/lint's design-system rules over
  `apps/web` (`apps/web/.oxlintrc.json`). Use a component's variants instead
  of restyling it; add a variant in `src/components/ui` only when the design
  calls for one. The system (the north, tokens, components, page templates
  and rules, phone included) is in docs/design.md: pages compose it.
- The components in `apps/web/src/components/ui` are our own files, shadcn's
  look and names over Vercel Labs' UI SDK (`@ui-sdk/react`, headless, pinned
  to an exact beta). They aren't added with `shadcn add` any more: write a
  new one there from UI SDK's part, after reading
  `node_modules/@ui-sdk/react/docs/llms.txt` and the component's page. Only
  those files and `src/lib/toast.ts` (`toast()`) import `@ui-sdk/*` (an
  oxlint rule); everything else imports the wrappers. Nothing is
  hand-written where UI SDK ships the behaviour: check its parts first. Style a part by its
  state attributes, which are present or absent (`data-open:`,
  `data-selected:`), never the SDK's `web.css`. Keep their fixes, such as
  button.tsx's hover. Before writing interaction code, check UI SDK's
  parts and controllers; hand-write only what it lacks.
- The dashboard hands the person's browser agent UI SDK's agent bridge
  (`src/lib/agent-bridge.ts`, docs/cloud.md "The dashboard's page tools").
  Classify every new dashboard control: give it an id from
  `src/lib/agent-policy.ts` with `agentMark` (free: read and move around;
  ask first: an ordinary write, the person allows it in the page; person
  only: access, billing, deleting, signing out), use `NavLink` for a link,
  and update `tests/agent-policy.test.ts` when the lists change. An
  unmarked control is refused to the agent. The bridge stays off the
  landing, the sign-in screens and `/consent`, and sends nothing anywhere.
- Requests cost: each is a Vercel function, and most are counted Convex
  calls, against the library's allowance too. Dashboard links don't
  prefetch (`prefetch={false}`), and nothing loads on hover. The dashboard
  has no `loading.tsx`: a click keeps the screen until the next is ready
  (the pane's one progress line, `ui/nav-progress.tsx`, shows the wait), so
  don't add one. Nothing polls but a file being read (`refresh-while.tsx`,
  backing off and stopping); coming back to the tab re-reads the screen at
  most once a minute (`refresh-on-return.tsx`), the proxy matches only
  the pages it guards, and a page reads each thing once. Keep it that way.

## Running librocat.com

Run these from `apps/web`; `--prod` targets production.

- **The weekly funnel email** (`convex/funnel.ts`; docs/cloud.md, "The
  weekly funnel"). Every Monday at 09:00 UTC, the owner gets the week's
  sign-ups, agents connected, concepts written, searches, and paying
  libraries, with which agents they use (coding or desktop). It also shows how far the week before's sign-ups got: signed up
  → connected an agent → wrote a concept → came back. It reads only what
  librocat already records.
  - `npx convex run --prod funnel:preview`: the numbers, without sending.
  - `npx convex run --prod funnel:send`: send it now.
  - The recipient is `LIBROCAT_FUNNEL_EMAIL` on the Convex deployment
    (`npx convex env set --prod LIBROCAT_FUNNEL_EMAIL <address>`; separate
    several addresses with commas). Unset, nothing is sent.
- **Analytics:** Vercel Web Analytics on every page of librocat.com, the
  dashboard's too, plus a few named events (`src/lib/analytics.ts`; the
  privacy page lists them). A page view reports its route, never what the
  page shows: no id, search, title, or token leaves the browser, and an
  event carries only kinds and ranges. Keep it that way, and add an event
  only with a line on the privacy page. Anything finer about product use is
  measured from Convex, as the funnel above does.
- **The model:** `npx convex run --prod probe:models` calls Jev once.
  `probe:judge` scores Jev on librocat's own judgments.
- **After a deploy:** the site and `/.well-known/oauth-authorization-server`
  answer 200, and `/mcp` answers 401 with its sign-in challenge.
  `npx convex run --prod fileProbe:run` says whether pictures convert to
  JPEG and office documents are read.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
