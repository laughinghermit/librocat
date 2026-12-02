# MCP tools

The agent-facing interface, defined once in `packages/mcp/src/tools.ts` and
served by the MCP endpoint: `https://librocat.com/mcp` on librocat.com, or
`/mcp` on a self-hosted librocat. It resolves the library from the bearer
token (OAuth 2.1) and is stateless. Nineteen tools.

| Tool | Purpose | Key arguments |
|------|---------|---------------|
| `search` | Search by words, expanded through the thesaurus, with matches in the catalog record (title, description, tags) counting twice, and snippets; then the kept sources that match by their words or their title (`type: "Source"`) | `query`, `type?`, `tag?`, `status?`, `limit?`, `shelf?`, `author?`, `sources?` |
| `ask` | Ask Libro a question: word search finds up to 8 concepts, code cuts each into its best passages, and Libro (one request) picks the concept and passage that answer it. Returns `answer` (`{ id, title, passage, probability, sure, stale, verified }`, or null under 70%), `maybe` (30% to 70%), `runners_up`, the word `results`, and `gap` (nothing answered: it waits on the review shelf as a question for an agent). One Libro credit; the same question again within 30 days, its concept unchanged, is free (`reused: true`). `fallback` (`words`, `no_credits`, `libro_unavailable`) says why only the word results came back. A question about the library itself (what waits, what changed and who changed it, where something is, which shelf it goes on, its numbers, who wrote something) is answered from its records in the same request and credit: `kind` is `list`, `place`, `stats`, or `none` (with `hint`), each place with its dashboard `link`, and `understood` says how Libro read the question (cloud.md, "The librarian's desk"); an answer's `answer` carries its `url`. `search` stays free | `question` (at most 300 characters), `shelf?` |
| `show` | Make the person's open dashboard go to one place: a concept, a folder, a kept file, a Needs you group, a History day, or a word search. Returns its `url` (to give the person) and `shown` (a pointer was left: the dashboard goes there when they return to it, within 10 minutes). Only the agent's own person's dashboard | one of `id`, `dir`, `source`, `needs` (`approve`, `merges`, `confirm`, `retire`, `agent`, `all`), `history` (YYYY-MM-DD), `query` |
| `get_concept` | Read one concept in full, with its dashboard `url` and its `links` (outbound and inbound, each `{ id, title, exists }`, and `related`, its see-also both ways); `history: true` adds its revisions, newest first (one per write that changed something; librocat.com keeps each concept's last 100), each with who wrote it and what it changed (`changed`, below); `revision` returns that one revision's snapshot instead, its `changed` in full. With `ids`, up to 20 as they are (for copying a library; not counted as people's reads) | `id`, `history?`, `revision?`, or `ids` |
| `list` | List concept metadata, 100 a page at most: by `cursor` (null first, then the one each page returns, until null) through a whole library, or by `offset` through the first 500. `format: "shelves"` returns the library's shelves instead (`{ shelves: [{ shelf, count, total, updated_at }], total }`, most recently changed first, at most 200; `shelf: ""` holds the ids with no `/`); with `dir`, the folders inside that folder, by name (`count` directly in each, `total` beneath it), read from tables kept in step, never the concepts. `format: "markdown"` returns the finding aids: one shelf list per directory (the export writes them as `index.md`) | `type?`, `tag?`, `status?`, `limit?`, `cursor?`, `offset?`, `shelf?`, `author?`, `format?`, `dir?` |
| `graph` | Breadth-first subgraph (nodes + edges; a see-also is an undirected edge with `kind: "related"`) | `id`, `depth?` (1–4) |
| `ingest` | Create a concept, index it (an existing `id` is overwritten in full). A new concept's result may carry `possible_duplicates`: up to 3 existing concepts that share its words, each `{ id, title, description }`, for the agent to `update` or `propose` a merge with when one is the same subject. A body over the soft limit (2,000 characters, `CONCEPT_SOFT_LIMIT` in `packages/core`) is written all the same, and the result (`update`'s too) carries a `note` saying its length and to split it or keep the long text as a file. Batch form: `concepts: [...]` writes up to 100 in one call and reports, per item, the id or the error (and the first 20 items' `possible_duplicates`) | `type`, `title?`, `description?`, `body?`, `tags?`, `id?`, `status?`, `stale_after?`, `sources?` or `concepts?`; held: `request?`, `request_id?`; `for_note?` (a person's note it answers: closes it) |
| `update` | Change a concept's body/metadata; `verify: true` records that you checked it still holds; `new_id` moves it to a new id and rewrites every inbound link; `related` sets its see-also ids (at most 10) | `id`, and any field to change (incl. `new_id`, `status`, `superseded_by`, `stale_after`, `verify`, `sources`, `related`); `base?` (the `updated_at` read: a conflict instead of a write if it moved on); held: `request?`, `request_id?`; `for_note?` |
| `delete` | Remove one concept (weeding), or a kept source (`source:<id>`) | `id`; held: `request?`, `request_id?`; `for_note?` |
| `files_changed` | Files changed (after a commit or PR): the concepts whose `sources` name one come up for review | `paths`, `commit?`, `shelf?` |
| `thesaurus` | Read the tag thesaurus | — |
| `set_term` | Set one preferred tag's `broader`/`narrower`/`related`/`use_for` and `scope_note`, or drop its entry (`remove: true`) | `tag`, `broader?`, `narrower?`, `related?`, `use_for?`, `scope_note?`, `remove?` |
| `status` | Counts, the type/tag vocabulary, links, plan, quota, `library.role` (`admin`, `editor`, or `reader`: a reader's agent only reads), and Libro's credits this month (`index_credits`, librocat.com) or `models` (self-hosted: what runs Libro's model, or why it's off), `review_shelf` (Libro's open proposals), `libro` (`{ for_agents, for_person, done_this_week }`: the shelf's items waiting for an agent's writing or checking, those ready for the person to decide, and those decided this week), `sources` (what's kept, and how much of it is text), and `team` (the library's people and each one's connected agents, as Settings › Team shows them), `approvals` (whether Approve changes is on; `libro.for_agents` also counts the caller's change requests sent back or out of date), and for an Admin's agent `seats` (`{ total, used, waiting }`, librocat.com) and `invites` (the emailed invites waiting). Broken links are in `review_shelf`'s `weeding`, unread sources in `get_source` | — |
| `add_source` | Keep a source: a file (two steps: `file` returns an upload URL, then `storage_id` attaches the upload), or the exact text of a document, page, or transcript; the same file or text again returns the kept copy, and new text for a kept URL (or `id`) replaces it and puts the concepts citing it up for review | `title?`, `text?`, `location?`, `kind?`, `id?`, `file?`, `storage_id?`, `filename?` |
| `get_source` | Read a kept source: the list (unread first), passages for a `query`, or one source's parts; a file comes with a link that lasts an hour or two (`download_url`, or `download_parts` past 16 MB), its parts say what they are, and a picture comes back as an image | `ref?`, `query?`, `part?`, `parts?`, `limit?`, `cursor?` |
| `review_shelf` | Libro's review shelf: the open proposals, oldest first, with each one's reason, author, and a merge's draft and Libro's `support`; and `weeding`, the CREW/MUSTIE report: deprecated, broken links, orphans, blank records, `stale` (past `stale_after`), and circulation (never retrieved in `days` days, most retrieved). With no `kind`, also `missing`: this week's questions no concept answered and the files no concept cites yet, for the agent to fill (a question leaves once a search for it finds something; a file, once a concept cites it), and `notes`: what a person asked to change from the dashboard ("Request a change"), each `{ id, kind: "note", text, asked_by, asked_at, concept or dir, title }`, for a write with `for_note`. `your_requests`: the caller's newest 20 change requests, a request of several as one, each with its `state` (`waiting`, `changes_requested`, `out_of_date`, `approved`, `rejected`, `withdrawn`), the reviewer's `note`, and its `changes` (see "Approve changes" below). `kind` may be `add`, `edit`, or `delete` too; a request of several is one item with `changes`, its count. Each proposal carries `route` (`agent`: needs writing or checking first; `person`: ready to decide), `group`, `shelf`, `sure`, `done_by`, and `taken`. `route` filters to one; `take: true` with `route: "agent"` claims those items for the caller's agent for an hour | `kind?`, `route?`, `take?`, `limit?`, `days?` |
| `propose` | File a proposal for the person to decide: a `merge` with the agent's draft of the target (Libro checks it), `supersede`, `deprecate`, or `synonym` | `kind`, `subject`, `target?`, `reason`, `draft?` |
| `decide` | Carry out the person's decision on a proposal: `approve` (applied as a revision), `dismiss`, or `verify` (a concept past its review date still holds). Approving a `date` proposal may carry the review date the person picked instead. Refused while the library approves changes. `withdraw` takes back the caller's own change request (its `request` from `your_requests`) | `id`, `decision`, `date?` |
| `manage_library` | An Admin's changes to the library, as the person: `rename` it, `set_approvals` (Approve changes on; off is the dashboard's), `set_editor_approvals` (Editors stop approving; letting them is the dashboard's), `invite` someone by email as an Editor or a Reader, `revoke_invite` that invite, or `set_role` of a person in it. Without `confirm` it changes nothing and returns a `preview`; `confirm: true` does it ("Managing the library" below) | `action`, `name?`, `on?`, `email?`, `person?`, `role?`, `confirm?` |

### Who changed what: `changed`

So a person can ask their agent "what did this note say before, and who
changed it?", each revision says who wrote it and what it changed from
the revision before it, computed on read from the two snapshots:

- `person`: who it was written for. An Admin's agent reads the email when
  the person gave no name; anyone else's reads names only ("A teammate"
  otherwise), as `status` gives emails to Admins' agents only. The same
  rule applies to `approved_by`. `client` is the agent; `by` is
  `libro` for Libro's own work. An imported revision has `imported_at`.
- `changed` in `history`: `summary` (what it did: "created this
  concept", "updated the body and tags", "renamed it from a to b",
  "filled in the description and tags" for Libro's cataloging), `fields`
  (what it changed: `id` for a rename, `title`, `description`, `type`,
  `status`, `tags`, `stale_after`, `sources`, `superseded_by`,
  `verified`, other frontmatter keys by name, and `body`), and `lines`
  (`{ added, removed }` in the body).
- `changed` with `revision` adds `values` (each field's `from` and `to`,
  long values cut at 500 characters) and `diff`, the body as a unified
  diff with two lines of context, cut at 80 lines or 6,000 characters;
  `diff_truncated` says how much is shown when it's cut.
- `previous: "not recorded"`: the revision before is no longer kept, so
  what changed isn't known; nothing is guessed.

```json
{ "id": "deploys/release-process", "revision": {
  "revision": "4", "kind": "update", "by": "agent", "client": "Codex",
  "person": "Gabriella", "approved_by": "Maya", "at": 1764600000000,
  "changed": {
    "summary": "updated the body", "fields": ["body"],
    "lines": { "added": 1, "removed": 1 },
    "diff": "@@ -2,5 +2,5 @@\n 2. GitHub Actions builds the image…\n 3. Watch the smoke tests…\n-4. Check /health on production.\n+4. Check /health on production, then post the release in #deploys.\n \n If it goes wrong: …"
  }, "frontmatter": { "…": "…" }, "body": "…" } }
```

The descriptions an agent reads are short on purpose: the tool list is in
every session's context. Each says what the tool does, its arguments, and
the safety facts a host without skills still needs (`proposed: true` waits
for a person; `decide` only on the person's yes; `manage_library` previews
first). The server's instructions are four sentences: what librocat is and
to `ask` or `search` first, that a write may wait for a person, that the
person's own actions are on the dashboard (one link), and which skill covers
what. The workflow (act on `possible_duplicates`, cite kept sources, call
`files_changed` after a commit, work the review shelf's agent items) and the
craft are the skills'.

## Skills

The endpoint also serves librocat's four Agent Skills, the files in
[`skills/`](../skills), through the MCP Skills extension (SEP-2640,
`io.modelcontextprotocol/skills`; `packages/mcp/src/skills.ts`):

| URI | Skill |
|-----|-------|
| `skill://librocat-write/SKILL.md` | What belongs in the library and how to write it: one concept per idea, the two types, a complete catalog record |
| `skill://ingest-document/SKILL.md` | Attach a document, picture, page, transcript, or repository, then write the concepts that cite it |
| `skill://knowledge-review/SKILL.md` | Work Libro's review shelf with the person, weed, and ship the library as a PR; change the library's settings with `manage_library`, preview first |
| `skill://drive-dashboard/SKILL.md` | Use the dashboard from a browser through the page's own tools: what's free, what the person confirms, what only they do ([docs/cloud.md](./cloud.md#the-dashboards-page-tools)) |

A host with the extension finds them with `skills/list` (and `skills/get`)
and loads them like local skills: Claude, Claude Code, and VS Code do today.
Every other client still sees each `SKILL.md` in `resources/list` and can
read it with `resources/read`. For a host that loads neither, the server's
instructions end with a fallback: read `skill://librocat-write/SKILL.md`
before the first write. `npx skills add
laughinghermit/librocat` copies the same files into any agent's skill
folder.

The files are bundled into the server at build time
(`packages/mcp/src/skills.generated.ts`, written by `node scripts/skills.ts`
and committed); `pnpm run skills` fails when the bundle no longer matches
`skills/`.

## Behavior hints

Each tool has a title and the MCP behavior hints (`TOOLS` in
`packages/mcp/src/tools.ts`). Hosts act on them: a host may ask before a call
that isn't read-only, and ChatGPT's app directory requires all three on
every tool. A tool is destructive when it can delete or overwrite something
with no revision to restore it from; every concept write keeps a revision.

| Tools | Read-only | Destructive | Open world | Why |
|-------|-----------|-------------|------------|-----|
| `search`, `ask`, `get_concept`, `list`, `graph`, `thesaurus`, `status`, `get_source` | yes | no | no | They read the library. `search` and `ask` also file the question for the reference desk, and `ask` spends a Libro credit; none changes a concept |
| `review_shelf` | no | no | no | It reads the shelf, but `take: true` claims items for the caller's agent for an hour (idempotent); it changes no concept |
| `show` | no | no | no | It leaves a pointer for the person's own open dashboard (idempotent: the next one replaces it); it changes no concept |
| `ingest`, `update` | no | no | no | They write concepts, and each write is a revision that `get_concept` with `history: true` reads back |
| `files_changed` | no | no | no | It moves the review date of the concepts that cite the changed files to now; nothing is deleted |
| `propose` | no | no | no | It files a proposal on the review shelf; proposing changes no concept |
| `decide` | no | no | no | It applies the person's decision as a revision, or closes the proposal |
| `delete` | no | yes | no | It deletes a concept or a kept source |
| `set_term` | no | yes | no | It sets a tag's thesaurus entry; `remove: true` deletes the entry |
| `add_source` | no | yes | yes | New text for a kept copy replaces the old text, and a URL alone makes librocat fetch that page |
| `manage_library` | no | yes | yes | A rename, a role, or the Approve changes switch overwrites what was there with no revision to restore it from, and an invite emails someone outside the library |

## Your agent works Libro's shelf

Libro, librocat's librarian, checks the whole library. It fills in a
description and tags an agent left out (automatic indexation, below), and
proposes everything else: the mechanical review (same titles, retired
concepts still marked stable, two spellings of a tag) and, with its model, its
screens (pairs that say the same thing, review dates). What it finds goes on
the review shelf, and nothing there changes until the person approves it.
The writing is the person's agent's, with the model it already uses:

- `review_shelf` lists what is open. A `supersede` Libro found says so in its
  `reason`: read both concepts with `get_concept`, and when the older one
  says something the newer one lacks, `propose` a `merge` instead, with a
  `draft` of the target that keeps every fact and link from both and
  invents nothing.
- Libro checks every merge draft against its two concepts; `support` is its
  probability that the draft says only what they say (under 0.8: read both
  again).
- `decide` only on the person's say-so: show them what it changes first.
  Approving a merge rewrites the target with the draft, supersedes the
  subject, and closes a screen's supersede of the same pair. Each approval
  is a revision by the proposal's author: `libro`, or the agent that filed
  it, for the person it was filed for.
- With nobody there to decide, `propose` leaves it on the shelf for the
  dashboard (Needs you).
- Each item says who works it next. `route: "agent"`: a question no concept
  answered, a file no concept cites, a pair Libro isn't sure the newer one
  covers (a merge to draft), a concept past its review date. An agent works
  those when `status`'s `libro.for_agents` is above 0 and its task allows,
  unasked (`review_shelf` with `route: "agent"`, `take: true`), and leaves
  what it wrote or proposed for the person. `route: "person"`: ready to
  decide; an agent never decides one on its own, and `decide` stays
  refused while Approve changes is on.
- `sure: true`: Libro's judgment cleared a high bar (a tag synonym at 95%,
  a review date written out or at 90%, a pair at 95% whose newer concept
  covers every part of the older at 90%, a merge draft at 90%, a see-also
  or a shelf at 90%). The dashboard lets the person approve a group of one
  kind at once; it is still the person's approval.
- Two kinds besides: `related` (a see-also: approving adds `target` to
  `subject`'s `related`) and `shelve` (approving moves a concept on no
  shelf to `<shelf>/<id>`, rewriting every link to it).

The `knowledge-review` skill walks an agent through it.

## Approve changes

A library's Admin can turn on **Approve changes** (Settings › Library, on
every plan). While it's on, every agent write that changes a concept waits
as a change request until someone who approves approves it on the
dashboard. Like a pull request, but simpler:

- `ingest`, `update` (a rename too), and `delete` of a concept return, in
  place of the write:

  ```json
  {
    "id": "ops/deploy-freeze",
    "proposed": true,
    "request": "<change id>",
    "request_id": "<request id>",
    "title": "Document deploys",
    "url": "https://librocat.com/dashboard/needs/approve/<request id>",
    "note": "Waiting for approval in this library. It isn't searchable until it's approved."
  }
  ```

  A new concept may still carry `possible_duplicates`. The write is checked
  when it's proposed (secrets, sizes, status, review date, links, that the
  concept exists, the concept quota), so a mistake comes back at once.
  Until it's approved, `search` doesn't find it and `get_concept` reads the
  concept as it was.
- **One request, several changes.** Related writes go in one request:
  `request: { title, message? }` on the first (the title at most 120
  characters, the message, in the agent's own words for the reviewer, at
  most 1,000), then `request_id` on the rest. `ingest`'s batch form with
  `request` puts every item in it. At most 20 changes a request; past that
  the write is refused, saying to open a second request. Without either, a
  write is a request of its own, as before. Both are ignored when the write
  goes in at once.
- One open change per person, agent, and concept: the same agent writing
  the same concept again replaces its change (`replaced`); another agent of
  the same person files its own.
- **Who approves.** The library's Admins; its Editors too when "Editors can
  approve too" is on (Settings › Library). Nobody approves their own
  request while someone else could: an Editor never, an Admin only as the
  library's only Admin. Agents never approve: `decide` is refused for
  every proposal while the library approves changes ("This library
  approves changes on the dashboard: a person approves or rejects each one
  there. An agent can't decide them (it may withdraw its own request).").
- **Decisions.** Approve (the whole request, or one change of it), reject
  (with an optional reason), or send back with a note: the request stays
  open as `changes_requested`, and once its agent writes again with
  `request_id` it waits for review again. The requester is emailed each
  decision (unless their report email is off), and those who approve get
  at most one email an hour while requests wait.
- **Out of date.** If a change's concept changed after the request (or is
  gone, or a new concept's id was taken), approving marks the request
  `out_of_date` and applies none of it: its agent writes it again from the
  current text (with `request_id`), or the reviewer rejects it.
- **The agent's own.** `review_shelf`'s `your_requests` lists the caller's
  newest 20 requests, a request of several as one: `request`, `title`,
  `message`, `state` (`waiting`, `changes_requested`, `out_of_date`,
  `approved`, `rejected`, `withdrawn`), the reviewer's `note`, and
  `changes` (each `{ change, kind, id, new_id?, state, conflict? }`). `status`
  counts the caller's sent-back and out-of-date requests in
  `libro.for_agents`. `decide` with `withdraw` and a request's id takes it
  back (its own agent only).
- On approval each write is made then, as its agent's revision, with the
  approver as `approved_by` in the concept's history and the request on the
  revision. An approved change can be reverted on the dashboard: a new
  revision back to the version before it (a request in turn, when the
  person reverting can't approve). A deletion can't be reverted.
- `set_term` is refused: "This library approves changes, so an agent can't
  change its thesaurus. Propose a synonym instead (`propose` with kind
  `synonym`), and an admin decides it on the dashboard."
- Not held: `add_source`, deleting a kept source, `files_changed`, and
  Libro's cataloging.
- The shelf shows the requests as kinds `add`, `edit`, and `delete`, a
  request of several as one item with `changes`, its count.

A direct write can guard against another's in between: `update` with
`base`, the `updated_at` that `get_concept` returned. If the concept was
written since, nothing is written and the result is `{ conflict: true, id,
updated_at, note }`; read it again and write over the current text.
Without `base`, the last write wins, as before.

## Managing the library

An Admin's agent can do six of the dashboard's Settings changes with
`manage_library`, as its person, in the library it signed in to
(`convex/manage.ts`, the same rules as the dashboard's buttons):

| `action` | Arguments | What it does |
|----------|-----------|--------------|
| `rename` | `name` (at most 60 characters) | Renames the library; its slug, and so every agent's MCP URL, stays |
| `set_approvals` | `on: true` | Turns Approve changes on. `on: false` is refused: "Turning approvals off is done by an Admin in the dashboard: Settings › Library." Approvals are the check on agents' own writes, so an agent never takes them off |
| `set_editor_approvals` | `on: false` | Stops Editors approving change requests (only Admins approve). `on: true` is refused: "Letting Editors approve changes is done by an Admin in the dashboard: Settings › Library." More people approving loosens the check, so an agent never turns it on |
| `invite` | `email`, `role?` (`editor`, the default, or `reader`) | Emails that address a link to join; only that address can use it, for 7 days, and it holds a seat until then |
| `revoke_invite` | `email` | Revokes the invite waiting for that address: its link stops working, its seat is free, and its row and the address are deleted. The person isn't told |
| `set_role` | `person` (email, or a name only one member has), `role` (`admin`, `editor`, `reader`) | Changes their role; never the owner's (always an admin), nor your own (another admin changes it) |

- **A preview, then the change.** A call without `confirm` changes
  nothing and returns `{ preview, confirm }`: `preview` says exactly what
  will happen, in plain words ("Email an invite to maya@example.com to
  join "Acme" as an Editor (…). librocat sends it from mail@librocat.com,
  naming you as the one who invited them; its link works only for that
  address, for 7 days. It holds 1 of 2 free seats (5 on the plan) until
  they join or it expires."). The agent shows it to the person. It sends
  `confirm: true`, with the same arguments, only after the person has seen
  the preview and said yes; that call returns `done: true`. The server
  can't see that the person saw it, which is why turning approvals off
  stays on the dashboard. A change that's already so (the same name,
  the switch already on) returns `unchanged: true` and needs no confirm.
- **Admins only, by the library's own record.** The role is read from the
  library on every call, never from the arguments. Anyone else's agent is
  refused, and told whom to ask by the names the Admins gave: "Only an
  admin of this library can invite people. Ask Ada or Bo."
- **Invites.** An agent never reads the dashboard's share link
  (docs/cloud.md); it names the person instead, and librocat emails them.
  The emailed link works only for the address it was sent to (`team.accept`
  checks the signed-in email), for 7 days, once. Inviting the same address
  again replaces the earlier invite. An invite needs a free seat, counting
  the invites still waiting; on a plan of one seat it's refused ("invites
  need the Team plan"), and on librocat.com a library sends at most 20
  invite emails a day. Joining still checks the seats. An Admin's `status`
  lists the invites waiting, and so does Settings › Team, where an Admin
  revokes one too (`team.revokeEmailInvite`, the same `manage.ts` rules).
  An invite's row, with the address, is deleted when it's used, revoked,
  replaced, or after its 7 days.
- **Not here.** Removing a person, leaving, deleting a library or an
  account, billing, seats and plans, signing out, and disconnecting an
  agent stay on the dashboard. Nothing is written to History for these
  changes: History records concepts.

## Sources: attach documents and pictures, then catalog them

A kept source is what the library holds besides its concepts: a file someone
attached (a PDF, a document, a spreadsheet, slides, a picture), or the text of
what an agent read (a document, a web page, a transcript). librocat keeps text
and pictures, the things agents read: audio, video, and other files are
refused at upload, and a recording's transcript is kept as text instead. Concepts are the
knowledge agents wrote; sources are what they quote when a concept's summary
isn't enough, and what a teammate's agent reads when the original is on
someone else's laptop.

- **Attaching a file.** On the dashboard's Library › Sources, "Attach files" (drag
  and drop documents and pictures). From an agent with a shell, two steps:
  `add_source` with `file` (name, type, size) returns an `upload_url`; POST the
  bytes there (`curl -X POST -H 'Content-Type: <type>' --data-binary @<file>
  '<upload_url>'`, which answers `{"storageId": …}`), then `add_source` with
  that `storage_id`, the `filename`, and a `title`. librocat reads the text
  of PDFs and Office files itself. The file goes straight to storage,
  never through the MCP route. A web page the agent can fetch, it keeps as
  text with `location` (on paid plans librocat fetches a URL itself); a PDF
  at a URL, it downloads, then uploads. An agent
  that can't send a file's bytes (no shell to POST them) asks the person to
  drop it on Library › Sources, then finds it with `get_source` (files no
  concept cites come first).
- **What librocat does with it** (convex/attachments.ts), with no model: it
  reads the text where code can (text and code, HTML, PDF, Word, Excel and
  OpenDocument spreadsheets as CSV, PowerPoint and OpenDocument slides with
  their notes, OpenDocument text, RTF, EPUB) and splits it into parts of
  about a page. A picture is kept as a part of its own; a HEIC, WebP, GIF,
  AVIF, TIFF, or SVG picture gets a JPEG copy, so `get_source` and the
  dashboard can show it. A source reads `status: processing`, then `ready`;
  what it couldn't read it says (`note`). An agent's attaching doesn't count toward
  descriptions and tags; a file a person adds on the dashboard costs one a read when Libro
  reads it, about three pages a read, end to end (its `description` and `tags`, and the
  concepts it changes, convex/fileCatalog.ts).
- **Keeping text.** `add_source` with `title` and `text` keeps text an agent
  already has; it is split the same way.
- **Found by its title and its words.** `search` returns the matching
  sources after the concepts, as `type: "Source"` hits with their `part`:
  first the sources whose title matches (stemmed, like a concept's), then
  those whose text does; `sources: false` leaves them out. A picture or a
  scanned PDF has no words to match: give it a title that says what it
  shows, and the concepts written from it lead to it (`stored_sources`).
- **Citing it.** Put the returned `cite` in `sources` of each concept
  written from it: the page's URL, or `source:<id>`. `get_concept` lists a
  concept's kept sources in `stored_sources`.
- **Reading it.** `get_source` with `ref` returns the source, the concepts
  citing it, its `download_url`, and its first part (about a page); `part`
  reads on, and `query` finds passages (in one source, or in all without
  `ref`). A file's own part says what it is (`media`: a picture, or on an
  older source a run of PDF pages); a picture up to 1 MB also comes back as
  an image.
- **Its file.** A file's link is librocat's own (`/files/…` on the Convex
  deployment's site), signed, and lasts an hour or two: reading the source
  again gives a new one. A file over 16 MB comes as `download_parts`, links
  to fetch in order and join. On librocat.com
  each fetch counts its bytes against the library's file transfer a month.
- **When it changes.** Adding new text for a kept URL, or for an `id`,
  replaces the text (a file's own parts stay: add a picture's description
  this way) and puts the concepts citing it up for review, as `files_changed` does
  for code.
- **Room.** Files and text count together: 100 MB a library on Free, 5 GB on
  Individual, 25 GB on Team, and one file up to 50 MB on Free and 200 MB on
  paid plans (a self-hosted librocat has no cap). One source's text holds up
  to 2 MB, about 1,000 pages. Deleting a source deletes its file.
- **The reading list** (paid plans). `add_source` with only a URL as
  `location`, or "Save a link" on the dashboard's Library › Sources: librocat
  fetches the page and keeps its text. A source no concept cites yet is
  unread: `get_source` lists those first, and Libro's report names them.
- **Source watch** (paid plans). Libro's weekly review fetches again the kept
  pages concepts cite (up to 50 a review, each at most once a week). A page
  whose text changed replaces its copy, and Libro reads what changed against
  each citing concept's title and description: the ones it judges affected
  come up for review, with a proposal on the shelf naming the page. When Libro's model
  can't be asked, every citing concept comes up.
- **What librocat fetches.** Only those two, and only public http(s) pages
  (`convex/fetchGuard.ts`): never a private or link-local address, checked
  again at connect time and on every redirect, at most 10 s and 5 MB a page,
  HTML or text. A Convex deployment with `LIBROCAT_FETCH_PRIVATE=1` allows
  private addresses (the e2e suite sets it).

## Notes

- **Shelves.** `search` and `list` take `shelf` (the leading directory of
  concept ids, `"acme"` for `acme/...`): one library, many shelves. A project
  reads its own shelf first and the whole library second. `list` with
  `format: "shelves"` lists the shelves with their counts, so a writer
  files into one that exists before starting another (the librocat-write
  skill says so). Split a library only when access must differ (docs/okf.md
  §Shelves).
- **Several libraries.** An agent works in one: the library its person
  picked when they approved it (else their default library), or the one
  `/mcp?library=<slug>` names, which wins. `status` says which library this
  is (`library`) and lists the others (`libraries`). See docs/cloud.md
  §Several libraries.

- **Author entry** (Cutter's object D). `search` and `list` take `author`:
  only concepts that writer wrote: everyone who wrote a revision (the
  cataloger aside), a member by email (or `human:<email>`), `me`, an agent
  by its name (`Claude Code`), or `process:libro`. `get_concept` lists them
  as `authors`, people by email.
- **Writes** (`ingest`, `update`, `delete`) edit Convex rows and
  update the index in the same call. Every write also appends a revision.
- **`possible_duplicates`.** When `ingest` creates a concept (not when it
  overwrites one, and never on `update`), it first asks the catalog index
  for the existing concepts nearest to the new one's title and description:
  stemmed, through the thesaurus, the title's words first. Up to 3 come
  back, not deprecated and never the thesaurus, as `{ id, title,
  description }`; with none, the field is left out. librocat calls no model
  for it: the agent that wrote the concept judges whether one is the same
  subject, and `update`s it (deleting the new one) or `propose`s a merge.
  A batch compares its first 20 concepts, so one request reads a bounded
  part of the index.
- **Revisions.** `get_concept` with `history: true` reads the revisions
  table: `history[]`, newest first, each with its `revision` (the sequence
  number), `kind`, and who wrote it. `get_concept` with `revision` returns
  `{ id, revision }`, that revision's `frontmatter` and `body`.
- **`delete`** removes one concept. Links from other concepts to it become
  broken links (`review_shelf`'s `weeding` lists them) until you fix or remove them.
- **Ids are never reused by default** (a library's accession numbers,
  Dana, ch. XIX). A deleted id, and the old id of a renamed concept, are
  retired: `ingest` never derives one again (it bumps to `-2`), and reading
  one says what became of it (`concept not found: x (deleted on 2026-09-20
  ("Title"))`, or `(renamed to y on …)`). An explicit `id` may still take a
  retired id; the result says so in `reused`. The library keeps them per
  workspace and writes them into the export as `log.md` (OKF's update log).
- **Supersession.** `update` with `superseded_by` retires a concept in favor
  of another (a "see" reference): status becomes `deprecated` unless given,
  `get_concept` and `search` return `superseded_by`, and `search` sinks
  deprecated hits below live ones unless you filter on `status`.
- **Thesaurus.** The controlled vocabulary lives in one concept (`thesaurus`,
  type `Thesaurus`, `terms` in frontmatter), shaped like a library thesaurus
  (ANSI/NISO Z39.19): broader (BT), narrower (NT), related (RT, "see also"),
  and use-for (UF) terms, plus a scope note (SN) per tag. Writes map
  `use_for` synonyms onto the preferred tag; `search` expands a preferred
  tag with its narrower terms and a synonym with its preferred tag; a `tag`
  filter on `search` or `list` includes every narrower term below the tag.
  Cataloging reads scope notes when it picks tags, and files under
  the most specific tag (a broader tag goes when a narrower one applies).
- **The ready-reference file.** Every `search` is filed as a
  question, with what it found and the concept the agent opens next (its
  answer). Asked again, the question gets that answer as its first hit,
  marked `ready_reference: true`. What found no answer is in Libro's report
  (every week on paid plans, once a month on Free). Questions are kept 90
  days; one that looks like it carries a secret is never kept.
- **Review dates.** `stale_after` (OKF's lifecycle field) is when a concept
  should be checked again: an ISO date such as `2026-12-31`, set on anything
  time-bound (a plan, a price, a version, an owner). Every summary in
  `search`, `list`, and `get_concept` carries `stale_after` and `stale`
  (true once the date has passed), so an agent can tell a concept that may
  be outdated. `review_shelf`'s `weeding` lists them under `stale`, and Libro puts each
  on the review shelf. The library also suggests dates: after each review, Libro
  reads what changed and proposes a review date, the day after a date a
  concept writes out, or as Libro finds it states a schedule, a price, a
  version, or an owner. `decide` may set another date. `update` with `verify: true`
  records an OKF `verified` event (who checked, when) and moves a date that
  has passed 90 days ahead, unless you give a new `stale_after`.
- **Lists of additions.** The root finding aid (`list` in Markdown, the
  bundle's front-page `index.md`) opens with "New in the last 7 days":
  what arrived, newest first, from each concept's creation.
- **Code links** (#24's stale detection). `ingest` and `update` take
  `sources`: the code or documents a concept describes, as paths from the
  repository root (`src/auth/login.ts`; a directory ends in `/`) or GitHub
  and GitLab links, stored as OKF `sources` (§5.1). To catalog a repository,
  the agent reads it and `ingest`s a concept per module or component, naming
  its files in `sources`. After a commit, merge,
  or pull request, `files_changed` with the touched `paths` puts every live
  concept whose `resource` or `sources` cover one up for review: its review
  date becomes now (so `stale: true` everywhere), the matching sources get
  `last_modified`, and the library files it on Libro's review shelf
  with the file and commit (once, however often it is reported). `shelf`
  limits it to one project's concepts. The agent calls it after a commit,
  with the changed paths; there is no Git hook.
- **Catalog provenance.** When cataloging fills a blank
  description or tags, the concept's frontmatter says how in `cataloged`:
  `description: transcribed` (a sentence copied from the body) and `tags:
  selected` (from the library's vocabulary), with the model in `by`. Older
  concepts may say `generated`, from before cataloging stopped writing. The
  entry goes when a writer changes that field.
- **Body cap.** A concept body is at most 16 KB on librocat.com (64 KB
  self-hosted); the error says "summarize, split, and link". Its catalog
  record (title, description, tags, sources) holds at most 4 KB, and it
  links to at most 200 concepts (16 KB and 1,000 self-hosted); the
  thesaurus holds at most 64 KB.
- **Lifecycle `status`** is `draft`, `stable` (default), or `deprecated`.
  `ingest` and `update` take it; anything else is refused before the tool
  runs. `search` and `list` filter on it.
- **`status`** (the tool) reports `links`, `plan`, `max_concepts`,
  and `index_credits`, and on librocat.com `monthly` (what's left of the
  library's calls, writes, and file transfer a month). Its `team` is
  `{ people, agents, members }`: each member's `name`, `role`, and agents,
  each `{ app, last_connected }` (a day; an agent's use is recorded at most
  hourly). What an agent reads depends on its person's role:
  - An Admin's agent reads every member's email and agents, and
    `index_credits` in full, pay-as-you-go's spend and cap included.
  - A Reader's or Editor's agent reads its own entry in full (`you: true`);
    of the others only a name (never an email; "A teammate" when they gave
    none), the role, and how many agents they have; and of `index_credits`
    only `period`, `included`, `used`, and `remaining`.
  `manage_library` changes the library's name, Approve changes, invites,
  and roles, for an Admin's agent; removing people, payment, approving a
  change request, disconnecting an agent, and deleting stay on the
  dashboard.
- **Rate limits.** Writes and searches are limited per library, per minute
  (Free 60, Individual 300, Team 600). Over the limit, the call says when to
  try again. On librocat.com every call also counts against the library's
  calls a month by what it reads: once, and once more per 256 KB past the
  first (docs/cloud.md).
- **Bounded reads.** `search` returns at most 50 hits; a concept's `links`
  and `graph` read at most 100 links each way; `review_shelf` lists the oldest
  100 open proposals, and `status` counts them up to 100; `weeding` lists
  at most 200 of each kind. A pass over a big library (`weeding`, `list` in
  Markdown, `files_changed`) covers 5,000 concepts or about 4 MB and says
  what it covered.
- **A move** (`update` with `new_id`) is authority control from library science: it moves the concept
  and rewrites every inbound link (and pins the moved body's relative links),
  so a rename never orphans a link. A concept more than 500 concepts link to
  isn't moved (each linker is rewritten in one transaction): write the new
  one and supersede the old.
- **`status`** also returns `by_type` and `by_tag` counts — the live
  vocabulary. Agents check it before coining a new type or tag.
- **Circulation.** `get_concept` records `last_accessed_at` and
  `access_count` per concept — the usage signal behind "never retrieved"
  weeding — and reports `indexed_at` when automatic indexation filled the
  record.
- **Automatic indexation.** An `ingest`/`update` that leaves a concept
  without a description or tags schedules the cataloger (Libro), which spends
  one of Libro's credits on librocat.com (see [pricing](https://librocat.com/#pricing))
  when it fills something, and gives it back when it can pick nothing: that
  field stays blank for the agent to write.
- **Errors** come back as a JSON `{"error": "..."}` tool result marked
  `isError: true` (MCP's tool-error result), never a crash. A held write
  (`proposed: true`), a preview, or an empty search is not an error.
- **Ids are confined.** An id that escapes the bundle (`../x`) is refused, and
  ids that map to OKF-reserved filenames (`index.md`, `log.md`) are refused or
  bumped.
