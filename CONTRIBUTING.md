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
   GitHub for every pull request (the `e2e` check), on a throwaway stack:
   push the branch, open the pull request, and read the run. A draft runs
   nothing; marking it ready runs every suite once. The run's summary lists
   each suite and the failing tests; the logs are its `e2e-logs` artifact.
   After a fix, retest only what failed:
   `gh workflow run e2e --ref <branch> -f suites="limits dashboard"`.
   You needn't run them yourself. To debug a failure locally, run
   one suite: `pnpm run e2e browser`, or `pnpm run e2e mcp limits` (the
   names are the files in `apps/web/tests`, without `.e2e.test.ts`, and
   `browser`); `pnpm run e2e` alone runs them all in a few minutes. One
   run per machine: a second stops at once, and a run refuses to start
   without enough free memory (`E2E_JOBS`, in `apps/web/scripts/e2e.sh`).
4. Open a pull request that says what changed and why. User-facing changes
   get a line in [CHANGELOG.md](./CHANGELOG.md) under Unreleased.

By contributing you agree that your contribution is licensed under the
Apache License 2.0, like the rest of the repository.
