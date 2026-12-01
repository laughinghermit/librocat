# Self-hosting librocat

librocat is open source, all of it, under Apache-2.0: librocat.com runs this
repository. Self-hosted, it's the same site, dashboard, and MCP on your own
machine, with one command and no Docker: no plans, no limits, no billing,
and support from the community (GitHub issues and discussions).

## Requirements

- Node 24 and pnpm (the version in `package.json`'s `packageManager`).
- git, and about 2 GB of memory.
- Linux or macOS, on x64 or Arm: the machines the open-source Convex backend
  is built for. On Windows, run it in WSL.

## Start

```bash
git clone https://github.com/laughinghermit/librocat.git
cd librocat
./librocat
```

The first run installs and builds librocat (a few minutes), downloads the
open-source Convex backend (about 65 MB), makes its secrets, and deploys the
functions. Then it opens your browser at **http://librocat.localhost:3737**,
or at http://localhost:3737 where this machine doesn't resolve
`librocat.localhost`, and prints the line that connects your agents. Later
runs start in seconds. It runs in the foreground: Ctrl+C stops it.

Create an account with your email and a password: no emailed code is
needed. Everything listens on this machine only (ports 3737, 3738, and
3739); if one is taken, `./librocat` says which.

## Connect your agents

```bash
npx add-mcp http://librocat.localhost:3737/mcp --name librocat -g
```

That line adds it to every agent on this computer at once. The dashboard's
Connect page shows each agent's own way instead (Claude Code's, Codex's, and
Grok Build's command, Copilot's config entry), with this address. Use
the address `./librocat` printed, and the same one in your browser: the
address is part of every sign-in token. On its first call, the agent opens
your browser for you to approve it, as on librocat.com.

## Your data

Everything lives in `~/.librocat` (`LIBROCAT_HOME` moves it):
`config.json` holds the secrets (keep it: it's the key to your data), `data/`
the database and attached files, and `logs/` the logs. To back up, stop
librocat and copy the folder. The dashboard's Export also gives each library
as plain OKF files.

## Update

```bash
git pull
./librocat
```

It builds and deploys the new version, and keeps your data.

## Settings

Set these in the environment when you run `./librocat`. A setting given
once is kept in `config.json` for the next runs; delete it there to take it
out.

| Variable | What it does |
| --- | --- |
| `AUTH_RESEND_KEY` | Email sign-up and password codes through [Resend](https://resend.com). Unset: codes go to `logs/functions.log`; on this machine's own address (localhost), sign-up needs none. |
| `AI_GATEWAY_API_KEY` | Libro, through the Vercel AI Gateway, as on librocat.com: it catalogs what an agent left blank and checks duplicates, review dates, and merge drafts. Unset: those are off, and your agents still write complete concepts. |
| `LIBROCAT_SITE_URL` | The address people and agents use, on a server (below). |
| `LIBROCAT_HOME` | Where the data lives (default `~/.librocat`). |

Search needs no model: it goes by words, through your library's thesaurus.
Attached files are kept with no caps, and librocat reads their text (text,
HTML, PDF, and office documents) with no model.

## Bring a library from librocat.com

```bash
./librocat pull
```

It signs you in to librocat.com in your browser, the way an agent does (no
password typed here), downloads the library open on your librocat.com
dashboard into `~/.librocat/pull/`, and opens your local Library page:
choose Import there and pick the downloaded files. Each concept's history
and the change requests come with it (`history.jsonl`, see
[docs/cloud.md](docs/cloud.md#your-data-export-import-and-delete)); it's a
copy, and nothing syncs afterwards. The same works the other way: Export on
your librocat, Import on librocat.com. librocat.com lists it
under Connect as an agent called "librocat pull"; disconnect it there once
you're done.

## On a server

Run `./librocat` on the server with `LIBROCAT_SITE_URL` set to its public
address (for example `LIBROCAT_SITE_URL=https://kb.example.com ./librocat`),
and put your own reverse proxy with TLS in front of port 3737. On any address
but localhost, sign-up needs an emailed code: set `AUTH_RESEND_KEY` to send
it, or without it the code goes to `logs/functions.log`, so only someone on
the server can finish a sign-up.
