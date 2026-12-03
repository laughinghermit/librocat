# Changelog

All notable changes to librocat. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). Until 1.0.0, a minor version can
change a tool argument. A patch version never does.

## [Unreleased]

### The dashboard is a simplified IDE

- Two places, Library and Settings. The Library is two fixed panes, like
  an IDE where you don't write anything: a tree on the left (always
  there from 1024px wide, a drawer below that) and the pane showing one
  thing at a time. Home and the Library's tabs are gone; their old
  addresses redirect.
- The tree has four roots: **Needs you**, **Concepts**, **Files** and
  **History**. It starts closed and opens one level at a time; landing on
  a concept, file or request opens just the folders above it. It opens
  along the path to what the pane shows and stays as you leave it while
  you move around; a reload shows that path open and everything else
  closed, painted by the server, so nothing moves. Pressing a row's name
  shows it in the pane, its chevron opens or closes it in place, Up,
  Down and Enter walk it, and `[` and `]` open the file before and after
  in the folder.
- The header row is the same on every Library screen: where you are (a
  breadcrumb whose middle folds into one menu when it's long; on a
  document it ends at the folder), the search with **Ask Libro** beside
  it, and **Add** at the right. Ctrl/⌘ K focuses the search; Enter
  searches by word (free), or, with Ask Libro pressed, asks Libro (one
  credit) and goes back to Search after. Connect an agent is in the
  library and account menus and Settings › Team, and in the header only
  until an agent has connected.
- Concepts are folders at any depth: every `/` in an id is a folder.
  The top level shows only folders; concepts in none are under
  "Unfiled", last. A folder is its list, with "Connected to" (the folders
  its concepts link to most) under it. A concept opens alone at
  `/dashboard/concepts/<id>`, its facts beside its text (under it as
  "Details" on a narrower screen), each fact list showing five, then
  "Show all N".
- Needs you (`/dashboard/needs`) lists only what you decide, like an
  editor's Source Control: change requests, merges, Confirm, Retire, and
  what waits for your agent, narrowed by kind (`?kind=`). Each row says
  what it asks once and is decided on its row; there is no bulk approval.
  Someone who can't approve sees no dots or counts for what they can't
  decide. The green dot means one thing, something here needs you, and
  shows on the same rows in the tree and in the list.
- A change request is one page, like a pull request's split view: each
  change one block with Current and Proposed side by side on a wide
  screen, the decision beside the title. Emails and agents' links open
  `/dashboard/needs/approve/<request>`.
- History is filed by year, month, week and day ("2026", "December",
  "Dec 1 – 6", "Dec 2, 2026"), only where something changed; any level
  narrows the timeline (`?from=&to=`). Changes are filed under the day
  they were made, imported ones too. A change opens the concept as that
  version left it. Old day links still work.
- Files lists kept files by kind. A kept file isn't previewed inside
  librocat: its page says what it is and what cites it, with Open in
  browser, Download, Copy link and Delete.
- Lists don't scroll: each shows as many rows as fit the window, with
  page numbers at the foot (Left/Right or PageUp/PageDown turn pages).
  Every empty place says so the same way.
- Import a library… is at the foot of the Add menu and Export this
  library in the library's menu (Settings › Library keeps both), to move
  between `./librocat` and librocat.com.
- Request a change: an Editor or Admin leaves one sentence on a concept
  or a folder for agents. It waits in Needs you under Waiting for your
  agent; agents get it in `review_shelf`'s `notes` and close it with
  `for_note` on the write that answers it.
- Your own picture, in Settings › Account, shows beside your name to the
  people who share a library with you.
- One look throughout: one centred column for the header, lists,
  documents and Settings; dashboard text a step bigger (15px rows, 17px
  for reading); the row you're on a pale green with a green bar; dates a
  time for today, otherwise the date, never blank while the page loads.
- Your browser agent can use every dashboard control through the page's
  own tools: reading and moving around run, anything that changes
  something asks you first in the page, and a field it filled has one
  Undo (the drive-dashboard skill).

### Agents and the MCP

- Change requests, like a simpler pull request. With **Approve changes**
  on (Settings › Library, Admins, off by default), every agent write
  waits as a change request until a person approves it; `ingest`,
  `update` and `delete` return `proposed: true` with its `url`, and can
  group related writes into one request (`request`, `request_id`, at
  most 20 changes). A reviewer approves, rejects, or sends one back with
  a note; an approved change can be reverted. Admins approve, and
  Editors too when "Editors can approve too" is on; nobody approves
  their own while someone else could. The person who asked is emailed
  each decision; those who approve get at most one email an hour while
  requests wait.
- `ask`: Libro answers a question from the library with the concept and
  passage, how sure it is (`sure`), and what came close; asked about the
  library itself (what waits, what changed, who wrote something, where
  something is), it answers from the records. One credit; the same
  question within 30 days is free while its concept is unchanged.
- `show` sends the person's open dashboard to a concept, folder, file,
  Needs you kind, History span or search, and returns its `url`.
- `manage_library` lets an Admin's agent rename the library, turn Approve
  changes on, invite by email, change a role, or revoke an invite, each
  previewed first; removing people, billing and deleting stay on the
  dashboard.
- Libro proposes see-alsos (`related`) and a folder for a concept in none
  (`shelve`), and checks a newer concept says everything an older one
  does before proposing a supersede. Every Needs you item says who works
  it next, an agent or the person (`status`'s `libro`).
- `get_concept` returns each revision's who and what, with `revision` a
  field-by-field diff, and the concept's dashboard `url`. `update` takes
  `base` to refuse a write over a newer one. `list` with
  `format: "shelves"` takes `dir`.
- Concepts have a soft length limit of 2,000 characters: nothing is
  refused, `ingest` and `update` return a `note`.
- A failed tool call is a tool error (`isError: true`) with the reason,
  so the host and the model know it failed. The server's instructions
  are four sentences; the workflow and the craft are in the skills.
- Export carries every concept's history and the change requests
  (`history.jsonl`); Import brings them back.

### Install and self-hosting

- Install is one MCP line (`npx add-mcp https://librocat.com/mcp --name
  librocat -g`, or the agent's own `mcp add`). The server serves
  librocat's four Agent Skills itself through the MCP Skills extension
  (`skill://<name>/SKILL.md`), drive-dashboard new among them. The Agent
  Plugin is gone: uninstall it and add the MCP line; `pnpm run skills`
  replaces `pnpm run plugin`.
- Self-hosting is one command with no Docker: `./librocat` from a clone,
  with Node and pnpm. The Docker Compose setup (`self-host/`) and its
  local model are gone: move a Docker install's libraries with Export
  and Import. `./librocat pull` downloads your librocat.com library for
  Import.
- Cursor is now Grok Build everywhere librocat names it.
- The demo library (`dev:seedDemo`) is about 120 concepts in six
  folders, two months of changes, twelve files, and every kind of Needs
  you item.
- `ws` 8.23.1 under Convex (a security advisory).

## [0.0.1] - 2026-11-30

- What an agent is told at a limit or a pause says what the limit is and
  what can be done: delete to make room, split a file, wait for the month
  to refill, or ask the library's owner. It no longer points at plans or
  the Billing page; the dashboard still does.
- The Agent Plugin's own manifest, `plugin/plugin.json`, carries the
  release's version, which GitHub Copilot's and OpenAI's directories ask
  for. Claude Code's and Cursor's manifests still carry none, so those
  agents pick up every commit to `main`.
- Next.js 16.4.5, which fixes seven security advisories in 16.4.3: update
  a self-hosted copy. PDFs are read with unpdf 2, which needs Node.js 24
  where Convex runs librocat's Node actions (librocat.com's default).
- When a Team ends, its libraries are its owner's alone: the other members
  are paused, with their roles kept, until the libraries are on Team again.
  Their agents stop with the reason, and their dashboard says so.
- When a paid plan ends, Individual or Team, Free's limits apply. 30 days
  on, the libraries past Free's one pause: no agent reaches them, and they
  can still be opened, exported, or deleted. A plan brings one back. What's
  still paused or over Free's limits after 12 months is deleted, with
  emails when the plan ends and 30 and 7 days before; the deletion waits
  until both warnings are sent, and moves out if one goes late. Nothing
  within Free's limits is.

## [0.0.0] - 2026-10-27

The first version. librocat is the open-source knowledge base for AI
agents, managed by Libro, an AI librarian.

- librocat at `librocat.com`, free to start, or self-hosted with
  Docker (`self-host/`, [SELF_HOSTING.md](./SELF_HOSTING.md)). Agents connect
  over remote MCP and sign in once in the browser.
- Sixteen MCP tools ([docs/mcp-tools.md](./docs/mcp-tools.md)) and three
  Agent Skills: `librocat-write`, `ingest-document`, and `knowledge-review`.
- Install with the agent's own plugin install,
  `npx plugins add laughinghermit/librocat`, or MCP + Skills:
  `npx add-mcp https://librocat.com/mcp --name librocat -g` and
  `npx skills add laughinghermit/librocat -g`
  ([docs/install.md](./docs/install.md)).
- Libro catalogs what an agent leaves blank, reads the files a person adds,
  proposes reviews and retirements for a person to approve, and checks the
  merges an agent drafts.
- Search goes by words, through the library's thesaurus; your agent writes
  the searches.
- The Agent Plugin carries no version, so agents pick up every commit to
  `main`.
- Export and Import, in Settings, move a library between librocat.com and
  a self-hosted librocat, attached files included.

[Unreleased]: https://github.com/laughinghermit/librocat/compare/v0.0.1...HEAD
[0.0.1]: https://github.com/laughinghermit/librocat/compare/v0.0.0...v0.0.1
[0.0.0]: https://github.com/laughinghermit/librocat/releases/tag/v0.0.0
