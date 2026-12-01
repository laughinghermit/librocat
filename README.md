<div align="center">
  <img src="apps/web/public/logo.svg" alt="Libro, the library cat, sitting on a book" width="128" />
  <h1>librocat</h1>
  <p><strong>The Open-Source Shared Knowledge Base for AI Agents</strong></p>
  <p>
    Memory that lives outside your agents.<br />
    Switch between Claude Code, Codex, Cursor, and Copilot and keep your context.
    Your whole team works from the same knowledge base. Libro, our AI librarian,
    flags what's gone stale, so it stays current.
  </p>
  <p>
    <a href="https://librocat.com"><strong>librocat.com</strong></a>
    &nbsp;&nbsp;
    <a href="./SELF_HOSTING.md">Self-host</a>
    &nbsp;&nbsp;
    <a href="./docs">Docs</a>
  </p>
  <p>
    <img src="https://github.com/laughinghermit/librocat/actions/workflows/ci.yml/badge.svg" alt="CI" />
    <img src="https://img.shields.io/badge/license-Apache--2.0-1f744f" alt="Apache-2.0" />
  </p>
</div>

## How it works

1. **Install it.** One MCP line in your coding agent (below). It signs
   in once, in your browser. No API keys to copy.
2. **Tell it once.** Say "remember this": a decision, a runbook, a document.
   Your agent files it in your library.
3. **Every agent knows.** Ask any agent later. It finds the answer, and
   Libro flags what's out of date.

## What you get

- **Change agents, keep your memory.** Your agent's built-in memory stays
  inside that one app. librocat keeps what your agents learn outside them, at
  one MCP address, so a new agent finds everything the old one saved.
- **Your whole team, in sync.** You on Claude Code, a teammate on Cursor,
  another on Codex or Copilot: one library, and each agent sees what the
  others saved. Each person is an Admin, an Editor, or a Reader. Turn on
  Approve changes, and each agent's edit arrives as a change request, like a
  pull request for your project's context, for an Admin to approve.
- **Libro keeps it current.** Libro catalogs what your agents save, then flags
  duplicates, stale answers, and what a new file changes. You approve or
  dismiss.
- **Your documents, searchable.** Attach PDFs, Word files, spreadsheets,
  slides, pictures, and web pages. Agents find them by their words and
  titles, and cite them.
- **Yours to keep.** Plain Markdown in Google's
  [Open Knowledge Format](https://github.com/GoogleCloudPlatform/open-knowledge-format)
  that you can export and import anytime. Open source, and free to self-host.

## Install

librocat is one MCP server, `https://librocat.com/mcp`, added the way your
agent adds any MCP server. The first time an agent uses librocat, your
browser opens to sign in or make a free account. No API keys.

| Agent | Install |
| --- | --- |
| Claude Code | `claude mcp add --transport http --scope user librocat https://librocat.com/mcp` |
| Codex | `codex mcp add librocat --url https://librocat.com/mcp` |
| Cursor | Add to Cursor on [librocat.com/connect](https://librocat.com/connect), or `{"mcpServers":{"librocat":{"url":"https://librocat.com/mcp"}}}` in `~/.cursor/mcp.json` |
| GitHub Copilot (VS Code) | [Install in VS Code](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522librocat%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%253A%252F%252Flibrocat.com%252Fmcp%2522%257D), or `{"mcpServers":{"librocat":{"type":"http","url":"https://librocat.com/mcp"}}}` in `~/.copilot/mcp-config.json` |

The server brings librocat's three Agent Skills with it: Claude, Claude Code,
and VS Code load them automatically today. Codex and Cursor don't load skills
from MCP servers yet; add them as files with
`npx skills add laughinghermit/librocat`.

Any other agent: `npx add-mcp https://librocat.com/mcp --name librocat -g`
adds the server to every agent on your computer at once. OpenCode, Windsurf,
Gemini CLI, the desktop agents (Claude Desktop, ChatGPT), any other MCP
client, and a self-hosted librocat:
[docs/install.md](./docs/install.md), or
[librocat.com/connect](https://librocat.com/connect).

## Self-host

```bash
git clone https://github.com/laughinghermit/librocat.git
cd librocat && ./librocat
npx add-mcp http://librocat.localhost:3737/mcp --name librocat -g
```

The same site, dashboard, and MCP on your own machine, with one command and
no Docker: it needs Node and pnpm. No limits and no billing. See
[SELF_HOSTING.md](./SELF_HOSTING.md). `./librocat pull` copies your library
down from librocat.com, and the dashboard's Export and Import move one
either way.

## Pricing

- **Free**: 1 library of 1,000 concepts, and 200 of Libro's credits
  a month.
- **Individual**: $12 a month per library ($10 billed yearly): 5,000
  concepts, and 500 credits a month.
- **Team**: $15 a person a month ($12.50 billed yearly), for 3 people or
  more: up to 10 libraries on one bill, 15,000 concepts, and 2,500 credits a
  month.

Self-hosting is free, with no limits. See
[librocat.com](https://librocat.com/#pricing).

## How it's built

librocat is an [LLM wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f),
the pattern Andrej Karpathy described, for all your agents at once:

- **Sources** are what you attach: kept as they are, with their text read
  by code, and searchable by that text and their titles.
- **Concepts** are the wiki your agents write from them: Open Knowledge
  Format Markdown, each one citing its sources.
- **Libro** is the librarian: a controlled vocabulary, links, review dates,
  and a weekly review, run the way a library is
  ([library science](./docs/library-science.md)).

Read more: [the MCP tools](./docs/mcp-tools.md),
[the architecture](./docs/architecture.md), [OKF in librocat](./docs/okf.md),
and [the hosted librocat](./docs/cloud.md).

```text
apps/web          librocat.com: the landing page, the dashboard, the remote MCP,
                  and its Convex backend (apps/web/convex)
packages/core     OKF, the library rules, and sources, used by the backend
packages/mcp      the MCP tool table (src/tools.ts) and skills extension that /mcp serves
skills/           the Agent Skills, served by /mcp and by npx skills add
packages/cli      ./librocat: librocat on your own machine, no Docker
docs/             how it all works
```

## Develop

```bash
pnpm install
pnpm run build       # the Next.js build
pnpm test            # every unit suite
pnpm run e2e         # every end-to-end suite, on a throwaway local stack
pnpm run lint        # Biome, then the shadcn design rules
pnpm run skills      # the skills bundled into the server match skills/
```

See [DEVELOPERS.md](./DEVELOPERS.md) and [CONTRIBUTING.md](./CONTRIBUTING.md).
Security: [SECURITY.md](./SECURITY.md). Changelog:
[GitHub Releases](https://github.com/laughinghermit/librocat/releases), with
the notes from [CHANGELOG.md](./CHANGELOG.md).

Apache-2.0. © 2026 Laughing Hermit, Inc. librocat is a Laughing Hermit, Inc.
product.
