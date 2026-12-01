# Install librocat

Installing librocat is one MCP server, `https://librocat.com/mcp`, added the
way your agent adds any MCP server, the same as on
[librocat.com/connect](https://librocat.com/connect) and in the dashboard. The
first time an agent uses librocat, your browser opens to sign in or make a free
account. No API keys. With several libraries, you pick one in your browser when
the agent signs in. For a self-hosted librocat, use its address instead of
`https://librocat.com/mcp`.

## The skills come with the server

The MCP server serves librocat's three
[Agent Skills](https://agentskills.io) itself (`librocat-write`,
`ingest-document`, `knowledge-review`; see
[the MCP tools](./mcp-tools.md#skills)). Claude, Claude Code, and VS Code
load them automatically today. Other agents get the tools and the server's
instructions, and can add the skills as files:

```bash
npx skills add laughinghermit/librocat -g
```

[skills](https://github.com/vercel-labs/skills) copies `skills/` from this
repository into each agent's skill folder.

## Coding agents

**Claude Code**, in a terminal. The skills come with the server:

```bash
claude mcp add --transport http --scope user librocat https://librocat.com/mcp
```

**Codex**, in a terminal, then the skills, which Codex doesn't load from MCP
yet:

```bash
codex mcp add librocat --url https://librocat.com/mcp
npx skills add laughinghermit/librocat -g
```

**Cursor**: the **Add to Cursor** button on
[librocat.com/connect](https://librocat.com/connect) (Cursor's
[install link](https://cursor.com/docs/mcp/install-links)), or this in
`~/.cursor/mcp.json`:

```json
{ "mcpServers": { "librocat": { "url": "https://librocat.com/mcp" } } }
```

Then the skills, which Cursor doesn't load from MCP yet:

```bash
npx skills add laughinghermit/librocat -g
```

**GitHub Copilot** in VS Code:
[Install in VS Code](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522librocat%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%253A%252F%252Flibrocat.com%252Fmcp%2522%257D)
(VS Code's install link), or this in Copilot's `~/.copilot/mcp-config.json`
([the reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)).
The skills come with the server:

```json
{ "mcpServers": { "librocat": { "type": "http", "url": "https://librocat.com/mcp" } } }
```

## Other agents

Each adds the server its own way; add the skills with
`npx skills add laughinghermit/librocat` where it doesn't load them from MCP.

<details>
<summary><strong>Every agent at once</strong></summary>

```bash
npx add-mcp https://librocat.com/mcp --name librocat -g
```

[add-mcp](https://github.com/neon-solutions/add-mcp), a third-party helper,
writes the server into every agent it finds on your computer. Without `-g`,
it writes the project's config instead, to commit for your team; `-a <agent>`
picks the agents, and `-y` skips the questions. `pnpm dlx`, `yarn dlx`, and
`bunx` work as well as `npx`.

</details>

<details>
<summary><strong>OpenCode</strong></summary>

In `opencode.json`:

```json
{ "mcp": { "librocat": { "type": "remote", "url": "https://librocat.com/mcp" } } }
```

</details>

<details>
<summary><strong>OpenClaw</strong></summary>

```bash
openclaw mcp add librocat --url https://librocat.com/mcp --transport streamable-http --auth oauth
openclaw mcp login librocat
```

</details>

<details>
<summary><strong>Hermes</strong></summary>

```bash
hermes mcp add librocat --url https://librocat.com/mcp --auth oauth
```

</details>

<details>
<summary><strong>Any other MCP client</strong></summary>

```json
{ "mcpServers": { "librocat": { "url": "https://librocat.com/mcp" } } }
```

An agent that only runs local (stdio) servers reaches it through
[mcp-remote](https://www.npmjs.com/package/mcp-remote):

```json
{ "mcpServers": { "librocat": { "command": "npx", "args": ["-y", "mcp-remote", "https://librocat.com/mcp"] } } }
```

</details>

## Desktop agents

The agents that work on your computer each take librocat's address,
`https://librocat.com/mcp`, as a connector:

- **Claude Desktop** and Cowork: Customize › Connectors › + Add › Add custom
  connector. Claude loads librocat's skills with the connector.
- **ChatGPT**, in its desktop app: Settings › MCP servers › Add server.
- **Grok Bot**: ask it to add the address as an MCP server.

The skills arrive with the connection where the app supports it; otherwise,
`npx skills add laughinghermit/librocat` adds them. For a second library
alongside the first, or a self-hosted librocat, add its address the same way.
