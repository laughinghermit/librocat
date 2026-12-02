<div align="center">
  <img src="apps/web/public/logo.svg" alt="Libro, the library cat, sitting on a book" width="128" />
  <h1>librocat</h1>
  <p><strong>The Open-Source Shared Knowledge Base for AI Agents</strong></p>
  <p>
    Memory that lives outside your agents.<br />
    Switch between Claude Code, Codex, Grok Build, and Copilot and keep your context.
    Your whole team shares it, and Libro keeps it current.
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
  <img src="apps/web/public/landing/library.webp" alt="A librocat library: folders of concepts on the left, one open on the right" width="840" />
</div>

## How it works

1. **Install it.** Add one MCP server to your agent and sign in once, in
   your browser. No API keys.
2. **Tell it once.** Say "remember this" about a decision, a runbook, or a
   document. Your agent files it in your library.
3. **Every agent knows.** Ask any agent later. It finds the answer, and
   Libro flags what's out of date.

## Install

librocat is one MCP server: `https://librocat.com/mcp`.

| Agent | Install |
| --- | --- |
| Claude Code | `claude mcp add --transport http --scope user librocat https://librocat.com/mcp` |
| Codex | `codex mcp add librocat --url https://librocat.com/mcp` |
| Grok Build | `grok mcp add --transport http librocat https://librocat.com/mcp` |
| GitHub Copilot (VS Code) | `{"mcpServers":{"librocat":{"type":"http","url":"https://librocat.com/mcp"}}}` in `~/.copilot/mcp-config.json` |
| Every agent on your computer | `npx add-mcp https://librocat.com/mcp --name librocat -g` |

The first time an agent uses it, your browser opens to sign in or make a
free account.

The server brings librocat's four Agent Skills with it. Claude, Claude Code,
and VS Code load them automatically. Codex and Grok Build don't load skills
from MCP servers yet, so add them as files:
`npx skills add laughinghermit/librocat`.

Other agents (OpenCode, Windsurf, Gemini CLI, Claude Desktop, ChatGPT):
[docs/install.md](./docs/install.md) or
[librocat.com/connect](https://librocat.com/connect).

## What you get

- **Change agents, keep your memory.** What your agents learn is kept
  outside them, at one address, so a new agent finds everything the old one
  saved.
- **Your whole team, in sync.** One library for everyone's agents. Each
  person is an Admin, an Editor, or a Reader.
- **Change requests.** Turn on Approve changes, and each agent's edit
  arrives as a change request for an Admin to approve, like a pull request
  for your project's context.
- **Libro keeps it current.** Libro catalogs what your agents save, then
  flags duplicates, stale answers, and what a new file changes. You approve
  or dismiss.
- **Your documents, searchable.** Attach PDFs, Word files, spreadsheets,
  slides, pictures, and web pages. Agents find them by their words and
  titles, and cite them.
- **Yours to keep.** Plain Markdown in Google's
  [Open Knowledge Format](https://github.com/GoogleCloudPlatform/open-knowledge-format).
  Export and import anytime.

## Self-host

The same site, dashboard, and MCP on your own machine. It needs Node and
pnpm, and no Docker. No limits and no billing.

```bash
git clone https://github.com/laughinghermit/librocat.git
cd librocat && ./librocat
npx add-mcp http://librocat.localhost:3737/mcp --name librocat -g
```

`./librocat pull` copies your library down from librocat.com, and the
dashboard's Export and Import move one either way. More in
[SELF_HOSTING.md](./SELF_HOSTING.md).

## Pricing

| Plan | Price | Includes |
| --- | --- | --- |
| Free | $0 | 1 library of 1,000 concepts, 200 of Libro's credits a month |
| Individual | $12 a month per library ($10 billed yearly) | 5,000 concepts, 500 credits a month |
| Team | $15 a person a month ($12.50 billed yearly), for 3 people or more | Up to 10 libraries on one bill, 15,000 concepts, 2,500 credits a month |

Self-hosting is free, with no limits. Details at
[librocat.com](https://librocat.com/#pricing).

## How it's built

librocat is an [LLM wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f),
the pattern Andrej Karpathy described, for all your agents at once:

- **Sources** are what you attach, kept as they are and searchable by their
  text and titles.
- **Concepts** are the wiki your agents write from them, each one citing its
  sources.
- **Libro** is the librarian: a shared vocabulary, links, review dates, and a
  weekly review ([library science](./docs/library-science.md)).

```text
apps/web          librocat.com: the landing page, the dashboard, the remote MCP,
                  and its Convex backend (apps/web/convex)
packages/core     the Open Knowledge Format, the library rules, and sources
packages/mcp      the MCP tools and the skills that /mcp serves
packages/cli      ./librocat: librocat on your own machine
skills/           the Agent Skills
docs/             how it all works
```

Read more: [the MCP tools](./docs/mcp-tools.md),
[the architecture](./docs/architecture.md), [OKF in librocat](./docs/okf.md),
and [the hosted librocat](./docs/cloud.md).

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
Security: [SECURITY.md](./SECURITY.md). Changes:
[GitHub Releases](https://github.com/laughinghermit/librocat/releases) and
[CHANGELOG.md](./CHANGELOG.md).

Apache-2.0. © 2026 Laughing Hermit, Inc.
