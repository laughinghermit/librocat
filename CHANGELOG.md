# Changelog

All notable changes to librocat. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). Until 1.0.0, a minor version can
change a tool argument. A patch version never does.

## [Unreleased]

- The tree behaves like a file explorer: pressing any row's name shows
  it in the pane, even a folder that is already open (before, it only
  folded shut). The chevron, now easier to hit, opens and closes without
  leaving the page, and pressing the name of the row you're on folds it.
  Wherever you arrive, the tree marks that row and opens the folders
  above it, and coming back up a folder brings out the row you came from.
- The row you're on is unmistakable: a pale green background with a
  green bar at its edge, in the tree, in Settings and in lists.
- The green dot now shows on both sides: the same rows carry it in the
  tree and in the pane's Needs you column, so you can follow it from a
  root down to the file. What waits comes first in a folder.
- History files each change under the day it was made, not the day it
  reached the library: an imported library's changes, and the demo's,
  sit under their own dates again, and "what changed in November" means
  November.
- Lists no longer scroll. Needs you, folders, Files, History, search
  results and Settings' tables show as many rows as fit your window and
  page from there, with Previous · 1 2 3 · Next centred at the foot of
  the pane (Left/Right or PageUp/PageDown turn pages too). The tree and a
  long document still scroll.
- Dashboard text is a step bigger: 15px for rows, menus and buttons,
  13px for the quiet details, 17px for reading a document, with rows a
  little taller to match. The landing and sign-in pages don't change.
- Moving between `npx librocat` and librocat.com is easier to find:
  "Import a library…" is at the foot of the Add menu, and "Export this
  library" is in the library's menu (its name, top left). Settings ›
  Library still has both.
- Your browser agent can now run a search on the dashboard, not only
  type it (asking Libro still asks you first, since it spends a
  credit). When it fills in a field for you, you get one Undo to put
  the text back before anything is saved. The rows' menu has a name it
  can read, and Settings › Team's Newest/Oldest reports its change
  correctly.
- History is filed like folders: by year, then month, then week, then
  day, newest first, only where something changed. Weeks start on
  Monday and stay inside their month. Choosing any of them narrows the
  timeline to it, and the breadcrumb leads back up (History › 2026 ›
  December › Dec 1 – 6 › Dec 2, 2026). Old day links still work.
- The dashboard reads as one system: the header row, lists, documents
  and Settings share one centred column, so the breadcrumb, the rows and
  a document start on the same line and Add ends where they end. Tree
  rows are compact again (32px), the search, Ask Libro and Add are one
  height, names in lists are medium weight, chips no longer look bolder
  than their neighbours, and muted text is a touch darker so it reads on
  a hovered row.
- Search is a field again, with Ask Libro right beside it, like a
  librarian at the desk. Type words and press Enter to search, free;
  press Ask Libro first and Enter asks Libro (one credit), with ready
  questions under the empty field. It goes back to Search after asking,
  so no credit is spent by accident. ⌘K / Ctrl K focuses the field. The
  command palette is gone: the tree opens places, a row's menu copies a
  link or requests a change on a folder, and Connect an agent is in the
  library and account menus.
- The header row is the same on every Library screen: where you are,
  the search in the middle, and Add at the right. Page actions moved
  onto what they act on: Request a change at the end of a concept's
  title, a file's Delete after Download, and a folder's Request a change
  in its right-click menu. Needs you has no bulk approval: each item is
  decided on its row. Connect an agent
  is in the library and account menus and Settings › Team, and shows in
  the header only until an agent has connected. A folder is its list: the Read view
  is gone (`?view=read` opens the list). The green dot is the tree's;
  lists say what waits in a Needs you column ("3 waiting", "Move").
- Needs you lists only what you decide. In the tree it opens to its
  kinds (Change requests, Merges, Confirm, Retire, Waiting for your
  agent), each narrowing the list; items are no longer tree rows. Each
  row says each thing once: the concept's own title, What it asks in a
  few words ("Edit", "Possible duplicate", "Review by Mar 2, 2027"),
  where, since when, and the decision, with at most one chip. What waits
  for your agent is its own kind, with no dot and no count, each row
  dismissable. Someone who can't approve no longer sees dots or counts
  for what they can't decide, and an Admin no longer sees "An Admin
  approves this".
- Concepts' top level shows only folders: concepts in no folder are
  listed under "Unfiled", the last folder. Nothing about them changes.
- The side tree starts closed: four rows with their counts, and folders
  open only when you press them. Landing on a concept, file or request
  opens just the folders above it.
- Needs you is one list, like an editor's Source Control: change
  requests, merges, Confirm, Retire, then what waits for an agent, with
  a Kind column. `?kind=` narrows it; the old `/dashboard/needs/<group>`
  addresses redirect. Every row is one line, its sentence beside its
  name. A row's one other answer is a button beside its decision; "⋯"
  only holds two or more; the decisions line up down the list.
- History is one timeline, newest first under date headings. In the tree
  it opens to its latest days ("Dec 2", with how many changes), then
  "Older"; a day narrows the timeline to it (`?day=`). The old
  `/dashboard/history/<day>` redirects.
- A document's facts are lists, one item a row, the first five then
  "Show all N". A concept's description is the line under its title, and
  its versions read "Nov 20 · Priya, Claude Code".
- Dates read one way everywhere: a time for today, otherwise the date.
  Never "Today" or "Yesterday".
- The Library is laid out like an IDE, in two fixed panes: the tree and
  the document. The tree is always there from 1024px wide (nothing to
  resize or hide), a drawer below that. Choosing a concept (in the tree,
  a folder's list, search, or by a link) shows it alone in the pane at
  `/dashboard/concepts/<id>`, its text in a centred block with its facts
  (folder, tags, links, sources, versions) right beside it on a wide
  screen and under it as "Details" on a narrower one. No toggle.
  Up, Down and Enter walk the tree; `[` and `]` open the file before and
  after in the folder. A change in History opens the concept as that
  version left it, with that version's facts.
- A kept file isn't shown inside librocat any more: its previews are
  gone. Its page (`/dashboard/files/<kind>/<id>`) says what it is and
  what cites it, and "Open in browser" opens it in a new tab (a saved
  page's own address, a PDF or picture in the browser's viewer, text as
  plain text), beside Download and Copy link; Delete is in the header
  row.
- A change request's page uses the width: each change is one block with
  Current and Proposed side by side on a wide screen (a changed line
  opposite its replacement), the decision at the right of the title, and
  diffs in the page's own face instead of monospace. A merge's page uses
  the same block.
- The side tree opens one level at a time: a folder shows what's directly
  in it, its own folders closed, and closing a folder forgets what was
  open under it.
- A folder reads as one page: List | Read on every Concepts folder
  (`?view=read`), with a contents list, and printable. List is always
  the default.
- Rows carry their gist: a concept's description, a kept file's origin.
- Concepts have a soft length limit of 2,000 characters. Nothing is
  refused: `ingest` and `update` return a `note` over it, the dashboard
  says so in the row, and the librocat-write and knowledge-review skills
  say how to split one.

- Search and Ask Libro share one way in: the header's field, or Ctrl/⌘ K,
  opens a dialog with questions ready to ask and places to go. Typed
  words get "Search for …" (free) and "Ask Libro …" (one credit); Enter
  runs the first, which is Ask when the words read as a question.
  Nothing is called while typing. Asked where something is, the
  dashboard goes there and says so.
- A change request fills the pane as the lists do; descriptions and
  diffs keep a reading measure. Settings and a document share one
  centred block, so they have the same left and right edges. Team's
  members, invites and agents and Billing's plan, seats and pay-as-you-go
  are the same rows as everything else.
- A folder's row has columns: how many it holds and its last change,
  and ends in a chevron.
- Every empty place says so the same way: its icon, one sentence, at
  most one button.
- Emails and agents' links to a change request open
  `/dashboard/needs/approve/<request>`; the weekly report opens Needs
  you. The old addresses still redirect.
- The map of folders is gone from Concepts: each folder's "Connected to"
  line is the graph. `?view=map` opens the list.
- A change request is one page: every change a section under one
  decision, at the pane's width. A changed file in the tree goes to its
  section; the per-change pages redirect there.
- Settings follows shadcn's field layout: each section a heading and one
  line, a switch or button beside its name, a text field under its name,
  a hairline between sections.
- Slightly larger type and controls: a document's text is 16px, buttons
  and fields 36px (32px in the header row and in rows), tree rows 36px.
- A note for agents that was answered or dismissed is deleted 90 days
  later. A profile picture is checked to be 256 by 256 pixels at most,
  and a browser keeps it an hour.
- Your own picture: upload or remove it in Settings › Account. It shows
  beside your name in the side bar and on Settings › Team, only to people
  who share a library with you; your initials show without one.
- Request a change: on the dashboard, an Editor or Admin leaves one
  sentence on a concept or a folder for agents. It waits under Needs you's
  Waiting for your agent; agents get it as `review_shelf`'s `notes` and
  `status`'s `libro.notes`, and `ingest`, `update`, and `delete` take
  `for_note` to close it with the write that answers it.
- Ask Libro is the librarian's desk too. Asked about the library itself
  (what waits, what changed and who changed it, where something is, which
  shelf something goes on, its numbers, who wrote something), Libro answers
  from the library's records, in the same one request and one credit, and
  says what it understood ("changes by Maya, last week"). `ask` returns
  `kind` (`answer`, `list`, `place`, `stats`, `none`) and `understood`;
  its earlier fields stay. A question no word matches now costs its credit
  too. `get_concept` returns the concept's dashboard `url`.
- `show`: an agent makes its person's open dashboard go to a concept, a
  folder, a kept file, a Needs you group, a History day, or a search, and
  gets the place's `url`. The dashboard picks it up when the person returns
  to it; nothing polls.

- Folders at any depth: every `/` in an id is a folder, counted with what's
  directly in it and what's beneath it, and joined to other folders by the
  links and see-alsos between their concepts. The dashboard's new Library
  browses them as a file explorer (Needs you, Concepts, Files, History, and
  a map of the top folders). `list` with `format: "shelves"` takes `dir` to
  list the folders inside a folder, and each result says its `total`.
  Existing libraries are counted by `migrations:backfillFolders`.
- The demo library (`dev:seedDemo`) is now about 120 concepts in six folders,
  two months of changes, twelve files, and every kind of Needs you item.

- Change requests, like a pull request but simpler. With Approve changes
  on, an agent groups related writes into one request with its own title
  and message for the reviewer (`request`, then `request_id`, on `ingest`,
  `update`, and `delete`; at most 20 changes), approved or rejected
  together or a change at a time. A reviewer can send a request back with
  a note; the agent fixes it and sends it again to the same request. A
  request whose concept changed meanwhile is marked out of date instead of
  failing, for its agent to redo. Agents see all of it in `review_shelf`'s
  `your_requests` (a `state` for each), and can `withdraw` their own.
- Who approves: Admins, and Editors too when a library turns on "Editors
  can approve too". Nobody approves their own request while someone else
  could; a library's only Admin still can. An Admin's agent can turn
  Editors' approving off (`manage_library` `set_editor_approvals`), never on.
- The person who asked is emailed each decision, and those who approve get
  at most one email an hour while requests wait, so none goes unannounced
  (it was one a day, only when none was waiting).
- An approved change can be reverted from its request (a new revision back
  to the version before it), and each revision records the request that
  made it.
- `update` takes `base`, the `updated_at` read with `get_concept`: if the
  concept was written since, nothing is written and the result says so.
- `review_shelf` is no longer marked read-only (`take` claims items), and
  its `kind` takes `add`, `edit`, and `delete`.
- Ask Libro: the new `ask` tool answers a
  question from the library with the concept and the passage that answer
  it, how sure Libro is, and what else came close. One Libro credit; the
  same question again within 30 days is free while its concept is
  unchanged, and so is a question nothing matches, which waits in Needs
  you for an agent to answer. `search` stays free.
- Libro and agents prepare, a person approves. Every item in Needs you
  now says who works it next: an agent (a question to answer, a file to
  cite, a merge to draft, a concept to check) or the person (ready to
  decide). `status` counts both (`libro`), connected agents do their part
  without being asked when their task allows (`review_shelf` with
  `route: "agent"` and `take: true`), and nothing is applied without a
  person. Items Libro is sure of are marked `sure`, and a group of one
  kind can be approved at once.
- The dashboard follows: the Library's search asks Libro when what you
  type reads as a question (Enter; keywords stay a free word search), and
  shows the answer over the results. Needs you lists only what is ready
  for you to decide, under a heading for what's asked (Approve changes,
  Check merges, Confirm, Retire), with one button to approve what Libro
  is sure of; what an agent does first is one line under it, and "Copy
  prompt" is gone wherever an agent is connected. A long Needs you, Files
  (by kind) or History (by day) shows its groups first, as Concepts shows
  its shelves, and a shelf says how many of its concepts need you.
- Libro proposes two more things: a see-also between two concepts a
  reader of one would want next (`related`, a new frontmatter list shown
  with a concept's links and in `graph`, and settable with `update`), and
  a shelf for a concept on none (`shelve`, a move that rewrites its links).
  Before proposing a plain supersede, Libro now checks the newer concept
  says everything the older one does.

- An Admin's agent can manage the library through the MCP: the new
  `manage_library` tool renames it, turns Approve changes on (off stays
  on the dashboard),
  invites someone by email as an Editor or a Reader, and changes a
  person's role. Each change is previewed first, in plain words, for the
  agent to show you; nothing happens until you say yes and it confirms.
  An Editor's or Reader's agent is refused and told whom to ask. An
  emailed invite works only for that address, for 7 days, and holds a
  seat until then. `status` now says whether Approve changes is on, and
  gives an Admin's agent the seats and the invites waiting. Settings ›
  Team lists the emailed invites waiting, with who sent each and the
  days left, and an Admin revokes one there or through
  `manage_library`'s `revoke_invite`. The privacy page says how long an
  invited address is kept and that the invite is one email. Removing
  people, billing, and deleting stay on the dashboard.

- History, an audit trail of who changed what. An open concept has one
  quiet History line that opens its versions newest first, each a
  sentence ("Maya, with Claude Code, updated the body and tags. Approved
  by Omar."), and each opens in place to what it changed: fields from →
  to, and the body's lines removed and added. Reading a past version
  shows the same, and any concept's first version says who created it.
  The Library has a fourth tab, History: every change in the library,
  newest first, with a search, a Filter by kind, and pages. `get_concept`
  gives agents the same: each revision's `person` and `changed` (a
  summary, the fields, line counts), and with `revision` each field's
  from and to and a unified `diff`, capped. Emails in history reach
  Admins only, as in `status`; `approved_by` now follows that rule too.
- Export now includes every concept's history and the library's change
  requests (`history.jsonl`, one file in the library zip). Import brings
  them back for the concepts it adds, so you can move between
  librocat.com and a self-hosted librocat with your history intact: open
  change requests stay open for an Admin to decide, restored entries say
  they were imported, and people who aren't members of the new library
  keep their recorded names.

- The Library has three tabs under its title: Needs you, Concepts, and
  Files, each with its count (Needs you's green while something waits),
  each its own search and Filter, and page numbers instead of "Load
  earlier". `/dashboard` opens on Needs you while something waits for
  you, else on Concepts; switching tabs asks the server nothing. Files
  left the Filter for their own tab, and the rows pinned over the
  timeline and the footer link to Needs you are gone. A file's page and a
  change request's lead back to their tab. The old addresses still work.
- The dashboard is two places, Library and Settings. The Library is the
  main screen at `/dashboard`: search (typing narrows the list, Enter
  searches) with one Filter, what needs you pinned over the list while
  something waits, and the concepts newest first under day headings, each
  with who wrote it and when. Connect an agent opens a panel over it.
  Home is gone: the people and their agents are in Settings › Team, with
  Disconnect, roles, and invites; `/dashboard/team` and the other old
  addresses still work. Moving around keeps the screen until the next is
  ready, with no grey placeholders, and a tab you come back to refreshes
  in place.
- Self-hosting is one command with no Docker: `git clone
  https://github.com/laughinghermit/librocat.git && cd librocat &&
  ./librocat`, with only Node and pnpm installed. It builds librocat, runs
  the open-source Convex backend and the site on this machine at
  http://librocat.localhost:3737 (or http://localhost:3737), keeps data in
  `~/.librocat`, and sign-up there needs no emailed code
  ([SELF_HOSTING.md](./SELF_HOSTING.md)). The Docker Compose setup
  (`self-host/`) and its bundled local model are gone: copy a Docker
  install's libraries over with Export and Import, and give Libro a model
  with `AI_GATEWAY_API_KEY`.
- Cursor is now Grok Build, everywhere librocat names it: it adds librocat
  with `grok mcp add --transport http librocat https://librocat.com/mcp`,
  and its desktop app with `~/.cursor/mcp.json` (on Connect). An agent that
  still registers as Cursor shows as Grok Build.
- Each coding agent installs librocat its own native way: Claude Code and
  Codex with their `mcp add` command, Cursor with its "Add to Cursor"
  install link or `~/.cursor/mcp.json`, and Copilot in VS Code with its
  "Install in VS Code" link or `~/.copilot/mcp-config.json`. `npx add-mcp`
  stays for any other agent, every one at once.
- `./librocat pull` signs in to librocat.com in the browser and downloads
  your library for Import on your own librocat. The dashboard's Export also
  accepts an agent's access token.

- Installing librocat is one MCP line:
  `npx add-mcp https://librocat.com/mcp --name librocat -g`, or the agent's
  own (`claude mcp add --transport http --scope user librocat
  https://librocat.com/mcp`, `codex mcp add librocat --url
  https://librocat.com/mcp`). The MCP server serves librocat's three Agent
  Skills itself, through the MCP Skills extension, at
  `skill://<name>/SKILL.md`: Claude, Claude Code, and VS Code load them
  automatically; other agents can add them with
  `npx skills add laughinghermit/librocat`, and the server's instructions
  point them at `skill://librocat-write/SKILL.md` before their first write.
- The Agent Plugin is gone: uninstall it (`/plugin uninstall librocat` in
  Claude Code, or your agent's own way) and add the MCP line instead. The
  skills now live in `skills/` at the repository root; `pnpm run skills`
  replaces `pnpm run plugin`.
- **Approve changes**, a library's switch in Settings › General (Admins
  only, every plan, off by default). While it's on, every new concept,
  edit, and deletion from an agent waits as a change request in Needs you,
  unsearchable, until an Admin approves it on the dashboard; the change's
  page shows who asked, through which agent, each changed field, and the
  body's lines removed and added. `ingest`, `update`, and `delete` then
  return `proposed: true` with the request's `url`; `review_shelf` gains
  `your_requests` (each with its status, and an Admin's reason for a
  rejection); `set_term` and `decide` are refused, and only Admins import.
  A change to a concept that changed since the request is refused, to be
  proposed again. Admins get one email when a request arrives and none was
  waiting (at most daily), and the weekly report counts what's waiting.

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
