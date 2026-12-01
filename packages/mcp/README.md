# @librocat/server

The MCP tool table, the Agent Skills, and the librocat version (internal
workspace package, never published). The web app serves them at `/mcp`, for
librocat.com and a self-hosted librocat.

- `src/tools.ts`: the tool table, defined once; the `/mcp` route imports it as
  `@librocat/server/tools`.
- `src/skills.ts`: the MCP Skills extension (SEP-2640) over the repository's
  `skills/`, which the route attaches to each server
  (`@librocat/server/skills`): `skills/list`, `skills/get`, and each
  `skill://<name>/SKILL.md` as a resource.
- `src/skills.generated.ts`: those files, bundled by `node scripts/skills.ts`
  and committed; `pnpm run skills` (at the root) fails when it is stale.
- `src/version.ts`: the one version literal, the `serverInfo.version` agents
  see.

```bash
pnpm test          # unit tests
```
