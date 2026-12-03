# Browser tests

librocat in Chromium, as a person uses it, with
[TesterArmy's e2e](https://github.com/tester-army/e2e). The tests use exact
steps (`screen.getByRole("button", "Save link").tap()`) checked by exact
assertions, as TesterArmy advises when the action is known: they call no
model, need no token, and run the same every time. Agents are for finding
what nobody wrote a test for: the bug bash below.

## Run them

`pnpm run e2e` runs this suite beside the others, on its throwaway stack
(the site built with `next build` and served, so no page waits on a
compile), on the desktop target, with `--strict-cache`: an agent step added
to a test fails rather than reaching a model. GitHub runs it on every pull
request, in a job of its own. `E2E_JOBS` workers (3) share the tests, those
of one file too (`fullyParallel`), so every test makes its own person or
only reads a saved session.

They run on GitHub's runners, not on a laptop (a stack and its browsers
have taken laptops down): read a failure's trace in the run's
`e2e-logs-browser` artifact. Optional, on a machine with memory to spare
(8 GB free), one file at a time with one worker:

```bash
E2E_JOBS=1 pnpm run e2e -- tree       # browser/tree.e2e.ts alone
E2E_JOBS=1 pnpm run e2e -- tree team  # two files
E2E_JOBS=1 pnpm run e2e -- browser    # every file
```

Phone layouts are checked by resizing inside desktop tests
(`regressions.e2e.ts`) and by `--tag screens`. A failed test leaves a trace
page (`.e2e/results/<test>/trace.md`: its steps, the screen as text, a
screenshot); on GitHub it is in the `e2e-logs-browser` artifact.

To work on a test against a running stack:

```bash
E2E_SERVE=1 E2E_NEXT=dev pnpm run e2e   # prints the URLs and env to use; Ctrl-C stops it
cd apps/web && LIBROCAT_E2E_CLI_CWD=… LIBROCAT_E2E_SITE_URL=… LIBROCAT_E2E_CONVEX_URL=… \
  LIBROCAT_E2E_CONVEX_LOG=… pnpm exec e2e run tree --target desktop --workers 1
```

## What belongs here

One thin test per screen or flow a person uses, located by role and
accessible name (not by a column's position or a pixel), proving the
screen keeps its contract: sign-in, connecting an agent, write then find,
a change request decided, the tree and the pane, attaching a file,
import and export, the team, billing's upgrade path, the agent bridge's
three answers, and a phone-width smoke. Rules, limits and permissions are
the API suites' (`apps/web/tests/*.e2e.test.ts`) and the unit tests'; an
old address that must still land goes in the one list in
`regressions.e2e.ts`.

## How the tests work

- Each test makes its own people (`support.ts` `person`, `signIn`): a verified
  user on a plan, signed in over HTTP, its cookie handed to the browser. No
  password is typed on screen, which would hide the screen from the model.
- `seedConcepts` writes concepts the way an agent does (the MCP's `ingest`).
- The stack "emails" codes to the Convex log; `emailedCode` reads them.
- `sessions.e2e.ts` saves signed-in sessions (`free`, `individual`, `team`,
  and `library` with concepts) for `e2e explore --session`.
- `regressions.e2e.ts` holds the bug bash's findings, each a test that failed
  before its fix, the phone smoke, and the old addresses that still land.
- `crumb` taps a breadcrumb step, in the "More of the path" menu when a
  long path folds it.

## Screenshots for a review

```bash
pnpm exec e2e run --tag screens       # every page, desktop and phone
```

The pictures land in `apps/web/.e2e/artifacts/<target>/`.

## A bug bash

`pnpm exec e2e guide bug-bash` has the method: charters (one area, one posture
each) run with `e2e explore`, findings triaged, and every confirmed bug
proven by a test that fails until it is fixed. `apps/web/e2e.bugbash.config.ts`
holds the explorers' budgets and personas (`default`, `skeptic`, `fuzzer`).
Explorers call a model (`google/gemini-3.8-flash`) through the Vercel AI
Gateway, with the project's Vercel OIDC token (it lasts about 12 hours):
`cd apps/web && vercel env pull .env.e2e.local`. Give each charter a session
from `sessions.e2e.ts`, and set `E2E_TELEMETRY_DISABLED=1`:

```bash
pnpm exec e2e explore "Starting at /dashboard/billing, …" --config e2e.bugbash.config.ts \
  --session library --agent skeptic --output .e2e/bugbash/billing --max-steps 6
```

The first one (2026-10-04) ran eight charters for about $1.40 and found the
nine bugs in `regressions.e2e.ts`.
