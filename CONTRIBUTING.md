# Contributing to librocat

Thank you for helping. librocat is Apache-2.0: the engine, the
Agent Skills, and the hosted service's code all live in this repository.

## Before you start

- Bugs and ideas: open an issue. Security problems: follow
  [SECURITY.md](./SECURITY.md) instead, never a public issue.
- Larger changes: open an issue first, so we agree on the shape before you
  write it.

## Making a change

1. Fork, branch from `main`, and set up with [DEVELOPERS.md](./DEVELOPERS.md).
2. Keep a change to one purpose. A new format or library-science rule goes
   in `packages/core` (the OKF format, the library, and sources); a
   new tool goes in `packages/mcp/src/tools.ts`, which the MCP endpoint serves.
   After editing a skill in `skills/`, run `node scripts/skills.ts` to rebundle
   it into the server.
3. Run `pnpm run lint && pnpm run typecheck && pnpm run build && pnpm test`
   and `pnpm run skills`. CI runs the same. The end-to-end suites, browser
   tests included ([apps/web/browser](./apps/web/browser/README.md)), run on
   GitHub for every pull request (the `e2e` check: two jobs, the browser
   suite on one runner and the API suites on another), on a throwaway
   stack: push the branch, open the pull request, and read the run. A draft
   runs nothing; marking it ready runs every suite once. The run's summary
   lists each suite and the failing tests; the logs and the browser tests'
   traces are its `e2e-logs-*` artifacts. After a fix, retest only what
   failed, by suite or by browser file:
   `gh workflow run e2e --ref <branch> -f suites="limits dashboard tree"`.
   The e2e suites run on GitHub's runners, not on a laptop: a stack (a
   Convex backend, the built site, browsers) has taken laptops down. Read
   the failing test's trace in the artifact and fix from that. Optional,
   on a machine with memory to spare (8 GB free): one suite,
   `E2E_JOBS=1 pnpm run e2e mcp` (the names are the files in
   `apps/web/tests`, without `.e2e.test.ts`), or one browser file,
   `E2E_JOBS=1 pnpm run e2e tree` (a file in `apps/web/browser`, without
   `.e2e.ts`). One run per machine: a second stops at once, and a run
   refuses to start without enough free memory (`apps/web/scripts/e2e.sh`).
4. Open a pull request that says what changed and why. User-facing changes
   get a line in [CHANGELOG.md](./CHANGELOG.md) under Unreleased.

By contributing you agree that your contribution is licensed under the
Apache License 2.0, like the rest of the repository.
