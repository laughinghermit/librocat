# The hosted library

librocat.com: the managed knowledge base, and the default way to use
librocat. A remote MCP endpoint on Vercel, backed by Convex. The same code
self-hosts with one command, `./librocat` (SELF_HOSTING.md). The dashboard (Next.js on
Vercel) is the control plane: billing, connected agents, the team,
export/delete, and read-only browsing.

## Stack

| Piece | Service |
|-------|---------|
| Remote MCP endpoint | Next.js route on Vercel (`/mcp`): [mcp-handler](https://github.com/vercel/mcp-handler) 2.x over the official MCP SDK v2 |
| Database + functions + scheduled indexation | Convex |
| Auth | Better Auth on Convex (`@convex-dev/better-auth`): email + password with emailed codes for the dashboard, and the OAuth 2.1 authorization server for the MCP |
| Dashboard + landing | Next.js on Vercel (UI SDK + Tailwind) |
| Billing | Stripe Checkout + a Billing Meter for pay-as-you-go descriptions and tags |
| Automatic indexation and Libro's screens | Vercel AI Gateway: Jev (`typesafe-ai/jev`, typed judgments), the one model. No writing model: the person's agent writes. No embedding model: search goes by words |

## How the remote MCP works

- The endpoint is `https://librocat.com/mcp` (in development
  `http://localhost:3000/mcp`). It speaks stateless Streamable HTTP: the
  2026-07-28 MCP revision natively, and 2025-era clients through the SDK's
  stateless fallback. GET/DELETE session calls answer 405 by design.
- Clients authenticate with OAuth 2.1, the way remote MCP servers such as
  Stripe's, Vercel's, and Resend's do: no header to configure, no token to
  copy. A call without a token gets a 401 whose `WWW-Authenticate` names the
  protected-resource metadata (`/.well-known/oauth-protected-resource/mcp`),
  which names the authorization server (`https://librocat.com/api/auth`).
  The agent registers itself (dynamic client registration), opens the
  browser for the user to sign in and approve it on `/consent`, and comes
  back with a one-hour JWT access token bound to `https://librocat.com/mcp`
  plus a refresh token.
- The route verifies the token against Better Auth's JWKS, registers the
  tool table (`packages/mcp/src/tools.ts`) over a
  Convex backend (`apps/web/src/lib/mcp-backend.ts`), and calls each Convex
  function in `apps/web/convex/mcp.ts` with that same token. Convex checks it
  again (`convex/auth.config.ts`), resolves the workspace from the user it
  names, and checks the agent still holds the user's grant, so a disconnect
  on the dashboard takes effect on the agent's next call.
- Tools: twenty. See
  [mcp-tools.md](./mcp-tools.md). Concept bodies are capped at 16 KB (64 KB
  self-hosted).
- Concepts live in a Convex table with search indexes, and `search` goes by
  words, expanded through the thesaurus, with the catalog record above the
  body: see docs/architecture.md, "Search". Links live in a second
  table, so a concept's `links` and `graph` stay indexed queries. Revisions
  live in a third: every `ingest`, `update` (a move with `new_id` too), and
  automatic indexation appends a full snapshot, so `get_concept` with
  `history: true` is the workspace's commit log, each revision with who
  wrote it and what it changed (`changed`), and any past revision is
  readable (`revision`, with its fields from and to and the body's diff). librocat.com needs no Git repo; export the OKF zip when you
  want the files in one.
- **The catalog index** (`facets`, `facetCounts`; `model.ts` facetsOf and
  reindexConcept): what each concept is filed under (type, status, tags,
  authors, the sources it cites, what supersedes it) and how many concepts
  carry each type and tag, kept as concepts change. `status`, `list`,
  `get_source`'s citations, cataloging's vocabulary, retag, and rename read
  it, so no call reads the whole library: a Convex function may read 16 MiB,
  and a Team library of 15,000 concepts is about 15 MB. The passes that
  look at a whole library (Libro's review, Libro's report, the weed
  report on `review_shelf`, `list` in Markdown, and `files_changed`) read
  at most 5,000 concepts at a
  time (`SCAN`: every Free and Individual library whole), choosing the most
  recently changed, the longest unchanged, or the first by id, and say so on
  a bigger library.
  `migrations:indexCatalog` files libraries from before the index.

### Connecting agents

Installing librocat is one MCP line (README, "Install"). Any MCP client
that speaks remote MCP connects to `https://librocat.com/mcp` and runs the
OAuth sign-in: the four coding agents (Claude Code, Codex, Grok Build, GitHub
Copilot) each add it their own way, the desktop agents take it as a
connector, and `npx add-mcp https://librocat.com/mcp --name librocat -g`
writes that entry into every agent on a machine. The server serves the
Agent Skills itself (docs/mcp-tools.md, "Skills"); for agents that don't
load them from MCP, `npx skills add laughinghermit/librocat -g` copies
them. A self-hosted librocat swaps the URL. An agent
that can only spawn stdio servers reaches the endpoint through mcp-remote.
librocat ships no client of its own: agents, the dashboard, and the e2e
suites are the only callers.

An agent does the library's work without the dashboard: it writes, searches,
reads, keeps sources, works Libro's review shelf with the person, and fills
what `review_shelf` lists as `missing` (the questions no concept answered,
the files no concept cites). An Admin's agent also renames the library,
switches Approve changes, invites people by email (and revokes those
invites), and changes roles, with
`manage_library` (`convex/manage.ts`, the dashboard's own rules), and only
after it showed the person a preview and they said yes (docs/mcp-tools.md,
"Managing the library"). What only the person does stays on the dashboard,
behind their own sign-in: removing people, billing, deleting a library or
the account, and disconnecting agents. An agent's token is refused there
(`identity.ts` personId), so a prompt it read can't do them; the MCP's
instructions give it the dashboard's link to hand the person, and the
knowledge-review skill each page's.

### Auth: OAuth 2.1, one identity for both doors

Better Auth runs inside the Convex deployment (`convex/auth.ts`, installed
locally under `convex/betterAuth` because the OAuth provider adds tables).
The same user signs in to the dashboard and approves agents; a write through
the MCP records both (`revisions.userId`, `revisions.client`). Next.js
proxies `/api/auth/*` to the Convex site (`src/lib/auth-server.ts`) and
serves the discovery documents at the site root (`src/app/.well-known`),
which Vercel's CDN keeps for an hour (`s-maxage`; a deploy purges it), so
an agent connecting runs no function. On Vercel, BotID (Basic, free; Deep
Analysis stays off) checks the posts of the sign-up, sign-in, and
email-code forms (`src/lib/bot-check.ts`, `src/instrumentation-client.ts`):
a bot gets a 403. It needs Vercel's network, so local runs, e2e, and
self-hosted installs skip it, and an agent's OAuth calls are never checked.

- Access tokens: RS256 JWTs, `iss` = `SITE_URL/api/auth`, `aud` =
  `SITE_URL/mcp`, one hour. Refresh tokens rotate on use.
- Code emails (`convex/email.ts` `codeEmail`: sign-up verification, sign-in,
  password reset, change of email): eight digits that last 5 minutes
  (`expiresIn` in `convex/auth.ts`). Each is text and HTML saying the same:
  why it came, the code on its own line, when it expires, what to do if it
  wasn't asked for, and who sent it, with the code first in the subject
  ("12345678 is your librocat verification code") and Reply-To
  support@librocat.com. A bare one-line code mail from a young domain is
  what Outlook files as junk; plain HTML with no images, tracking, or hidden
  links, and a mailbox that answers, are what the app can do about it. The
  screens that wait for a code say to check the junk folder.
- Cleanup (`convex/authCleanup.ts`, daily at 05:30 UTC): expired sessions,
  emailed codes, and tokens are deleted. OAuth clients stay, approved or
  not: an agent may come back with its registration any time. Registering
  needs no sign-in and is never limited, so nobody connecting an agent is
  turned away; past 5,000 registrations in a day, the owner gets a note
  (`LIBROCAT_FUNNEL_EMAIL`).
- Connected agents: Settings › Team lists every agent in the user's
  libraries, theirs and their teammates' (`convex/agents.ts`): its app, its
  person, its library, and when it was last used. An `agents` row is made
  when an agent is approved (the `oauthConsent` trigger in
  `convex/auth.ts`), moves to the library its calls reach, and records its
  use at most hourly. Only its own person can disconnect it, immediately.
- Teams: each person has their own account; an admin shares an invite link
  (`convex/team.ts`, `/invite/[code]`), as many as Team's seats. An
  Admin's agent invites one person by email instead (`manage_library`,
  `convex/manage.ts`): an `invites` row with `email` and `expiresAt`, its
  link emailed from mail@librocat.com, usable only by that address
  (`team.accept` checks the signed-in email), for 7 days, once; the row,
  and the address it holds, is deleted when it's used or expires
  (`manage.expireInvite`). A waiting
  invite holds a seat; a library emails at most 20 a day
  (`limits.ts` limitInvites). The dashboard's share link is a separate row,
  and making a new one leaves emailed invites alone. Settings › Team lists
  the emailed invites waiting (an Admin's: address, role, who sent it, the
  days left) with Revoke, which deletes the row and its address at once
  (`team.revokeEmailInvite`, `manage.ts` revokeInviteIn; the agent's
  `revoke_invite` runs the same). The invite email is one of the service
  emails Resend sends; the privacy page names both.
- Roles, one per person in each library (`members.role`, `convex/membership.ts`
  canWrite): an **Admin** runs it (team, billing, deleting it; the owner is
  always one), an **Editor** (`member`) and their agents change it, and a
  **Reader** and their agents only read it: search, read, export. Every
  change checks the role in Convex, the agent's (`mcp.ts` writerOf, the URL
  fetch before it fetches) and the dashboard's (`requireWritableWorkspace`),
  since an agent's token reaches every public function. Admins set roles in
  Settings › Team, and an invite link says who joins as what (Editors by
  default). Readers take a seat like everyone. An Admin's agent sets a
  role with `manage_library`, under the same rule (`manage.ts` setRoleIn).
- **Approve changes** (`workspaces.approvals`, `convex/changes.ts`; Settings ›
  Library, Admins only, on every plan, off by default): while it's on, every
  agent write that changes a concept (`ingest`, `update`, `delete` through
  the MCP) waits as a change request on Libro's shelf (kinds `add`, `edit`,
  `delete`), unsearchable, until someone who approves approves it on the
  dashboard (`/dashboard/needs/approve/<id>`: who asked through which agent, each
  changed field, the body's line diff). Like a pull request, but simpler:
  - **One request, several changes.** An agent groups related writes with
    `request: {title, message}` and then `request_id`; each change is a
    `proposals` row whose `batch` is a `changeRequests` row (title, the
    agent's message), at most 20 open changes a request (`BATCH_MAX`).
    Without it, a write is its own request, its line written for it
    (`reasonOf`). One open change per person, agent, and concept: the same
    agent writing again replaces it and sends it back for review.
  - **Who approves** (`mayApprove`, one pure rule; `approverRefusal` reads
    the role): Admins; Editors too with "Editors can approve too"
    (`workspaces.editorApprovals`, Settings › Library, off by default,
    `changes.setEditorApprovals`). Nobody approves their own request while
    someone else could: an Editor never, an Admin only as the library's only
    Admin, so a one-Admin library never deadlocks. The same people decide
    Libro's proposals while approvals are on. Agents never approve; an
    Admin's agent may turn Editors' approving off with `manage_library`,
    never on (more approvers loosen the check).
  - **Deciding** (`decideChanges`; `changes.decide` on the dashboard, and
    `libro.decide` for one change as before): approve (each change made then,
    as its agent's revision, the approver as `approvedBy` and the change and
    request as `request` and `batch` on the revision), reject (a reason
    optional), send back (a note required: the request stays open with
    `state: "changes_requested"`, leaves Needs you, and returns to waiting
    when its agent writes again with `request_id`), or withdraw (its own
    agent through `decide`, or its person on the dashboard). Approving a
    request of several is all or nothing.
  - **Out of date**: a change whose concept moved on (its newest revision
    isn't the change's `base`), is gone, or whose new id was taken is marked
    `state: "out_of_date"` (with `conflict`) when someone approves it, and
    when its agent lists `your_requests`; nothing is applied, the agent
    redoes it, and a reviewer may reject it. No three-way merge.
  - **Revert** (`changes.revert`, `revertIn`): an approved change, or every
    change of an approved request, back to the version before it as a new
    revision, through the same rules (applied at once by someone who may
    approve, else filed as a request). Refused when the concept was written
    since (Libro's cataloging aside), and for a deletion, whose revisions go
    with it.
  - **Telling people**: the requester is emailed each decision (approved,
    rejected, sent back; `sendDecision`), unless their report email is off.
    Those who approve get at most one email an hour while requests wait
    (`noticeAt`: `approvalNoticeAt` the last, `approvalNoticeDue` the one
    scheduled), listing how many wait and the newest titles, so no request
    goes unannounced; off with their report email. The weekly report counts
    what's waiting.
  - The full view of a request for a page is `changes.request` (the
    request, what the viewer may do, each change with its fields and its
    body's line diff with the words changed). `set_term` is refused (propose
    a synonym), only Admins import, and sources, `files_changed`, and
    Libro's cataloging are not held. Turning it off leaves open requests on
    the shelf, to be decided. The switch is an Admin's: on the dashboard in
    person (`changes.setApprovals` refuses an agent's token). Their agent
    can turn it on, never off, with `manage_library`, after a preview the
    person said yes to (`manage.ts` setApprovalsIn, the same check):
    approvals guard agents' own writes.
- **A direct write's base**: with approvals off, `update` with `base` (the
  `updated_at` `get_concept` returned) writes nothing and returns a conflict
  when the concept was written since (`updatedAt`, which only writers set).
  Without it, the last write wins.
- What only a person does: an agent's token acts as its person, but names
  its agent (`azp`), and is refused for their account, their libraries
  (create, switch, delete, leave, empty), removing people and the share
  link, billing and pay-as-you-go, and disconnecting agents
  (`convex/identity.ts` personId). An agent tricked by what it read can't
  do any of these. Five Admin changes have an agent's door instead, the
  MCP's `manage_library` (rename, turning Approve changes on, turning
  Editors' approving off, an emailed invite, a role): it checks the Admin role the same way, and changes nothing until
  a second call with `confirm: true`, which its description tells the
  agent to make only after the person said yes to the preview.
- Not built yet: client ID metadata documents (the MCP 2026-07-28
  preference over dynamic registration) wait for `@convex-dev/better-auth`
  to support Better Auth 1.7 (`@better-auth/cimd`).

## The dashboard

Two places, the Library and Settings; agents do the knowledge work, and
the dashboard is where a person reads it and makes the calls only a
person makes (access, billing, approvals).

- **The Library is a file explorer** (docs/design.md, "The explorer";
  the functions are under "The explorer: folders and files"
  below). There is no bar across the window: a side bar runs its height
  (the library selector with librocat's mark at its top, the tree, the
  account and Settings at its foot), and the pane beside it has one
  header row, the same on every screen and holding only what's global:
  the breadcrumb, the search field with **Ask Libro** beside it, centred
  as one unit, and a quiet **Add** (Attach
  files, Save a link, then, apart, Import a library… for who may import)
  last; no page's actions. **Connect** (a panel over
  the page: pick Claude Code, Codex, Grok Build, GitHub Copilot or any
  other agent that uses MCP, and copy its one command or config;
  nothing is remembered) opens from the library's menu, the account's
  menu, Settings › Team's Agents and an empty
  library's button; the header row shows it, green, only until an agent
  has connected (`explorer.tree`'s `agentConnected`). The tree has four
  roots: **Needs you** (its count is what the person decides; opened,
  its kinds A to Z, Change requests, Confirm, Merges, Retire and Waiting
  for your agent, only those with something in them, from `explorer.tree`'s
  `needs.groups` and `needs.agent`: the tree shows groups, the pane
  shows items), **Concepts** (its folders to any depth, then
  the concepts, each A to Z), **Files** (its kinds, then the files, each
  A to Z) and **History**
  (by year, month, week and day: "2026", "December", "Dec 1 – 6", "Dec 2, 2026"; weeks start
  Monday and are clipped to their month; any level narrows the timeline to it, `?from=&to=`). The tree starts closed, four rows, no counts; a
  folder opens and closes on a click, one level at a time (its chevron
  opens it in the tree alone), and landing on a deep address opens just the folders
  above it. What's open stays as the person leaves it while they move
  around, in memory only; the layout's one `explorer.tree` call takes
  the way down to the address (proxy.ts passes it as `x-librocat-path`)
  and paints that path open (at most 12 folders; History's only where
  the address says the zone), so a reload shows the path open, everything
  else closed, and doesn't move. In the tree, a green dot marks a file with something that needs the person and every
  folder above it (`explorer.tree`'s `needs.marks`), and each kind of
  Needs you they decide; a list says it in words in its Needs you column
  ("3 waiting" on a folder, "Move" on a concept, a link to the item:
  `explorer.folder`'s `waits` on each concept). **What needs the person
  is what they decide** (`lib/explorer.ts` `decidesHere`): an Admin,
  an Editor unless the library asks an Admin to approve (or lets Editors
  approve), never a Reader. Someone who decides nothing sees no dot, no
  count and no "N waiting"; what waits for an agent never has a dot (a
  person's note for agents no longer marks its target, since
  2026-12-02). The side bar and
  the pane are two fixed panes across the whole window (the side bar
  17rem, nothing to resize or hide); below 1024px the pane alone, with
  the side bar in a drawer the header row's menu button opens. Settings
  sits in the same shell.
- **One address a place**, and one counted call to open it:

  | Place | Address | Call |
  | --- | --- | --- |
  | Concepts' root, a folder | `/dashboard/concepts`, `/dashboard/folders/<path>` | `explorer.folder` |
  | A concept | `/dashboard/concepts/<id>`: the document alone in the pane, its facts beside the text (`/dashboard/folders/<dir>?open=<id>` goes there) | `dashboard.concept` |
  | Needs you, one kind, an item | `/dashboard/needs`, `?kind=<approve\|merges\|confirm\|retire\|agent>` (one kind; `/needs/<group>` redirects there), `/needs/approve/<request>` and `/needs/merges/<id>` (an item with a diff or a draft to read), `?item=<id>` (any other: its row, brought out) | `explorer.needs`; a change request `changes.request` |
  | Files, a kind, a file | `/dashboard/files`, `/files/<kind>`, `/files/<kind>/<id>` (the file alone in the pane; `/files/all/<id>` when its kind isn't known, and `/files/<kind>?open=<id>` goes there) | `explorer.files`; a file `sources.read` |
  | History, a year, month, week or day | `/dashboard/history`, `?from=<YYYY-MM-DD>&to=<YYYY-MM-DD>&tz=` (the old `?day=` and `/history/<day>` redirect to that day's span) | `explorer.history` |
  | A search | `/dashboard/search?q=` (`&ask=1` asks Libro) | `dashboard.library`, or `dashboard.ask` |

  The tree's roots (`explorer.tree`) are read once a navigation, by the
  layout, and shared with the page. A folder's children in the tree load
  the first time its branch is opened (`explorer.children`, a server
  action; History's years, a year's months, a month's weeks and days are
  `explorer.historyPeriods`, or come with that History screen's own read) and are kept; nothing loads on hover. `/dashboard` shows
  Needs you in place while something waits for the person to decide
  (never for a Reader, nor an Editor who doesn't approve), else Concepts. Addresses from before the explorer (`?tab=`,
  `?shelf=`, `/dashboard/review`, `/dashboard/libro/<id>`,
  `/dashboard/sources/<id>`) redirect (`src/lib/explorer.ts`
  `legacyHref`); the old filter keys are dropped.
- **A folder** is one list: its folders first (a row of two lines: the
  name with how many concepts, then its scope note, or the first titles
  in it), then its concepts (a row of one line), each A to Z, the
  tree's order (`@librocat/core/order`). Name flips A to Z and Z to A
  (`?sort=name-desc`) and Changed newest and oldest (`?sort=newest`,
  `oldest`) for that visit; the tree stays A to Z. There is no filter. The list fits the window: as many rows a page as it holds
  (never fewer than 5; `src/lib/fit.ts`, `paged.tsx`), its page numbers on
  the window's last line. Under it, "Connected to decisions, oncall"
  links the folders its concepts point to most. A row's right-click menu
  is Open, Copy link, Copy id, and on a folder Request a change. A
  folder is its list; it has no Read view (removed 2026-12-02:
  `?view=read` redirects to the folder, and `explorer.folder` still
  takes `bodies` for tabs opened before then). A new library is one
  sentence and its first step.
- **A file opens alone** in the pane, never under its row: a concept, a
  kept file, a change request, a Needs you item, each under a breadcrumb
  that leads back to the folder on the page the person left, with its
  title and its text in a centred block, and its facts beside the text
  from 1280px, under it below that (a concept's folder, tags, links, versions, review date and
  files, each list of several values a row each, the first five then
  "Show all N"; a kept file's kind, size, origin, date and who added it,
  with what cites it in the page): part of the document, never a pane,
  with no toggle. A concept's description is the line under its title;
  its Request a change sits at the end of the title's line, and a kept
  file's Open in browser, Download and Delete under its title. Dates are
  a time for today, otherwise the date, never "Today" or "Yesterday".
- **Needs you: agents and Libro prepare, a person approves.** Each item
  says who works it (`route`, `convex/routing.ts`). What is ready for the
  person (`route: "person"`) and theirs to decide is one flat list,
  ordered by what they are asked to do (change requests, merges,
  Confirm, Retire); `?kind=` narrows it to one kind, all of it, with
  "An Admin approves this" for a member who can't decide. Each row says
  each thing once: Name (the concept's own title), What (the ask in a
  few words, from one table, `NEED_WORDS` in `lib/need-words.ts`, which
  a folder's Needs you column and a concept's notice read too), Where,
  Since, and its one decision with its other answer beside it (`⋯` only
  for two or more); at most one chip, "Out of date", "Yours" or "Libro
  is sure". There is no bulk approval (removed 2026-12-02; `libro.approveAll`
  is kept for tabs opened before then). What an agent does first (`route:
  "agent"`: a question with no answer, a file no concept cites, a concept
  past its review date, a pair to draft a merge for) is its own kind,
  **Waiting for your agent** (`?kind=agent`), not in the person's list
  or count, each row's only action a Dismiss; nobody is asked to copy a prompt to an agent that is
  connected. While none is, a line under the list says so and offers one
  prompt to copy. **Request a change**: on a concept's title line, a
  folder's row menu (one dialog for both), an
  Editor or Admin writes one sentence of what should change
  (`notes.ask`, at most 500 characters, no secrets, counted as a write;
  a Reader can't). The note waits in Waiting for your agent
  (`explorer.needs`' `waiting_for_agent.asks`, in its count and
  `status`'s `libro.for_agents`). The
  next connected agent gets it, with the person's words, from
  `review_shelf`'s `notes` (and `status`'s `libro.notes`), writes the
  change with the ordinary write tools and `for_note`, and the note
  closes: a held change shows as a change request with the note it
  answers (`items[].note`). Its asker or an Admin can dismiss it
  (`notes.dismiss`). A library holds at most 50 open notes; notes are
  kept with the library (`changeNotes`) and deleted with it; a closed one (answered or dismissed) is deleted 90
  days after it closed (`notes.prune`, daily, in batches), and a deleted
  account's notes in libraries that stay keep their sentence without who
  asked ("Someone"). The export doesn't list them (nor the questions and
  dismissals, its kin). An item opens on a page of its own only when there's something
  to read before deciding (a change request, a merge, a replacement:
  `src/lib/location-url.ts` `needHasPage`, which Convex imports too);
  every other kind is decided on its row, and its old page address
  redirects to the row. A change request of several is a folder of its changed files
  in the tree, each marked M, A or D (`openShelf`'s `parts`); the request
  is one page, every change a section of it
  (`/needs/approve/<request>#<change>`; the old
  `/needs/approve/<request>/<change>` redirects there). It shows who
  asked and why, each change as a diff or as proposed, and the buttons the
  reader may press (`can_*` from `changes.request`): Approve, Send back (a
  note is required), Reject, Withdraw, Revert. A concept with a waiting
  edit shows it too (Current | Proposed), and one that exists only as a
  request lists in the Concepts tree (`explorer.tree`'s `needs.marks.adds`).
- **Search, and Ask Libro.** The header row's field, "Search" (Ctrl or
  ⌘ K focuses it; `header-search.tsx`), searches by word on Enter
  (`dashboard.library` with `query`: one call, no credit; the results
  fill the pane under the heading "Search", each with its folder).
  Nothing is called while typing. The "Ask Libro" toggle beside it makes
  the next Enter a question (`dashboard.ask`, one credit; its answer comes
  with the word matches, so it is one request, under the heading
  "Libro's answer"); the empty field then offers the ready questions
  (`lib/ask-entry.ts`). The mode is the person's to press, never guessed
  from the words, and goes back to Search after asking and on any move.
  There is no command palette (removed 2026-12-02). Asked where something is (`kind: "place"`), the page goes there and
  says so in a toast: the
  concept's title (it opens the concept), the passage quoted, "Libro is
  91% sure", and the next likeliest as quiet links, over the other
  matches. A question about the library itself (what changed, what
  waits, where something is, how many) comes back as a list, a place or
  its numbers (`dashboard.ask`'s `kind`, with `understood.line` shown as
  "Libro understood: …"; the browser's `offset` goes with the question so
  days are the person's). No answer says so, and that it's noted for an agent to fill;
  with no credit left or Libro unreachable, one quiet line and the word
  results.
- **History, the audit trail.** Every write to a concept is a numbered
  revision holding the concept whole (its id, its frontmatter, its body),
  with who wrote it (the person, the agent's app, or Libro) and, under
  Approve changes, who approved it. An open concept's facts list its
  versions newest first, each a sentence ("Maya, with Claude Code,
  updated the body and tags. Approved by Omar." and its time where the
  viewer is); a version opens the concept as it was (`?rev=N`) over what
  that version changed from the one before: each changed field from → to,
  and the body's lines removed and added (the same diff as a change
  request's page). The explorer's History is its periods as folders,
  as the tree files them, in the viewer's own days (`tz`, their minutes
  behind UTC, in the address): History's years, a year's months, a
  month's weeks, a week's days, each with its last change (and a week's
  or a day's count, up to 100), and a day's changes, newest first,
  paged (`?from=&to=`; another run of days goes to the period that
  holds it), by when each change was made (`recordedAt`: an import's as
  it came). What
  changed is computed on read from two adjacent revisions
  (`@librocat/core/history`); when the version before is no longer kept
  (each concept keeps its last 100, the library its plan's share), the
  entry says so. Readers see it too; emails only reach an Admin, as in
  `status` (anyone else reads names). Cost: a concept's versions come with
  the concept's own call; History is one call a screen (a period's
  children: one index seek each, and for a week's or a day's row one
  read of at most 101 index entries; a day's changes: an indexed page of
  `revisions` by library), only when opened.
- **Settings**: Library (name, Approve changes and "Editors can approve
  too", export and import, the
  way out), Team (invites, the emailed invites waiting with Revoke,
  members by name with their roles and agents, every
  agent, A to Z by app, with Disconnect for yours), Billing, Account.
  `/dashboard/team` redirects to Settings › Team; `/dashboard/connect`,
  where a new library lands, is three numbered steps (add librocat to
  your agent, with every way the public `/connect` lists; sign in; a
  prompt to try) and whether an agent has connected, with a link to
  Settings › Team.
- **Your picture** (Settings › Account, Picture): Upload and Remove. The
  browser takes a PNG, JPEG, or WebP of 1 MB at most, crops its centred
  square, and scales it to 256×256 as WebP (JPEG where it can't), ~20–40
  KB. Convex keeps it in file storage (`convex/avatars.ts`, table
  `avatars`: the person, the file, when it changed), one per person, and
  refuses anything over 100 KB or not WebP or JPEG; it counts against no
  library. Replacing or removing it deletes the old file, and it goes with
  the account. Our own table, not Better Auth's `user.image`, which a
  person can set to any string from the browser. It is served by the site,
  `GET /api/picture/<userId>?v=<changed>`, only to the person and the
  people who share a library with them (a Convex action checks the
  session; no storage URL leaves Convex); `workspaces.me` and
  `team.overview` carry the address, so it costs no extra call, and the
  browser keeps it an hour, or until `?v` changes (the server checks
  the picture's own header: 256 by 256 pixels at most). Initials stay the fallback
  (the side bar's row and its menu, Settings › Team). Five changes a
  minute; an agent's token can't change it.
- No dashboard page has a `loading.tsx`: a click keeps the screen until
  the next is ready, the clicked link showing a thin bar, so nothing
  flashes grey. Coming back to the tab re-reads the screen in place, at
  most once a minute; nothing polls.

### The dashboard's page tools

The signed-in dashboard hands the person's own browser agent UI SDK's
agent bridge (`src/lib/agent-bridge.ts`, `@ui-sdk/react/agent`): the
tools `snapshot` (every control on the screen, its label in the words
people see, its state and what it takes), `query` and `act` (run steps
through each control's own API), registered with the browser through
WebMCP (`document.modelContext.registerTool`). ChatGPT's built-in browser
offers WebMCP today (its "site tools"); in a browser without it the
dashboard loads none of this (`components/agent-bridge.tsx` checks first,
then imports the bridge, about 20 kB gzipped, as a separate file only
those browsers fetch; the dashboard's own pages grow about 3 kB gzipped
for the controls' labels). It's only on `/dashboard`: not on the landing,
the sign-in screens, `/consent` (an OAuth approval stays a person's), or
the legal pages. The `drive-dashboard` skill teaches an agent to use it.

Nothing is sent anywhere for it. No model runs on librocat's servers for
it, it makes no Convex call and no request of its own, and no analytics
event carries what it reads: the tools run in the page, as the signed-in
person, on what the page shows, and what they do goes through the same
server actions and permission checks as the person's clicks. The bridge
grants nothing the person's role lacks.

Every control carries an id from `src/lib/agent-policy.ts` (`agentMark`),
in one of two tiers (the unit tests list them all). Every control is the
agent's to drive (owner decision, 2026-12-01); none changes anything
without the person:

- **Free**: reading and moving around. The explorer's tree (its roots,
  folders and kinds are links; opening a branch, showing the tree on a
  narrow window), a list's rows, a column heading that sorts, a row's
  menu (Open, Copy link, Copy id, a folder's Request a change), pages,
  the breadcrumb, a file's Details, the search field (filling it, and
  the search pair's own `submit`, the Enter the bridge can't press:
  a word search), Settings' tabs, "Show all", the library selector,
  Connect (wherever it opens) and its copy buttons, opening Request a
  change (its Send asks), typing in a
  form's field (it saves nothing), and the Reload a tab left open over a
  new version offers.
- **Ask first**: anything that changes something. The step waits while
  the page asks the person, in UI SDK's own "needs a person" mark
  (`data-agent-confirm`) and our one dialog, "Your agent wants to …",
  Allow or Don't allow; the dialog is kept from the agent
  (`data-agent-hidden`), so it can't answer, and nothing is remembered
  from one step to the next. Needs you's decisions (one, or a change
  request's Approve and Reject on its row), a change request's
  Approve, Send back, Reject, Withdraw and Revert, Ask Libro (the search
  pair's `submit` in Libro's mode, `library.ask`, and the press of "Get
  Libro's answer", `library.answer`: each spends a credit and asks with the
  same sentence; filling the field stays free), the library's name, Approve changes, Editors can approve too, Add,
  Import, Export, the invite link and who it's for, a member's role, your
  name, Libro's review by email, pay-as-you-go; and deleting your account,
  deleting, emptying or leaving a library, removing a member,
  disconnecting an agent, turning the invite link off, revoking an
  emailed invite, creating a
  library, plans, seats, checkout, the billing portal and its cap, and
  signing out. A control with a confirmation of its own (`ConfirmButton`'s
  dialog) keeps it: the agent's ask opens it, and the dialog is
  `data-agent-hidden`, so the person confirms it themselves.

One Undo for what the agent did, only where it truly goes back with
nothing new on the server (`agent.subscribe`, UI SDK's "Undo the Agent's
Changes" kept to these controls): a form's field the agent filled shows
"Filled in by your agent" with Undo, which puts the text back before
anything is saved; an allowed switch shows "Changed by your agent" with
Undo, which sets it back through the same save. A decision (Approve,
Dismiss, Delete) is a server write with no way back in the page, so it
gets no Undo; the person allowed it first. `undoSource("agent")` isn't
used as is: it would also put back the search, a list's order and the
tree, which are moving around, not changes.

How the page reads to the agent, from UI SDK's own parts: every list's
rows are `role="row"`, so a row's buttons (Approve, Dismiss) carry the
row's text and stay told apart (`{ ref: "<row text>", action: "press",
args: ["Dismiss"] }`); the tree is UI SDK's Tree and the pager its
Pagination, so `query` lists a branch's items and `act` looks through
the other pages for a row; the rows' one right-click menu is named
"Row menu" (its content stays in the page, hidden, while closed); the
search pair is a primitive of ours (`ui/search-bar.tsx`, agent key
`submit`). WebMCP's tool hints
come from UI SDK (`snapshot` read-only, all three untrusted content,
`act` consequential). Not used: `stageChanges` (an agent's browser
reaches only `snapshot`, `query` and `act`, so trying a suggestion would
need a keep-or-revert control of its own; filling the real field with
its Undo does the same), `createHistory` (the targeted Undo above), and
running the model on librocat's servers (there is no web chat: the
agent is the person's).

Anything without an id, or with one not on the lists, is refused
(default-deny: an unlabelled control is a bug, not a permission), and an
ask id is checked again in the `allow`
`registerTools` takes. The invite link itself is `data-agent-hidden`: the
agent can ask for a new one but never reads it, and it is in no
`snapshot`, `act` result or change event. Password and one-time-code
fields are on the sign-in screens, where the bridge isn't. A person's own clicks and
typing never pass through the policy. `browser/agent-bridge.e2e.ts` gives
Chromium a stand-in `document.modelContext` and drives the tools as a
browser agent would.

## Automatic cataloging and the monthly allowance

What librocat does when an agent leaves a catalog record blank. librocat
composes no text of its own: the agent writes (the librocat-write skill asks
it to), and what it leaves blank, librocat fills only by selecting. After an
`ingest` or `update` that leaves a concept **without a description or
without tags**, a
scheduled Convex action (`convex/indexation.ts`) catalogs it:

1. It reserves one **index credit** in a mutation (atomic).
2. **Code** builds the candidates: up to eight prose sentences from the body
   (5 to 40 words each) for the description, and up to 40 tags from the
   library's vocabulary (tags used on the concept's shelf first, then the
   rest, then the thesaurus's unused preferred tags). Each tag carries its
   scope note and up to three titles already filed under it, the shelf list
   a cataloger checks before choosing a heading.
3. **Jev** (`typesafe-ai/jev` through the AI Gateway's TypeSafe-compatible
   `/typesafe/v1/systemone`, the same request and reply as TypeSafe's own
   API; override with `LIBROCAT_EVAL_MODEL`) answers typed questions in one
   request: which candidate sentence works as the description (or none; the
   likeliest sentence is taken when Jev puts 0.7 or more on the sentences
   together, `1 - p(none)`), and
   one yes/no per candidate tag, judged against its scope note and shelf
   list. Jev selects; it never writes text, so a transcribed description
   cannot invent a fact. Its input costs $0.042 per million tokens and its
   output is free, a small fraction of a generative call; each call's real
   cost is in the log line below.
4. It writes only what the writer left blank, files under the most specific
   tag (a broader tag goes when a narrower one is there, Cutter's rule of
   specific entry), records how in `cataloged` (`description: transcribed`,
   `tags: selected`, `by`, `at`), and stamps `indexed_at`. What Jev can't
   pick stays blank for the agent, and the credit is refunded: when nothing
   could be filled, or there is no Jev. The log line
   `{"indexation":{"jev":…}}` records the call and its cost.
5. A concept Libro couldn't catalog **waits** (`catalogWaiting`): when Jev
   couldn't be asked (down, or slow; its credit is refunded), or no credit
   was left. A daily job (`resumeWaiting`, 04:30 UTC) tries again, each
   spending its credit as above, as far as the library's credits reach
   (`creditsLeft`: what's left of the month's, then pay-as-you-go to its
   cap), up to 50 a library a day, a library's two half a second apart; a
   library with none waits, for free, until they renew. One Jev answered
   but found nothing to pick for isn't asked again, and one its writer
   fills stops waiting.

Every Jev request asks the gateway for zero data retention, from TypeSafe
only (`providerOptions.gateway`: `zeroDataRetention: true`,
`only: ["typesafe-ai"]`, convex/jev.ts; no extra cost on Vercel Pro). The
gateway keeps no prompt or output, and TypeSafe's ZDR terms with it keep
neither past answering, except where the law requires. Without the `only`,
the gateway may route Jev through DigitalOcean, a passthrough with no ZDR.
With no ZDR route up, the request fails (400) and the caller retries later:
a concept's credit is refunded and it waits for the daily job, as a file
read does. A 429 (busy) or 529 (overloaded) is tried again in the same call,
at most three tries, waiting as `retry-after` says or 0.5 s then 1 s, never
more than 8 s (`retryDelay` in convex/jev.ts); past that the screens fail
open as above. Each reply's `model` is logged (`{"jev":{"model":…}}`), the
version that answered as the reply names it.

Jev is asked by its alias (`typesafe-ai/jev`, the newest Jev), so a new
version answers with no change here. To pin one, set `LIBROCAT_EVAL_MODEL`
on the Convex deployment to the versioned model the gateway lists, and run
`probe:judge` before and after a change: the thresholds were set on one
version's answers.

Credits per calendar month (UTC): Free 200, Individual 500, Team 2,500
(`INDEX_CREDITS` in `convex/model.ts`). Past the included credits, a paid
workspace continues only when it turned **pay-as-you-go** on in Billing:
$0.01 per extra credit (`INDEX_CREDIT_OVERAGE_CENTS`), reported to a Stripe
Billing Meter once the work it paid for is done, up to the library's
monthly cap. The cap is $10 unless its admins set another, in whole dollars
from $1 to $1,000 (`PAY_AS_YOU_GO_CAP_CENTS`). The admins get an email at
80% of the cap and at the cap (`convex/billing.ts`), each once a month, and
again after a change to the cap. Past the cap, or without pay-as-you-go,
cataloging waits until credits renew, and the daily job goes on with it. While a payment is overdue (Stripe's
`past_due`: the plan stays on while Stripe retries the card),
pay-as-you-go waits too (`payAsYouGoOn`), and Billing says so, until
Stripe collects. Only a library's admins change
pay-as-you-go and its cap. `status` reports `index_credits` (`included`,
`used`, `remaining`, `overage`, `pay_as_you_go`, `overage_cents`,
`cap_cents`, `period`); Settings › Billing shows them as "Libro catalogs
concepts and reads your files", and on a paid plan has the switch (a row
under Pay-as-you-go), the month's spend as a meter against the
cap, and the cap in dollars. Agents that already catalog fully (the
librocat-write skill) spend nothing, and so does a file an agent attaches; a
file a person adds is read for credits (`convex/fileCatalog.ts`).

Env on the Convex deployment: `AI_GATEWAY_API_KEY`, optional
`AI_GATEWAY_API_KEY_FREE`, `LIBROCAT_EVAL_MODEL`, `LIBROCAT_AI_GATEWAY_URL`.
That is librocat.com's pipeline, and its users don't choose the model. A
self-hosted librocat brings its own System One (`convex/ai.ts`;
SELF_HOSTING.md, "Models"): Jev through the gateway or from TypeSafe's own
API (`TYPESAFE_API_KEY`), an open-source one on a server that speaks
TypeSafe's API (`LIBROCAT_JEV_URL`), or none. An LLM doesn't stand in for
it; without one, cataloging and Jev's screens are off, and search works the
same. `npx convex run probe:models` checks it on any deployment: what runs
it, and one small call; `probe:judge` scores it on librocat's own
questions.

## Libro, the library cat

librocat's librarian is a library cat named Libro. Libro is library rules
and one model, Jev: the checks of a whole library that an agent can't do
alone, run unattended. Libro fills in a description and tags an agent left
out (automatic indexation, above), and proposes everything else: it puts
what it finds on a review shelf, nothing there changes until a person
approves it, and every change is a new revision. The person's own agent
works the shelf with them, through the MCP tools `review_shelf`,
`propose`, and `decide` (docs/mcp-tools.md; the knowledge-review skill says
how). Libro is the same on every plan, and self-hosted:

- **Automatic cataloging** (the monthly allowance, above): Libro selects a missing
  description or tags after `ingest`/`update`.
- **Source watch** (paid plans, `convex/fetching.ts`): in the weekly review,
  Libro fetches again the kept source pages that concepts cite (up to 50,
  each at most once a week). A page whose text changed replaces its copy,
  and Jev judges whether the change matters: one request a page, with what
  changed (the paragraphs that went and came, a few hundred characters a
  side) and the catalog record (title, description) of up to 20 citing
  concepts. Only those it judges affected (60% sure or more) come up for
  review, with a `stale` proposal naming the page; the others stay as they
  are. When Jev can't be asked (an outage, or a self-hosted librocat with no
  Jev), every citing concept comes up, as before, and so does any past the
  first 20. The log line `sourceWatch` counts the pages checked, changed,
  and failed, the concepts put up for review or judged unaffected, and the
  pages that fell back. The reading list, the kept
  sources no concept cites yet, is in Libro's report (docs/mcp-tools.md,
  "Sources: attach documents and pictures, then catalog them").
- **Attached files** (`convex/attachments.ts`, every plan): a document or a
  picture attached on the dashboard, or by an agent through `add_source`, goes
  straight to Convex file storage (an upload URL; never through the MCP
  route). librocat keeps text and pictures only: audio, video, and other
  files are refused before the upload (`accepted` and `refusal` in
  `@librocat/core/sources`, checked again in `convex/sources.ts`). A Node action
  reads its text where code can (unpdf for PDF, and `convex/officeText.ts`
  for Word and OpenDocument text with their headings as `#` and lists as `-`,
  spreadsheets as CSV, slides with their notes, RTF, and EPUB) and splits it
  into parts of about a page. A picture is kept as a part of its own, for
  the dashboard and `get_source` to show; pictures other than PNG and JPEG
  (HEIC, WebP, GIF, AVIF, TIFF, SVG) get a JPEG copy (`convex/pictures.ts`:
  sharp, an external package in `convex.json`, and heic-convert).
  `npx convex run --prod fileProbe:run` checks the pictures and the office
  documents. An agent's attaching doesn't count toward descriptions and tags; a file a person
  adds costs one a read, about three pages, as Libro reads it end to end (convex/fileCatalog.ts: its description and tags, and the
  concepts it changes, which come up as Outdated). A stored file nothing holds
  (an upload never attached, a picture whose conversion stopped) is deleted
  after a day (`sources.pruneUnattached`, daily at 05:00 UTC;
  `migrations:pruneUnattached` sweeps older ones once). Search returns the
  matching sources after the concepts: a part by its words (`sourceParts`),
  and a source by its stemmed title (`sources.titleStem`), so a picture or a
  scanned PDF is found by its title and by the concepts written about it.
  No model reads a file, and deleting a source deletes its file.
  A kept file isn't shown inside librocat: its page says what it is,
  where it's from and what cites it, and "Open in browser" opens a new
  tab: a saved page's own address; else the
  stored file by its file link with `?inline=1`, which `files.ts` serves
  inline only when its stored type can't script (a PDF, a PNG, JPEG, WebP
  or GIF, or text, always as `text/plain`), with `nosniff`, a
  `Content-Security-Policy` of `default-src 'none'` (sandboxed but for a
  PDF, which the browser's viewer draws), `no-store` and no referrer;
  HTML, SVG, office files and anything unknown only download. A source
  with text and no file gets a text link (`text_<id>`, up to 2 MB) served
  the same way. Each counts against the library's file transfer, as a
  download does. Its address is `/dashboard/files/<kind>/<id>`.
- **The review shelf** (`convex/libro.ts`, table `proposals`): once a week
  (cron, Monday 07:00 UTC, 200 libraries a run, each review a little
  apart), Libro reads
  the library and files proposals: *supersede* (two concepts with the same
  title, or the same name on two shelves; the older is superseded by the
  newer), *retire* (a stable concept that already carries `superseded_by`,
  or one never read in 90 days), *merge tag* (two spellings of one tag; the
  rarer becomes a `use_for` of the common one in the thesaurus). Libro
  proposes, the user disposes: Approve applies the change as a revision by
  the proposal's author (`by: "libro"`, or the agent that filed it),
  Dismiss files it away for good (one proposal per kind,
  subject, target, ever). `status` reports `review_shelf`, the open count.
  *Past its date*: a live concept whose OKF `stale_after` has passed. **Still
  true** records the person's check (OKF `verified`, `human:<id>`) and moves
  the date 90 days ahead; **Retire** deprecates it. The date is part of the
  proposal's key, so a concept comes back when its new date passes.
  Every plan gets this mechanical pass; it calls no model. On Free the
  weekly pass runs when something was written since the last one, and
  monthly while the library sits idle, so an idle library costs nothing.
- **What Jev does, and what it leaves to the agent.** Jev takes work that
  runs unattended (the review, crons, the source watch), that is a bounded
  judgment (a probability or a choice, never new text), and that is capped
  per run or metered. The person's own agent does the writing, the reading
  of files, the reasoning in several steps, the talking with the person,
  and the judgments made at write time (`possible_duplicates` on `ingest`),
  at no cost to librocat. There is no Jev call per search or per write;
  Ask Libro (below) is one request per question asked, for a credit.
- **Jev's screens, every plan**, after every review, when the deployment
  has Jev (`AI_GATEWAY_API_KEY`). No generative model; a fraction of a cent
  a run.
  - **Pairs** (`libro.pairsScreen`): code pairs concepts on one shelf that
    share two or more tags or most of a title, and each concept written
    since the last review (up to 50, newest first) with its 5 nearest by
    words on any shelf (the catalog index, stemmed and through the
    thesaurus). Jev judges up to 20 pairs ("the same subject?") in one
    request. Pairs it confirms go on the shelf as supersede proposals,
    older by newer. It compares within shelves each time and skips a pair
    already proposed, so a same-shelf pair Jev missed waits for the next
    review; a pair by words comes back when either concept changes.
  - **Review dates** (`libro.datesScreen`): up to 20 concepts changed since
    it last looked, none already suggested or with an open supersede, merge,
    or deprecate. A date one writes out that hasn't come yet (ISO, "October
    15, 2026", "Q4 2026") is read by code: the review is the day after it.
    For the rest, one Jev request with four yes/no questions each, a
    schedule (30 days), a price (90), a version (90), an owner (182); the
    soonest kind at 80% or more sets the date. The *Review date* proposal
    says why ("States a price (Libro is 92% sure). Check it again by Jan 19,
    2027?"): set it, change the date first, or dismiss it.
  - **Synonyms by meaning** (`libro.synonymsScreen`): the mechanical pass
    folds spellings of one tag; this finds tags that mean one thing under
    other words (`k8s`, `kubernetes`). Code pairs the tags of live concepts
    that two or more concepts carry together, or whose words share a stem,
    leaving out what the thesaurus settles (a use-for term, two preferred
    tags, a pair related there) and pairs proposed before. Jev reads up to
    20 pairs, each tag with a few titles of the concepts that carry it, in
    one request ("the same meaning in this library?"), and a pair it is 85%
    sure of goes on the shelf as *merge tag*: the rarer tag under the more
    used one (or under the preferred one). Approving files it as a
    `use_for` in the thesaurus and retags the library, so search finds
    either word.
  - **Coverage** (in `libro.pairsScreen`): for up to 5 pairs Jev is 95%
    sure of, a second request checks each part of the older concept
    against the newer one's text (`draftParts`). A pair whose least-covered
    part is at 90% or more is marked `sure` and goes to the person as a
    plain supersede; the rest go to an agent to draft a merge.
  - **See also** (`libro.relatedScreen`): concepts changed since the last
    review (up to 20), each with its 3 nearest by words, leaving out pairs
    already linked, related, or proposed. Jev judges up to 20 pairs in one
    request ("distinct subjects a reader of one would want next?"); at 80%
    a `related` proposal is filed, `sure` at 90%.
  - **Shelving** (`libro.shelveScreen`, libraries with two or more named
    shelves): up to 20 concepts on no shelf, changed since the last review.
    Jev picks one of up to 50 shelves (each named with three titles) or
    none, in one request; at 80% a `shelve` proposal is filed, `sure` at
    90%.
  - **Sure:** each judgment that clears a higher bar is marked `sure`
    (synonyms 95%, review dates 90% or written out, merges 90% support),
    and its row in Needs you says "Libro is sure"; each is still approved
    on its own row (the dashboard's bulk approval was removed 2026-12-02;
    `libro.approveAll` stays for tabs opened before then). Nothing is
    applied without a person.
  - **Failures:** when a call fails, nothing is marked done, and the next
    review retries.
  - **Checking the live model:** `npx convex run --prod probe:models`.
- **The person's agent works the shelf** (`convex/mcp.ts`): `review_shelf`
  lists the open proposals, with the weeding report, kept a day while the
  library is unchanged (table `weedings`); `propose` files a `merge` (with a draft of the
  target: every fact and link from both, nothing invented), `supersede`,
  `deprecate`, or `synonym`, `by: "agent"`, with the person and the agent
  as a revision names them; and `decide` approves, dismisses, or verifies
  one, on the person's say-so. A merge rewrites the target with the draft
  and supersedes the subject, and closes a screen's supersede of the same
  pair. A merge draft is agent-written, so Jev checks it against its two
  source concepts (`libro.checkDraft`) and the shelf shows the result:
  "The draft matches its sources (95%).", or a warning to read both first
  when it is under 80 %.
- **Who works each item** (`convex/routing.ts`, pure): `routeOf` sends a
  `stale` concept and a supersede Libro isn't sure of to an agent, with
  the shelf's questions and files no concept cites; everything else is
  the person's. `status.libro` counts them (`for_agents`, `for_person`,
  `done_this_week`), and the knowledge-review skill tells a connected agent to
  work the agent items unasked when its task allows (`review_shelf` with
  `route: "agent"` and `take: true`, a claim that lapses after an hour)
  and leave the results for the person. An item decided through an agent
  records which (`done_by`). While an agent's merge of a pair waits, the
  pair's supersede is hidden; dismissing the merge brings it back.
- **For the dashboard:** `dashboard.library` with `kinds: "all"` returns
  the new kinds (`related`, `shelve`; older tabs never see them), each
  item's `shelf`, `route`, `group`, `sure`, `done_by`, a `shelf_needs`
  count per shelf, and `source_counts` (kept sources by kind, a counter
  kept in step; `migrations:countSourceKinds` fills it for older
  libraries).

## The reference desk and Libro's report

**Ask Libro** (`convex/ask.ts`; MCP `ask`, `dashboard.ask`). One question,
one Jev request:

- **Candidates:** word search (as `search`) finds up to 8 live concepts,
  plus the ready-reference answer. Code cuts each body into blocks
  (paragraphs, a heading with its paragraph, at most 600 characters) and
  keeps the 3 that share most of the question's words.
- **The judgment:** for each concept, "does it answer the question?", and
  one choice of the passage that does (or none). At 70% it is the answer,
  with its passage ("Libro is 92% sure"); 30% to 70% is a maybe; under 30%
  nothing. Thresholds held by the judge's `ask` cases (`probe:judge`).
- **Cost:** one Libro credit, taken from at most half the month's included
  credits, then pay-as-you-go where the plan has it (as a file read is).
  Free: the same question (its content words) answered in the last 30 days
  whose concept hasn't changed (`reused: true`), and one that looks like it
  carries a secret (word results only, nothing kept). With no credit left, or Jev down (the credit comes back),
  the word results come back with a `fallback`.
- **Kept:** in the ready-reference file, with Libro's answer (`libro`: the
  concept, its probability, the passage). A question Libro couldn't answer
  counts as unanswered, so it waits in Needs you for an agent.

**The librarian's desk** (`convex/librarian.ts`). "Libro reports and
points, your agent reads and writes, you approve." The same request also
asks what the question wants of Libro, so a question about the library
itself is answered from its records, by code, never by a model's words:

| Intent | Asks | Answered from |
|--------|------|---------------|
| `content` | what the concepts say | Ask, as above |
| `needs` | what waits: changes to approve, likely duplicates, to retire or confirm, past their review date, questions and files waiting for an agent (`group`) | the open shelf, this week's questions, files no concept cites (`libro.ts openShelf`, `dashboard.ts agentWork`) |
| `changed` | what changed, by whom (`person`, `agent`), when, where, of what kind | revisions in the range, newest first, at most 200 read (`model.ts historyRows`) |
| `where` | where a described concept or folder is | the concept or folder it means, else the word hits |
| `shelf_for` | which shelf a described thing goes on | the shelving Choice (`libro.ts shelveCriteria`) over the top folders |
| `stats` | the library's or a folder's numbers | counts already kept (`statusOf`, folders), and the period's revisions |
| `who` | who wrote a concept, or in a folder | its revisions (who and which agent), or the folder's changes |
| `none` | something no knowledge base answers (`answerable`'s no, never an option) | a plain hint; nothing kept |

- **One request, every question** (TypeSafe's fan-out), classified
  hierarchically: `library` decides first (a two-option Choice: would
  Libro look in the library's log and queue, or in what its concepts
  say?); `report` picks among the six reports only, its premise stated
  ("Assume the question asks for a report about the knowledge base's own
  records…"), each option with what it isn't and one example, and no
  "content" or "none" to grab; `locates` (a yes/no: does it ask where in
  the library something is kept, or goes?); `answerable` (a yes/no: could
  any team's knowledge base answer it?) composes `none`. Then a Choice per fill over
  candidates code supplies, each with an explicit `unspecified` first:
  `person` (members with a name, never an email; "me"; someone not in
  the library), `agent` (those connected), `when` (today, yesterday,
  this week, last week, this month, the last 30 days; weeks start
  Monday, in the asker's time zone, `offset`), `shelf` (the top folders
  and the folders the word hits sit in), `type`, `group`; `target` with
  `target_stated` (does the question name one at all?, TypeSafe's
  function-calling `stated`); `shelf_for`.
- **The bars:** a report when `library`'s log is at 60% or more and the
  report at 60% or more, or, for `where` and `shelf_for`, the report at
  60% and `locates` at 70% (TypeSafe's yes) whatever `library` says:
  "where is the rollback runbook?" names a place even though a concept
  could say how; a fill at 50% or more, else "any"; a target at
  50% with `target_stated` at 50%. `none` when `answerable` is under 30%,
  `library` under 60%, and no concept answers. Anything else is Ask's
  answer, as before. The judge holds them: its `librarian` cases (27,
  tuned on), `librarian: held out` (8, written after tuning, never
  tuned on), and `librarian: nested library` (6, on a library nested like
  the demo's); `probe:judge '{"only":"desk"}'` runs just those. On a dev
  deployment (`LIBROCAT_E2E=1`), `probe:desk '{"workspaceId": …,
  "question": …}'` shows one real ask's every answer and what code made
  of them, with titles and paths only.
- **The reply:** `kind` (`answer`, `list`, `place`, `stats`, `none`) and
  `understood` (`{ intent, probability, person?, agent?, when?, shelf?,
  type?, group?, line }`, "changes by Maya, last week"), so the person
  sees a misread. A `list` is `{ title, rows, total, more?, link, to }`,
  each row `{ id | path | source, title, dir, updatedAt, by, client,
  why?, link }`; a `place` `{ id | path, title, dir, link, to }`; `stats`
  `{ title, facts: [{ label, value, link? }] }`; `none` a `hint`. `link`
  is the explorer's address (`src/lib/location-url.ts`), `to` the same
  place as data; over MCP each is absolute. Ask's own fields stay, empty
  but for `answer`, the concept that answers the question when one does
  (70% or more, from the same request), so a tab from before reads it.
- **Cost:** the same one credit, one Jev request, one counted call (its
  reads past 256 KB count, `metered.ts readsCounted`). A question nothing
  matches now costs that credit too: only the request can tell it's about
  the library. A report is not filed in the ready-reference file.

**Show in the dashboard** (`convex/show.ts`; MCP `show`). An agent asked
"where is …?" finds it (`search`, `ask`), tells the person, and calls
`show` with one place (`id`, `dir`, `source`, `needs`, `history`, `query`).
It returns the place's `url`, always, and leaves a pointer: one `shown` row
per person per library, overwritten by the next call, for 10 minutes, only
ever for the token's own person. The dashboard reads it with what it
already loads (`workspaces.me`'s `workspace.shown`, read on each page),
and asks once when the tab comes back into view (`show.pendingNow`, a
small query, at most once every 10 seconds); it goes there, says "<agent>
showed you this", and clears it (`show.consumeShown`). Nothing polls. The row goes with the library and
with the person.

**The ready-reference file** (`convex/reference.ts`). Every MCP `search` is
a question put to the library, so `search` files it in the same mutation
that answers it (`mcp.ts searchWords`), with no model call:

- **What is kept:** the query (capped at 300 characters), how many results
  it found and the first five ids, and who asked (the person and the
  agent).
- **The answer:** the first of those results the same asker opens within
  ten minutes (`get_concept`).
- **Secrets:** a query that looks like it carries one is never kept.
- **Retention:** questions are kept 90 days (a daily cron prunes them) and
  go with the index when it is deleted.

How questions are grouped and counted:

- **One question, its content words.** A question's key is its content
  words, lowercased, plurals dropped, deduplicated, and sorted
  (`foldQuestion`), so "rotate the Stripe keys" and "Stripe key: rotate"
  are one question. A rewording in other words is a new question. No model
  groups questions, and none judges a search.
- **Unanswered** means it found nothing, or Libro found no answer in what
  it found.

What it gives back:

- **Ready reference:** a question asked again (the same content words) gets
  the concept that answered it before as the first hit, marked
  `ready_reference: true`.
- **The reference desk:** the questions split into "Asked most" (and what
  answered each) and "No answer yet": what agents looked for and the
  collection doesn't have, what to write down next. Libro's report carries
  the week's.

**Libro's report** (`convex/report.ts`):

- **What it covers:** what arrived and changed this week, what is past its
  review date, what waits on the review shelf, what agents read, and the
  questions that found no answer.
- **When it comes:** by email (Resend) at 08:00 UTC, an hour after Libro's
  review: every Monday on paid plans and on a self-hosted librocat, and on
  the month's first Monday on Free; its link opens the dashboard's Needs you,
  where what needs a decision is live, ordered by what is asked.
- **In Needs you, from the same questions:** what agents couldn't find (the
  report's "No answer yet") and files waiting (sources added in the last 30
  days no concept cites) wait for an agent, under the one line "N waiting
  for your agent"; each has a Dismiss that holds until it is asked again
  or the source changes (`convex/dashboard.ts`).
- **Who gets the email:** admins by default. Each member turns it on or off
  in Account (the menu under their email).
- **Unsubscribing:** every email carries a one-click unsubscribe (RFC 8058
  `List-Unsubscribe`) that needs no sign-in: `/api/unsubscribe`, with an
  HMAC of the member's id signed with `BETTER_AUTH_SECRET`. Opening the
  link only asks, with a button, since mail scanners open links too; the
  button and the mail client's one-click POST.
- **Empty libraries** get no email.

## The weekly funnel

Every Monday at 09:00 UTC, `convex/funnel.ts` emails the owner how far
people got, to `LIBROCAT_FUNNEL_EMAIL` (one address, or several separated by
commas; unset, nothing is sent). It reads what librocat already records,
and one count of its own: the files librocat refused, by kind alone.

- **The last 7 days:** sign-ups (and those who never entered their emailed
  code), agents connected (by app: the name each agent registered with,
  matched to an app librocat knows, else "other"; never the name itself),
  concepts written, searches, paying libraries (by plan, and by which agents
  their members connected: coding agents, desktop agents, or other, so the
  marketing can follow the agents that pay; one library can count in more
  than one), and files refused (audio, video, or other; `refusals` in the schema, one row
  per refusal with no name, library, or person). That last line says whether
  people want recordings kept. Page views, a few named events (sign-ups,
  agents approved, files attached, install commands copied, checkouts
  started), and page speed are in Vercel Web Analytics and Speed Insights,
  by route and with no content; the email links to them.
- **The funnel** of the people who signed up the week before, each with a
  full first week: signed up (verified their email), connected an agent
  (approved one), wrote a concept (one was written for them), and came back
  (wrote or searched on a later day). The email names the step that lost
  the most people, which is the one to work on first.

`npx convex run --prod funnel:preview` returns the numbers without sending;
`funnel:send` sends now.

## Projects are shelves, not libraries

One workspace is one library: one thesaurus, one graph, one weeding report,
one review shelf for Libro. Projects live on **shelves**, the leading
directory of the concept id (`acme/…`, `billing/…`). `search` and `list`
take `shelf` to scope a read to one project; an agent working in that
project reads its shelf first and the whole library second, so a decision
made in one project is still found from another. Every shelf gets a finding
aid. Make a second library only when access must differ (a client under
NDA, personal vs employer), never to get a per-project view.

## The explorer: folders and files

The dashboard's Library reads like a file explorer: a search bar, and four
roots. **Needs you** (what the person decides, in one list, its kinds in
the tree, and what waits for an agent as a kind of its own), **Concepts** (folders and files), **Files** (the kept files,
by kind), and **History** (years, months, weeks and days as folders, a
day holding its changes). A folder is a concept id's part before a `/`, at
any depth; a file is a concept, and opening it shows its content
(`dashboard.concept`). Concepts at the root are files in no folder.

Three derived things keep each screen a bounded read (`convex/folders.ts`):
the `folders` table (each folder's `count` directly in it, `total` beneath
it, `updatedAt`), each concept's `dir` (a folder's own concepts page by the
`by_workspace_dir_updated` and `by_workspace_dir_cid` indexes, never reading
what's beneath), and `folderLinks` (how many concepts in folder `from` link
to, or name as `related`, one in folder `to`, counted at each concept's own
folder; each concept and target once; pairs within a folder and the root's
count nowhere). Writes, renames and deletes keep them in step (shelves.ts
`moveShelves` moves the folders; model.ts `reindexConcept` the pairs); an
emptied library drops them; `folders:rebuildFolders` builds one library's
again and marks it `foldersBuilt`, and `migrations:backfillFolders` does
every library not yet built (the CLI runs it after each deploy). A library
not yet built reads a folder from its ids instead (at most 1,000 beneath
it) and its top folders from `shelves`.

`convex/explorer.ts`, each one counted call, membership-checked, a Reader
allowed:

- `tree()`: the four roots' counts (`needs.count`, `concepts.total`,
  `unfiled`, the top folders, `files.kinds`), with the person's role and
  `decides`, Approve changes, `agentConnected`, `status`, `room`,
  `maxFileBytes`, `canSaveLinks`.
- `folder({ path, cursor?, order?, limit?, waiting? })`: the crumbs, its
  folders (all, up to 200, A to Z), a page of its own concepts (`order`:
  `title` A to Z by the stored `titleKey`, the site's default, or
  `title-desc`, `newest`, `oldest`, or by id; newest when absent, for
  tabs from before 2026-12-03; at most 100), the folders it's `connected` to, and `needs` on each
  folder (the person's items beneath it) and file. `children({ path })`:
  just the folders, for opening a branch of the tree. `waiting` (kept
  for tabs from before 2026-12-03, no longer sent) puts the concepts
  something waits on first.
- `files({ kind?, cursor?, limit?, order? })`: kept files A to Z
  (`order: "title"`, by the stored `titleKey`) or newest first, one kind or
  all, each with who added it and how many concepts cite it.
  `titleKey` (concepts' index `by_workspace_dir_titleKey`, sources'
  `by_workspace_titleKey` and `by_workspace_kind_titleKey`) is written on
  every write and rename; `migrations:backfillTitleKeys` gives rows from
  before 2026-12-03 theirs, and until it has run a row without one sorts
  first.
- `needs({ group? })`: the groups with counts, what waits for an agent, and
  the open shelf's items (libro.ts `openShelf`, every kind) with their
  route, group, folder, and a change request's title, changes and state.
- `history({ from?, to?, cursor?, offset? })`: the History tab's page with
  the days it holds, newest first by when each change was made
  (`recordedAt`, index `by_workspace_recorded`: written on every
  revision, an import's as it came; `migrations:backfillRecordedAt`
  gives older revisions their `_creationTime`, and History leaves out a
  revision without one until it has run); `from`/`to` (days, inclusive)
  narrow it to a span on that clock. Its first page also says which periods lie under the span
  (`periods`: History's years, a year's months, a month's days). The
  dashboard reads a day here since 2026-12-03 (a year, a month and a week
  through `historyFolder`); the whole timeline and a longer span, flat,
  are kept for tabs opened before 2026-12-03. `day`:
  kept for tabs opened before 2026-12-02, that day alone (at most 300
  changes placed from it on), by when each was made; removed in a later
  release.
- `historyFolder({ from?, to?, offset? })` (added 2026-12-03): one period
  as a folder: History's years (no span), a year's months, a month's
  weeks, a week's days (a run of days that is no period: the smallest
  that holds it), with the keys found (`periods`, what the tree lists
  under it) and each child's `facts`: `at`, when its last change was
  made (the seek's own row, free), and for a week's or a day's row
  `count` up to 100 (`more` past it; one read of at most 101 entries of
  `by_workspace_recorded`), null for a year's or a month's. One counted
  call; at most 60 seeks plus at most 7 counting reads.
- `historyPeriods({ unit, of?, offset? })`: which years, a year's months
  (`of` "YYYY"), or a month's days (`of` "YYYY-MM") hold changes, newest
  first: one index seek a period found (the newest change before a
  bound names its period; the next seek starts where it begins), so
  O(periods), never a scan, at most 60.
- `map()`: the top folders (the 60 largest) and the pairs between them (the
  300 most connected), deeper folders rolled up to their top ones, both
  ways summed. Nothing calls it since 2026-12-02 (the dashboard's Map view
  was removed; `?view=map` goes to the list); kept one release for tabs
  opened before, then removed. `folderLinks` stays: "Connected to" reads it.

Connections from an open folder roll up to the folders beside its line:
from `api/auth`, a link into `api/keys/rotation` shows as `api/keys`, one
into `billing/stripe` as `billing`. Search and Ask stay `dashboard.library`
and `dashboard.ask`; their concepts carry `dir`, the folder each sits in.

## Several libraries

A person can belong to several libraries, like Supabase projects: their own,
and the teams they joined. Each library has its own members, plan, quota,
and review shelf. An agent works in one of them, picked when it signs in,
the way Notion's and Linear's MCPs pick a workspace:

- `https://librocat.com/mcp` reaches the library the agent's person picked
  on the consent page when they approved it (the dashboard's open library
  is picked first; `agentLibraries` in `convex/schema.ts`). An agent
  approved with one library, or before the pick existed, reaches the
  **default** library, the first you joined. So agents, which all use
  this URL, reach any library, and the dashboard's Connect is the same
  on every library.
- An agent never changes library by itself. Installing it again keeps the
  library it has; to move it, disconnect it in Settings › Team, and its next
  sign-in asks again. If its library is deleted, or you leave it, the
  agent's calls stop with a message saying just that. One agent works in
  one library at a time; a repo that needs another pins it with
  `?library=` below.
- `https://librocat.com/mcp?library=<slug>` reaches that library whatever
  the agent picked. A repo pins its library with this URL in its
  `.mcp.json`.
- One OAuth sign-in covers all of them. The library is never in the token:
  the token's audience stays `/mcp` (a resource has no query, RFC 9728; the
  `/api/auth` proxy drops one a client sends), and every call checks
  membership (`convex/mcp.ts`, `convex/membership.ts`). A library you don't
  belong to answers "no library", never a fallback.
- The dashboard shows one library at a time (the selector in the top
  bar). Switching changes the dashboard only; agents keep their own.
- **New library** makes one on the Free plan, or, for a person on a Team
  with room, under their Team (below). A person can own one Free
  library (`FREE_LIBRARIES` in `convex/model.ts`); a paid one never counts.
  Past it, New library asks for a plan: it makes the library, switches to
  it, and opens its Checkout (`createLibrary` with `checkout`, which lets one
  more wait on Free for its payment).
  **Delete library** (its owner) removes it and everything in it and cancels
  its plan. Deleting an account deletes every library its person owns.
  Either cancels at once and bills the month's pay-as-you-go credits then,
  if there are any (`stripe.cancelSubscription` with `invoice_now`, from
  `model.usedPayAsYouGo`; none, no $0 invoice); the plan's unused time isn't
  refunded. Deleting your last library makes you a new one at once.
- Joining a team through an invite folds away your own library only if it is
  empty and has no plan, so the team's becomes your default; one holding
  knowledge stays, and the team's is reached by its slug.

## Plans and quota

Account memory is measured in **concepts**, never in bytes. The one
exception is kept sources, files and text together (docs/mcp-tools.md,
"Sources"): 100 MB per library on Free, 5 GB on Individual, and 25 GB on
Team (`SOURCE_BYTES` in `convex/model.ts`), one file up to 50 MB on Free and
200 MB on paid plans (`MAX_FILE_BYTES`). A self-hosted librocat has no cap.
Storage costs little (Convex Pro: 100 GB included, then $0.03 a GB a
month); Jev's cataloging and file reading are what cost, and Libro's credits
meter them: a credit
costs librocat about $0.0001 to $0.0003, so a Free library's 200 credits
come to at most about $0.06 of model time a month.

- Free: every new account, one library each. 1 user, 1,000 concepts,
  200 of Libro's credits a month (a concept cataloged, or about three pages
  of a file you add; files use at most half), Libro's review shelf (reviewed when something was
  written), and Libro's report emailed on the month's first Monday. No
  pay-as-you-go. No card.
- **Every plan has a ceiling on everything that costs**, so no library can
  cost more than its plan brings in (`convex/limits.ts`, `convex/model.ts`,
  `convex/ai.ts`). The monthly ones are token buckets
  (`@convex-dev/rate-limiter`) that refill over 30 days, day by day; over
  one, the agent is told which and when it can go on, and `status` reports
  what's left (`monthly`, `index_credits`). On Free
  each is its allowance; on a paid plan, a ceiling about fifteen times what
  a busy agent uses, sized so a library that maxes every ceiling at once
  still costs less than its plan brings in.

  | Per library | Free | Individual | Team |
  | --- | --- | --- | --- |
  | Concepts (`CONCEPT_QUOTAS`) | 1,000 | 5,000 | 15,000 |
  | Files and kept text (`SOURCE_BYTES`) | 100 MB | 5 GB | 25 GB |
  | …of which text (`TEXT_BYTES`) | 10 MB | 250 MB | 1 GB |
  | Largest file (`MAX_FILE_BYTES`) | 50 MB | 200 MB | 200 MB |
  | Libro's credits a month (`INDEX_CREDITS`) | 200 | 500, then pay-as-you-go to its cap | 2,500, then pay-as-you-go to its cap |
  | Calls a month, each counted by what it reads (`CALLS_PER_MONTH`) | 10,000 | 30,000 | 30,000 a person |
  | Writes a month (`WRITES_PER_MONTH`) | 1,500 | 5,000 | 5,000 a person |
  | File transfer a month, downloaded or attached (`TRANSFER_BYTES_PER_MONTH`) | 1 GB | 10 GB | 50 GB |
  | Revisions kept (`REVISIONS_PER_CONCEPT`, `REVISIONS_KEPT`) | 100 a concept, 2,000 in all | 100 a concept, 10,000 | 100 a concept, 30,000 |
  | Concept body (`MAX_BODY_BYTES`) | 16 KB | 16 KB | 16 KB |
  | Calls a minute, writes and searches (`CALLS_PER_MINUTE`) | 60 | 300 | 600 |
  | Pay-as-you-go a month (`PAY_AS_YOU_GO_CAP_CENTS`) | none | $10 unless the admins set $1 to $1,000 | the same |

  On Team, the column is the Team's: the libraries it covers share it
  (below), except the calls a minute, which stay each library's.

  - A write is a concept written, changed, renamed, or deleted, a source
    kept or deleted (on the dashboard too: an upload, an attach, a saved
    link, counted before librocat fetches it), a proposal, or a decision; a
    write that changes nothing keeps no revision.
  - A call counts by what it reads, as Convex bills reads by the byte: once,
    and once more for each 256 KB past the first (`convex/metered.ts`).
    Almost every call reads far less, so it counts once; a pull, an export,
    or a pass over a big library counts what it copies. The count happens
    inside Convex, in the call's own mutation, so an agent's token or a
    dashboard session calling Convex directly counts the same: every
    function that reads a library is a mutation (the MCP tools, and one
    counted call per dashboard page: `dashboard.overview`,
    `dashboard.concept`, `concepts.list`/`search`, `sources.list`/`read`,
    the export's pages). The small reads (who you are, your libraries, the
    team, the plan) stay queries, so Billing always opens. The count past
    the first 256 KB may go into debt: the work is done, and the next call
    waits until the month refills past it.
  - No call nears what one Convex function may read (16 MiB): a pass over
    concepts stops at 5,000 of them or about 4 MB (`scanConcepts`), and says
    what it covered; questions at 1,000 or 2 MB; a search reads at most 120
    bodies and returns at most 50; a concept's `links` and `graph` read at
    most 100 links each way, and `graph` reads only its own nodes; the shelf
    lists its oldest 100 and `status` counts open proposals up to 100; the
    export's source pages hold two sources; a move (`update` with `new_id`)
    refuses a concept more than 500 concepts link to.
  - `list` pages with Convex's own cursors (`model.listPage`), led by the
    filter's facet when one value names it, so going through a whole
    library reads one page a call; `offset` reaches the first 500.
    `get_concept` with `ids` reads 20 at once, so an agent copies a
    library a page of 100, then five reads.
  - `files_changed` looks up instead of scanning: each live concept's code paths
    are in the catalog index (`facets`, kind `path`; a directory ends in
    `/`), and a changed file looks up itself and each directory above it
    (`pathsAbove` in @librocat/core). `migrations:indexPaths` files them
    for concepts written before.
  - Sizes are capped when written: a concept's catalog record (its
    frontmatter: title, description, tags, sources) holds at most 4 KB and
    it links to at most 200 concepts (`MAX_RECORD_BYTES`, `MAX_LINKS`;
    16 KB and 1,000 self-hosted), and the thesaurus at most 64 KB.
  - Text lives in the database, where a GB costs about $4 a month with
    its daily backup and word-search index, against $0.03 for a GB of
    files; so text has its own ceiling inside the storage quota. Text past
    it is refused; a file past it is kept without its text, found by its
    title, and says why.
  - File transfer counts the bytes a download serves, as it serves them,
    and each file attached, which librocat reads to index it. No
    storage URL leaves Convex: `get_source` and the dashboard hand out
    librocat's own file links (`convex/files.ts`), served by an HTTP action
    on the deployment's site (`/files/<token>/<name>`). A link is signed
    (HMAC with `BETTER_AUTH_SECRET`), names its library, file, and bytes,
    and lasts one to two hours, the same URL all hour so a browser's cache
    keeps a preview; a shared link stops working when it expires, and
    counts until then. An HTTP action answers at most 20 MiB, so a file
    over 16 MiB comes as `download_parts`, which an agent and the
    dashboard join. Past the allowance a link answers 429 and says when
    more comes back, `get_source` returns the text without links, and a
    new file waits. Convex bills each byte once, as data egress (reading a
    file inside a function); an HTTP action's response isn't egress.
  - Free libraries' model calls use `AI_GATEWAY_API_KEY_FREE` when it is
    set: a gateway key with its own monthly budget, so all free traffic
    together has a hard ceiling and never spends the paid plans' key.
- Individual ($12/mo, or $10/mo billed yearly): 1 user, 5,000 concepts,
  500 of Libro's credits a month, then pay as you go; the reading list, source watch, and
  Libro's review and report every week.
- Team ($15 per person a month, or $12.50 billed yearly; three people or
  more): 15,000 concepts, 2,500 of Libro's credits a
  month, then pay as you go; the
  same, shared by the team. Each person signs in with their own account and joins
  through an invite link (the dashboard's Team). The subscription's quantity is the
  seats (`MIN_TEAM_SEATS` 3 to `MAX_TEAM_SEATS` 100 in `convex/model.ts`):
  Checkout starts at the people already in the library and lets the buyer
  change it, and an admin changes it later in Settings › Billing
  (`stripe.updateSeats`; Stripe prorates it and bills it at once). The Stripe customer portal
  can't change quantities on a subscription with a metered item (one with
  pay-as-you-go), so seats change there, not in the portal, for every Team
  alike. An invite past the seats is refused.
- **The card a plan charges is the subscription's own**: Checkout saves it
  there, and it wins over the customer's default, so a card added in the
  portal on its own (even marked Default) isn't what a renewal charges. It
  changes with the pencil next to the plan's card in the portal; under
  Managed Payments the API can't change it. Billing says so, and Stripe's
  expiring-card and failed-payment emails link to a page that changes it.
- **A Team covers its buyer's libraries**, up to 10 (`TEAM_LIBRARIES` in
  `convex/teamCover.ts`), on one bill. The library holding the subscription
  is the home; the others take the Team plan with `coveredBy` pointing at it,
  and follow it (`syncCover`, run when the home's plan, status, or seats
  change, and when it's deleted).
  - Seats count each person once across the libraries (`teamPeople`), for
    invites (`team.accept`) and for the fewest seats Billing allows.
  - The libraries share the plan's ceilings: concepts, files and text,
    credits and pay-as-you-go, and the month's calls, writes, and file
    transfer (`poolOf`). A check compares a library's own count with its
    room, the plan's ceiling less what the others use (`roomOf` in
    `convex/model.ts`); the monthly buckets count under the home's key
    (`poolKey`); credits are spent from the home, and its pay-as-you-go
    meters to the home's Stripe customer (`payerOf`, `billing.customerOf`).
    So a Team's worst case is one Team library's, however many it covers.
  - A library that comes under a Team keeps what it paid for: its own
    subscription ends at the end of its period (`cancel_at:
    "max_period_end"`, `stripe.endAtPeriodEnd`), not prorated, since a
    proration credit would sit on that library's own Stripe customer. Its
    old subscription's events change nothing after (`billing.setStatus`),
    and a Checkout completed for it anyway ends the same way
    (`billing.activate`).
  - A library made on a Team with room comes under it (`createLibrary`);
    past 10, New library asks for a plan.
  - Billing on a covered library says where it's billed and hides the
    plan, seats, and pay-as-you-go controls (Checkout, seats, the switch to
    Team, and pay-as-you-go refuse it too); the home lists what it covers.
    Billing and the "Almost full" banner count the Team's libraries
    together.
  - When the Team ends, or its home is deleted, its libraries go back to
    Free, and Free's limits apply again, as above.
- Both paid plans check out through Stripe (one price per plan per
  interval: `STRIPE_PRICE_ID_INDIVIDUAL`, `STRIPE_PRICE_ID_TEAM`,
  `STRIPE_PRICE_ID_INDIVIDUAL_ANNUAL`, `STRIPE_PRICE_ID_TEAM_ANNUAL`, plus
  the metered `STRIPE_PRICE_ID_INDEXATION` on a subscription whose library
  turns pay-as-you-go on). Checkout sells the plan alone, in Stripe's
  flexible billing mode: it refuses a yearly price and a monthly one in the
  same session, while a flexible-mode subscription can carry both. Turning
  pay-as-you-go on adds the monthly metered price
  (`stripe.meterPayAsYouGo`, then `withMeteredItem` in the webhook, once per
  subscription), and it stays when pay-as-you-go goes off. Until then
  Stripe's pages show the plan's price; with it, they say "Price varies with
  usage". A yearly plan's pay-as-you-go credits bill each month. A plan cancelled in
  the portal keeps working to the end of its period, and Billing says the
  date (`cancelAt`, from the subscription's `cancel_at`). Individual moves to
  Team from Billing in one click (`stripe.switchToTeam`): the same
  subscription's plan item goes to Team's price for the same billing period,
  with a seat for each person (at least three), and the webhook confirms
  it. Both changes bill the prorated difference at once
  (`proration_behavior: "always_invoice"`): on the next invoice, a yearly
  plan's could wait for its renewal. Billing says first what the switch
  charges today and bills from then on (`stripe.switchPrice`, from Stripe's
  invoice preview), and the switch is prorated at that same moment
  (`prorationMoment`), so it charges what was shown. Both are made with
  `payment_behavior: "pending_if_incomplete"`: the change applies once its
  invoice is paid (`approvalFor`). A card whose bank asks its owner to
  approve the charge (3-D Secure) sends them to Stripe's page for the
  invoice, and the change applies when it's paid; a declined card's invoice
  is voided, so nothing changes, and Billing says the card was declined. The
  webhook reads a subscription's plan from its price (`planOf`), so a change
  still waiting for its payment never shows; for a price that isn't one of
  the four (one replaced since), it reads the subscription's `plan`
  metadata, which Checkout sets and a switch sets once it's paid. A payment overdue
  (`past_due`) keeps the plan while Stripe retries, and Billing says so to
  the admins. Team to Individual goes through
  support, since the team's people would lose access. On a paid plan
  Billing shows usage and the subscription, not the plan grid.
  With `STRIPE_MANAGED_PAYMENTS=1`, Checkout sells through Stripe's Managed
  Payments: Link is the merchant of record, charges and remits sales tax
  and VAT, and statements read `LINK.COM* LIBROCAT`. It needs the account
  to accept Managed Payments' terms in the Dashboard first, and each
  product a tax code Managed Payments accepts.
  When a subscription ends, Individual or Team, the workspace returns to
  Free; new concepts wait until it is under the Free limit. As Supabase
  does with projects, the rest is a pause, not a deletion
  (`convex/grace.ts`): 30 days on, the owner's libraries past Free's one
  pause (`pausedAt`: no agent reaches them, the dashboard opens, exports,
  or deletes them), the one with the most concepts staying active; a plan,
  or room on Free, brings one back. 12 months on, what's still paused or
  over Free's limits goes: the paused libraries, then what changed least
  recently in the one kept (`convex/graceTrim.ts`, a page at a time). Emails
  go when the plan ends and 30 and 7 days before the deletion, which waits
  until both warnings are recorded as sent (a late one moves its date out);
  a banner on
  each library concerned says the dates. Libro's reviews, reports, and
  waiting cataloging skip a paused library. Only a Team
  shares a library: on any other plan its other members are paused
  (`convex/membership.ts` `pausedIn`), their memberships and roles kept, so
  the plan's return brings them back. Their agents stop with the reason, and
  their dashboard says so.
  A library has one subscription: Checkout refuses a library that has one
  (switching plans runs through support), the webhook acts on each
  subscription as Stripe has it when the event arrives (Stripe doesn't
  promise their order) and ignores one that isn't the library's own, and a
  Checkout whose payment settles later (a bank debit) records the
  subscription while the plan waits for it to turn `active`.
- The `ingest` mutation enforces the quota. Overwrites of existing concepts
  always pass.
- Every write is checked for secrets first (`assertNoSecrets` in
  `packages/core/src/format.ts`: private keys and the key formats of AWS,
  GitHub, Stripe, Anthropic, OpenAI, Slack, Google, and npm). A match is
  refused with a pointer to record where the secret lives instead.
- Self-hosting: `LIBROCAT_SELF_HOST=1` on the Convex deployment lifts every
  limit, and on the Next.js app it hides Billing and the plan bars. Without
  the flag the plan limits apply, so a hosted deployment never falls open by
  accident. `./librocat` (`packages/cli`) runs the whole service on the
  open-source Convex backend, with the flag set ([SELF_HOSTING.md](../SELF_HOSTING.md)).

## Your data: export, import, and delete

Settings › Library has three controls (the control plane, not the editor).
Import and Export are also where people look when moving a library
between `./librocat` and librocat.com: **Import a library…** at the
foot of the header row's Add menu, and **Export this library** in the
library's own menu (its name, top left), its parts beside it. Each is
the Settings control itself (`data-controls.tsx`: `useImport`,
`useExport`), under the same rules: Export for everyone who can open the
library, Import hidden from Readers, and from Editors while changes are
approved. The agent's bridge asks the person first on both
(`library.import`, `library.export`).

- **Export** downloads the library as plain OKF zips, in parts
  (`src/lib/export-parts.ts`), since one Vercel function streams each and
  stops after about 13 minutes: the library part (the concepts, a finding
  aid, `index.md`, per directory, and the kept sources' text, with no size
  cutoff), then file parts of about a gigabyte each (the attached files, in
  `okf/_sources/files/<id>/`, with their records). Unzipped into one folder,
  the parts are the library's OKF files, to commit to Git. The library part
  also holds the audit trail, `history.jsonl` (below).
- **Import** takes those zips back, all parts at once, or any OKF folder
  zipped, of any size:
  its concepts, the thesaurus's terms, the kept sources' text, and the
  attached files, into the library that's open. The browser reads the zip
  and writes each item through the functions an agent's `ingest`,
  `thesaurus`, and `add_source` use (`convex/imports.ts`), one counted write
  each, so the plan's limits and the secret check hold. A concept already
  there by the same id is overwritten, as `ingest` does: it gets one new
  version and keeps its own history. A concept the import creates gets its
  history back from `history.jsonl`, and so do the change requests about it.
- **Delete everything** erases every concept, link, and revision after a
  confirmation. (`delete` in the MCP weeds one concept the same way.)

### The audit trail: `history.jsonl`

One file at the root of the library part's zip, beside `okf/`, so an
Import that doesn't know it reads the Markdown as before, and a zip without
it imports as it always has. JSON Lines (`@librocat/core/history-file`,
written by `convex/portable.ts`): a header first, then one record a line.

```jsonl
{"type":"header","format":"librocat-history","version":1,"exported_at":1764600000000,"approve_changes":true,"emails":true}
{"type":"revision","concept":"ops/deploy","seq":2,"kind":"update","at":1764500000000,"by":"agent","client":"Claude Code","person":{"name":"Maya","email":"maya@acme.test"},"approved_by":{"name":"Ana","email":"ana@acme.test"},"cid":"ops/deploy","frontmatter":{"type":"Note","title":"Deploy"},"body":"Deploys run at 10:00."}
{"type":"request","kind":"edit","concept":"ops/deploy","status":"dismissed","reason":"Changes the body of \"Deploy\".","change":{"body":"Deploys run at 9:00."},"base":2,"by":"agent","client":"Codex","person":{"name":"Raj"},"at":1764550000000,"decided_at":1764560000000,"decided_by":{"name":"Ana"},"note":"We moved it back."}
```

- **What it holds:** every concept's revisions (the snapshot whole: its id
  then, frontmatter, body; who wrote it, the agent, the Admin who approved
  it), every change request (open ones with what they ask and the revision
  they were filed against, `base`; decided ones with the decision, who made
  it, when, and a rejection's note), and the library's "Approve changes".
  The thesaurus's history stays out (Import sets its terms). People are
  text: a name, and an email only when an Admin exports (as only Admins
  read members' emails, `home.ts teamForAgent`).
- **Checked whole, strictly** (`parseHistory`), in the browser before
  anything goes up and again on the server for each piece: at most 256 MB,
  200,000 lines, 512 KB a line; the header first, version 1; every record's
  fields and kinds; every revision's concept in the same zip, its `seq`
  increasing; every open request about a concept in the zip, but an add of
  a new id. A file that breaks a rule fails the whole import, naming the
  line, and nothing is written.
- **What Import restores**, for a concept it creates: its revisions with
  their `seq`, so History and its diffs read the same and an open request's
  `base` still lines up (approving works as in the library it came from),
  the newest 100 of a concept within the plan's room for history
  (`REVISIONS_KEPT`); a past version over the size limits or holding a
  secret stays out, and the import says how many. When the newest revision
  isn't the Markdown file (it was edited by hand), the import's own write
  follows it as one more version. Then the requests about the concept, as
  they stood: an open one waits for an Admin here; nothing is approved by
  importing it. Requests about no concept in the zip (decided ones about
  concepts since deleted, open adds of new ids) come back too, unless the
  library has a concept by that id. A concept already in the library keeps
  its own history.
- **Identity:** an import never creates an account or grants access. A
  recorded person is a member here only when a member has their email;
  else they stay text (`person`, `approver`, `decider`). Every restored
  revision and request is marked imported, with when and who imported it
  (`importedAt`, `importedBy`; its own time in `recordedAt`). While a
  library approves changes, only its Admins import.
- **Approve changes:** turned on when the export had it on, the import
  starts the library (no concepts yet), and an Admin imports. Import never
  turns it off.

The entrance is as open as the exit: Import reads an export from a
self-hosted librocat, or OKF files from Git zipped, and writes every concept
into the library that's open, so moving does not mean starting from an empty
library.

Data gravity is the moat — lock-in is not. The exit door stays open on purpose.

## Local development

The Convex project is `librocat` (managed through the Vercel marketplace). `pnpm exec convex dev` gives every logged-in developer
their own dev deployment of it and writes `NEXT_PUBLIC_CONVEX_URL` to
`apps/web/.env.local`:

```bash
cd apps/web
pnpm exec convex login                            # once per machine
pnpm exec convex dev                              # your dev deployment, keeps running
pnpm exec convex env set SITE_URL http://localhost:3000   # once per deployment
pnpm exec convex env set BETTER_AUTH_SECRET "$(openssl rand -base64 32)"
pnpm exec convex env set LIBROCAT_E2E 1                  # dev only: the e2e fixtures below
pnpm run dev                                      # dashboard + /mcp on :3000
```

Without a Convex account, `CONVEX_AGENT_MODE=anonymous pnpm exec convex dev`
runs a local Convex on :3210 instead; the rest is the same.

Signing up in the dashboard sends a verification code through Resend. With no
`AUTH_RESEND_KEY` on the deployment, set `AUTH_DEV_LOG_CODES=1`
(`pnpm exec convex env set AUTH_DEV_LOG_CODES 1`) and the code is written to
the Convex log instead (`pnpm exec convex logs`). Never set it on prod.

**Every e2e suite in one command:** `pnpm run e2e` at the repo root. It
builds a throwaway stack from a git worktree of `HEAD`, or of the ref you
pass (a pull request's branch, after `git fetch`). The stack is an anonymous
local Convex with the settings below, the fake gateway, and `next dev`. It runs
every suite in `tests/*.e2e.test.ts` and the browser suite side by side, in
two waves (with the fake gateway's key, then without it, for the dashboard
suites), then stops everything and removes the worktree. Name suites to run
only those (`pnpm run e2e browser mcp`). A failing suite leaves its logs and
prints where. GitHub runs it on every pull request (`.github/workflows/e2e.yml`);
locally it is for debugging a failure. One run per machine: it takes a lock
under `$XDG_RUNTIME_DIR`, refuses to start without 3 GB plus 1 GB a job of
free memory, runs at most `E2E_JOBS` (3) test files and as many browsers at
once, and where systemd runs user scopes, runs in one capped at
`E2E_MEMORY_MAX` (8G), so a runaway run is killed alone. Its files (the
worktree, the build, Convex's data, the browsers' profiles) go in
`~/.cache/le2e` (`E2E_RUN_DIR`), not `/tmp`, which is often memory. It needs ports
3210, 3211, and 8787 free, takes the first free of 3100, 3200, and
3300 for the site, and sees commits only. It stops only what it started. The rest of
this section is the same, by hand.

Then, with an access token signed for a fixture user (what an agent gets from
the OAuth flow, minus the browser):

```bash
LIBROCAT_MCP_TOKEN=$(pnpm exec convex run dev:issueTestAccessToken '{"plan":"individual"}' | jq -r .token) \
LIBROCAT_MCP_URL=http://localhost:3000/mcp pnpm test                              # remote MCP e2e
LIBROCAT_MCP_URL=http://localhost:3000/mcp LIBROCAT_E2E_CLI_CWD=. pnpm test         # the whole OAuth flow
LIBROCAT_E2E_CONVEX_URL=https://<your-dev>.convex.cloud pnpm test               # dashboard functions (or http://127.0.0.1:3210)
```

To exercise automatic indexation and Jev without an AI Gateway key, start
the fake gateway (`node tests/fake-gateway.ts`: `/typesafe/v1/systemone`), point the
local deployment at it (`pnpm exec convex env set AI_GATEWAY_API_KEY test`
and `pnpm exec convex env set LIBROCAT_AI_GATEWAY_URL
http://127.0.0.1:8787/v1`), and run the MCP and Libro e2e
(`tests/libro.e2e.test.ts`) with `LIBROCAT_FAKE_GATEWAY=1`. The
suites' `dev:` fixtures (`tests/e2e-dev.ts`) run on the deployment the
Convex CLI in `LIBROCAT_E2E_CLI_CWD` (default `apps/web`) administers,
which must be the *same* one the test client connects to: already true for
the anonymous local backend above (`http://127.0.0.1:3210`), which they
call over its HTTP API with its admin key. Pointed anywhere else, set
`LIBROCAT_E2E_CLI_CWD` to that directory, and they go through the CLI. Unset the key again
before the dashboard e2e, which expects no cataloging.


Production: the Vercel project `librocat` builds `apps/web` and runs `convex
deploy` in the same build (`apps/web/vercel.json`; the marketplace resource
syncs `CONVEX_DEPLOY_KEY`), so the functions on the prod deployment
always match the site. Every push to `main`
deploys, and nothing else does: a pull request's branch gets no preview
(`git.deploymentEnabled` in `apps/web/vercel.json`), since build minutes are
most of librocat's Vercel bill and e2e runs on GitHub's runners (`.github/workflows/e2e.yml`).
Until launch the project carries `LIBROCAT_COMING_SOON=1`: landing page
only, no sign-up (`src/lib/coming-soon.ts`).
Env: `.env.example` lists every variable, with where it is set.
