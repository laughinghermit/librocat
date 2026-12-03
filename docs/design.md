# Design

The one reference for librocat's screens. Follow it as written; where it
is silent, do what shadcn/ui does.

**shadcn/ui is the reference for every layout and component decision**:
the shell (its sidebar blocks, `sidebar-07`), a header row, a dialog, a
table's rows, a breadcrumb, an empty state, pagination, the account and
library menus. Take its structure, anatomy and behaviour, build it from
our own wrappers in `src/components/ui` (UI SDK underneath), and where
its look and our tokens differ, our tokens win.

## The north

**The dashboard functions and looks like an IDE, simplified: an IDE where
you don't write anything, for memory and context management. You browse
folders and files, review change requests, and add files.** Explorer =
Concepts and Files (tree | document, its facts beside the text). Source Control = Needs you
(change requests with M/A/D marks and side-by-side diffs, decisions on a
row). Timeline = History. Search = the header's field, with Ask Libro
beside it, a librarian at the desk (Ctrl/⌘ K focuses it); no command
palette. New file = Add (a kept file or a web page; concepts come from
agents or "Request a change"). Simplified means no tabs or split
editors, no status bar, no activity bar, no settings JSON, no terminal:
one tree and one document: two panes. Between an IDE-familiar
behaviour and something novel, take the IDE-familiar one (shadcn's
layout as the visual reference, UI SDK underneath). This settles ties.

- librocat is "The open-source shared knowledge base for AI agents."
- Three promises: memory that lives outside your agents, so it's **always
  current** (Libro keeps it current); you **switch freely** between agents
  (Claude Code, Codex, Grok Build, Copilot) and keep your context; it's the
  **same for everyone** on the team.
- Agent-first: agents do the knowledge work through MCP. A person comes to
  the dashboard to see what's there, decide what needs them, and manage
  access and billing. So the dashboard is two places, the Library and
  Settings, and the Library is a file explorer: a tree of four roots
  (Needs you, Concepts, Files, History) beside the one thing that's open.
- The look: simple, minimalist, premium; white with the logo's green; no
  helper sentences; when in doubt, show less. It is coherent because every
  screen is composed from the same few templates below.

The test for anything on a screen: does it help a person see what's
there, decide what needs them, or manage access and billing? If not, cut
it or quieten it.

## Rules

1. **Compose, don't style.** A page places shared components in a
   template. It sets no colour, radius, border, font size or one-off gap.
   `pnpm run lint` enforces most of this (`apps/web/.oxlintrc.json`).
2. **A wrapper's look is shadcn/ui's for that component unless this file
   names a difference** (see "Differences from shadcn/ui"). The wrappers in
   `src/components/ui` are our files over UI SDK (`@ui-sdk/react`); only
   they import it. State is styled by the SDK's attributes (`data-open:`,
   `data-selected:`).
3. **A screen is read at a glance.** One place open at a time: a folder's
   list or one file, alone in the pane with its facts beside it;
   nothing opens in place under a row or over a list.
   A list shows one screen: every list pages to the window (see "Every
   list pages to the window"), a concept's latest 5 versions then "Show
   all". No list renders an
   unbounded number of rows, and a library that grows gets more folders
   and pages, never a longer screen.
4. **Two row heights, everywhere.** A folder's row is two lines (its name,
   then one muted line that says what's in it, cut with an ellipsis; its
   count and date in their columns); a file's row is one line (its name, at most one badge, then
   its columns). Concepts' folders and Files' kinds are folder rows; the
   rest lives where the row opens. Needs you and History are one list each,
   with no folders. Needs you's rows stay one line: an item's one sentence
   follows its name and chips on that line, muted, cut short with the
   whole as its tooltip (`ListRow.gist`; hidden on a phone).
5. **No redundancy.** Nothing is said or offered twice on a screen: no
   label repeating its heading, no badge repeating the line, no meta line
   repeating the row, no two controls going to the same place, no toast for
   a change the screen already shows.
6. **Fewest clicks.** A step that isn't a decision goes. A decision is on
   its row, in the same column down the list; a list is ordered from its
   column headings (no Filter, no chips, no Apply); only a destructive
   action asks to confirm; a menu with one item is a button.
7. **One line of words.** A section's note is one short sentence. Detail
   that matters legally or rarely goes behind one link ("Every limit",
   "If a plan ends").
8. **People by name.** A person with no name is the part of their email
   before the @ (`Who`, `shortWho`), the whole address in a `title`. Only
   Settings › Team shows emails in full.
9. **Phone is a requirement.** Every screen works at 390 and 360 wide: no
   sideways scroll, nothing that matters truncated, every control at least
   44px to touch (`hit-area`), row buttons under the row's text
   (`ItemActions wrap`), a header's actions under its meta line, sections
   in one column, facts and diffs wrapping (no tables to squeeze), dialogs
   and menus inside the viewport with their buttons in reach.
10. **Still and instant.** Moving in the tree, paging, sorting, opening
    and going back keep the side bar and the pane's header row where
    they are (one layout holds the side bar). No `loading.tsx`, no skeletons or grey
    placeholders: what's on its way shows as "Waiting" says below, and
    the screen stays until it's here.
11. **Requests cost** (AGENTS.md): no prefetch on dashboard links, one
    counted call for the place a navigation opens, and the tree's roots
    once for the layout. A folder's children load the first time its
    branch opens and are kept; nothing is fetched on hover and nothing
    polls.
12. **Every control is one a browser agent can read** (docs/cloud.md,
    "The dashboard's page tools"): a UI SDK component labelled in the words
    people see (its text, or `aria-label` for an icon), with an id from
    `src/lib/agent-policy.ts` spread as `agentMark("…")` (a menu's on its
    trigger). A dashboard link is a `NavLink` (`ui/nav-link.tsx`;
    `ButtonLink` from `nav-button-link.tsx`, `Paged`, the tree, a
    grid's rows use it);
    collapsibles and tabs are marked in their wrappers, `SaveField` and
    `ConfirmButton` take a `control`. A new control takes an id from the
    right tier (free, or ask first for anything that changes something)
    with its tests; without one the agent is refused. A value only the person may read (an invite
    link) sits in `data-agent-hidden`.
13. **UI SDK first: nothing is hand-written where UI SDK ships the
    behaviour.** Before writing interaction code, check UI SDK's parts and
    controllers (`node_modules/@ui-sdk/react/docs/llms.txt`); hand-write
    only what it lacks. A list's pager is its Pagination
    (`ui/pagination.tsx`), a form row its Field (`ui/field.tsx`), a file
    button its File Input (`ui/file-input.tsx`). Adopting a part never
    adds a control, an option, an animation or a state to the screen.
14. **Two panes: tree | document; facts sit beside the text, never a
    pane.** Nothing opens or closes but folders and a narrow window's
    menu: no collapse button, no resize handle, no facts toggle.
15. **The header row holds only global things and is pixel-identical on
    every Library screen: [breadcrumb] … [search field + Ask Libro
    button, centred as one unit] … [+ Add]. No page actions in it.** An
    action sits on what it acts on (a document's title line, a file's
    buttons, a row's menu, a list's heading); Connect shows in the row only until an
    agent has connected. A dialog several triggers open is one dialog
    with UI SDK's dialog controller (`library-dialogs.tsx`), not one
    copy a trigger. The green dot is on the same rows on both sides:
    the tree's, and the list's Needs you cell before its words.

## Tokens (`apps/web/src/app/globals.css`)

| What | Class or token | Use |
| --- | --- | --- |
| Page width | `frame` (75rem, 16px gutter, 24px from `sm`) | The public header, footer and sections, the public Connect page. The explorer takes the window's whole width instead |
| Pane container | `pane-block` (`--container-pane`, 80rem, centred, at least 2rem from the pane’s edges from `md`) | The dashboard pane's one container: the header row's content, every list, every document, Settings, Connect and New library. The breadcrumb's left edge is the list's and the document's; Add's right edge is theirs; the search is centred in it. Below 80rem + 2rem it fills the pane inside its 16px padding. Only the header row's hairline spans the pane |
| Reading width | `max-w-reading` (40rem) | Prose: an opened concept's text, legal pages, a section's note |
| Form width | `max-w-form` (22rem) | The auth column, a single-field form (`SaveField`) |
| Between sections | `gap-section`, `py-section`, `pt-section` (2rem) | Under a header, between sections, between a body and its sections |
| Between a pane's parts | `py-part`, `pt-part` (24px) | Between Settings' sections and a document's parts (`Section`) |
| Inside a section | `gap-inner` (1rem) | Between the things a section holds |
| Tight | `gap-2` (8px), `gap-1` (4px) | A title and its meta line; a heading and its line; a row's title and line |
| Section's left column | `--spacing-aside` (15rem) | `Section` only |
| Ink | `text-foreground` | Titles, values |
| Secondary | `text-muted-foreground` (`oklch(0.54 0 0)`: 5.1:1 on white, 4.6:1 on `muted`) | Meta lines, notes, a row's line, who and when. With ink and green, the only three text colours: no `/60`, `/80` tints |
| Hairline | `border` (one colour) | Between rows and sections, around controls |
| Hover, chosen pill | `bg-muted` | Rows (`/40`), ghost buttons, the chosen pill |
| Accent | `bg-primary`, `text-primary`, `ring` | The one filled button, links, focus, progress, the Needs you dot |
| Failure | `text-destructive`, `Badge variant="destructive"`, `Alert variant="destructive"` | What failed, a limit that is near; the confirm step of something that can't be undone |
| Radius | `rounded-lg` 10px controls and boxes; small controls 8px; `rounded-xl` 14px cards and dialogs (a ring, not a border) | From the wrappers; never on a page |

No hard-coded greys or hex colours. Nothing sets `.dark`.

Type, one class per level, never `text-2xl` and the like on a page:

| Level | Class | Where |
| --- | --- | --- |
| Display | `type-display` | The landing page's headline only |
| Title | `type-title` (Literata 30px; 32px in the dashboard) | A page's name (`PageHeader`, `AuthPanel`, public pages) |
| Subtitle | `type-subtitle` (Literata 20px) | A dialog's title, a page-size empty state, a landing promise |
| Heading | `type-heading` (Plex Sans 16px medium) | A section's name |
| Entry | `type-entry` (Literata 16px) | A title inside a block (Libro's answer, `ItemEntryTitle`); an explorer row's name is `text-sm` |
| Lede | `type-lede` (18px, muted) | Under a public page's title |
| Body, secondary | `text-sm`, `text-xs text-muted-foreground` (14px and 12px on the site, 15px and 13px in the dashboard) | Rows, forms, notes; a row's gist, table heads, fact labels |
| Mono | `font-mono` | Only what a person copies: a command, a path, an id, code in a diff |

**The scale**, one for the dashboard, on a 4px baseline, from the
wrappers (a page never sets these). Every size is a whole pixel (the
root stays 16px), and only the serif titles have letter-spacing. The
dashboard's type is one step over the site's: `globals.css` sets
`--text-xs` 13px, `--text-sm` 15px, `--text-base` 17px and the title's
32px on the dashboard's page alone (`html:has([data-explorer])`, its
menus and dialogs too), so `text-sm` means 15px there and 14px on the
landing, sign-in and legal pages, which don't change. Nothing in the
dashboard is under 13px.

| Element | Height | Size / line height | Weight | Colour |
| --- | --- | --- | --- | --- |
| Header row | 56px (`h-14`), its hairline the pane's width | | | |
| Header controls: search field, Ask Libro, Add (and Connect) | 36px (`h-9`, `default`) | 15px / 22px | 500 (field text 400) | ink; Ask Libro on is green |
| Breadcrumb | | 15px / 22px | 400; the last crumb ink | muted, last ink |
| Pane top padding | 16px over the content (`pt-4`) | | | |
| Tree row, Settings nav row | 36px (`h-9`; 44px to touch), 4px apart, 16px more indent each depth; the chevron's press area 24px | 15px / 22px | 400; the selected row 500 on `bg-selected` with a 2px green bar at its left edge | ink |
| List column heads | 40px (`h-10`) | 13px / 18px | 500 | muted |
| List row | 44px (`h-11`); 48px on a phone | 15px / 22px | name 500, cells 400 | ink; cells muted |
| A folder's row (name and its line) | 60px (`h-15`) | 15px / 22px over 13px / 18px | 500 / 400 | ink / muted |
| A row's gist, a count | | 13px / 18px | 400 | muted |
| Row buttons | 32px (`sm`) | 15px | first answer `outline` 500; second `subtle` 400 | ink; second muted, ink on hover |
| Decide slots | first 96px (`w-24`), second 80px (`w-20`) | | | hold "Still true", "Set date", "Withdraw" / "Dismiss" at 15px |
| Chips (`Badge`) | 20px | 13px / 18px | 400 | ink |
| Meta: who and when, under a title | | 13px / 18px | 400 | muted |
| Fact label / value | | 15px / 22px | 400 | muted / ink |
| Menu item | 34px (6px over and under) | 15px / 22px | 400 | ink |
| Section heading, a Settings legend | | `type-heading`: Plex Sans 16px / 24px | 500 | ink |
| Document and page title | | `type-title`: Literata 32px / 40px, -0.025em | 500 | ink |
| Dialog title | | `type-subtitle`: Literata 20px / 27px | 500 | ink |
| Reading body, in a document | | 17px / 28px (`text-base`), at most 42rem (`max-w-reading`, about 72 characters); code in it 15px | 400 (its headings 500) | ink |
| Links, what waits | | as the text | as the text | green (`text-primary`) |
| Button `default` / `sm` / `xs`; input | 36 / 32 / 24px; input 36px | 15px (xs 13) | 500 | |
| Pager row | 56px (`h-14`), at the pane's foot | 15px | | |
| Icon; icon to its text | 16px; 8px (`gap-2`) in the tree, lists, buttons, facts and menus | | | |
| Gap between a pane's parts | 24px (`part`) | | | |

Round A's scale (2026-12-02) had 14px interface text, 12px meta, a 16px
body at 40rem, a 30px title, 32px tree rows, 36px column heads and
40px list rows (56px a folder's). Before it: tree rows 36px with a 14px indent step and `/80`
ink, header controls 32px, a list's names 400, chips 12px/500, the meta
line 14px, an icon 14px from a row's name, a menu's 6px, a 61rem block
for documents and Settings beside a 72rem one for lists, and the header
row's content across the pane's whole width.

## Components

**Buttons** (`ui/button.tsx`)

| Variant | Use |
| --- | --- |
| `default` (filled green) | The screen's one primary action |
| `outline` | Every other action |
| `ghost` | The way back |
| `subtle` | A row's way out beside its outlined decision (Dismiss, Reject, ⋯): muted words at 400, ink on hover |
| `secondary` | A button inside a field (Save a link) |
| `destructive` | Only the confirm step of something that can't be undone (`ConfirmButton`) |
| `link`, `quiet` | Text with no box: a link in a sentence, a quiet foot link |

| Size | Use |
| --- | --- |
| `xs` (24px) | A copy button inside a field (`icon-xs`) |
| `sm` (32px) | In rows (a grid's action column), section actions |
| `default` (36px) | Forms, Settings' rows, and the header row (the search field, Ask Libro, Add, Connect) |
| `lg` (40px) | Not used in the dashboard |
| `xl` | Only the landing page |

Buttons in one row are one size.

**The explorer** (`explorer.tsx`, `explorer-pane.tsx`, `explorer-list.tsx`)

- `ExplorerShell`: the dashboard's shell, shadcn's `sidebar-07` on our
  parts, **two fixed panes**: from `lg` (1024px) a side bar the window's
  height at a fixed width that steps with the window (16rem; 18rem from 1280; 21rem from 1536: `w-64 xl:w-72 2xl:w-84`), always there (no collapse
  button, no shortcut, no resize handle), beside the pane. Side bar header:
  `LibrarySwitcher` (the cat mark, the library's name, its plan and your
  role; its menu lists every library, then Connect an agent, Export this
  library (its parts beside it) and New library). Content: the tree. Footer: `AccountMenu` (avatar, name, email;
  its menu opens beside it: Settings, Team, Billing, Account, Connect an
  agent, then Sign out). Below `lg` the pane is the screen and the side
  bar is a `Drawer`, opened by the menu button ("Side bar") at the left
  of the header row and closed when a place is chosen.
- `PaneBar`: the pane's one header row (shadcn's `SidebarInset` header,
  VS Code's command center). **The header row holds only global things
  and is pixel-identical on every Library screen: [breadcrumb] … [search
  field + Ask Libro button, centred as one unit] … [+ Add]. No page
  actions in it.** It is a grid of three
  (`grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`): the breadcrumb's cell (after the menu
  button and a short rule below `lg`) has the row up to the search, the
  field and Ask Libro sit centred as one unit (the field 14rem from `md`,
  18rem from `lg`, 24rem from `2xl`), and the right cell holds Add, the
  last thing on every screen (a Reader has none). The one exception:
  while no agent has ever connected to this library, a green (default)
  "Connect" sits just left of Add; once one has, nothing. Every control
  in the row is `sm` (32px); a browser test checks the field's, Ask
  Libro's and Add's x and width, and the pair centred within 1px, are
  the same on a list, a document, a file, Needs
  you and History. Settings' row is the breadcrumb alone. A phone keeps,
  in order, the menu button, the place's name, a search button and Add;
  the search button opens the field and Ask Libro (its sparkle alone,
  named all the same) across the whole row, with a Close button.
  The pane's content is the page's `<main>` landmark.
- **Where a page's actions live instead**, each on the thing it acts on:
  a document's "Request a change" at the right end of its title's line
  (outline, icon and word); a kept file's buttons under its title (Open
  in browser, Download, then Delete, last and quiet); a folder's Request
  a change in its row's right-click menu. Connect an agent (one
  dialog, `library-dialogs.tsx`) opens from the library's menu, the
  account's menu, Settings › Team's Agents, an empty library's own
  button, and the header's Connect while no agent has connected. Copy
  link is a row's right-click menu.
- **The search** (`header-search.tsx`, `ui/search-bar.tsx`): a field
  labelled "Search" (UI SDK's Autocomplete) and, right beside it, the
  "Ask Libro" toggle (`ui/toggle.tsx`), the field's height. ⌘K / Ctrl K
  focuses the field; Settings has no field and no shortcut.
- `ExplorerTree` (`ui/tree.tsx`): an IDE's file tree. Concepts has its
  folders and Files its kinds, with files under them. **Concepts' top
  level shows only folders, always:** concepts whose id has no folder are
  listed under one virtual folder, "Unfiled" ("Concepts not in a folder
  yet."), last, shown only while one exists; it behaves as any folder
  (address `/dashboard/concepts?unfiled=1`, tree value `concepts:unfiled`,
  neither of which a real folder can have; breadcrumb "Concepts › Unfiled
  › title"; Folder fact "Unfiled"). A display rule only: no id changes.
  **The tree shows groups, the pane shows items**, for all four roots:
  Needs you opens one level to its kinds ("Change requests", "Merges",
  "Confirm", "Retire", "Waiting for your agent"), only those with
  something in them, from counts the tree's own call already read (no
  read of its own). A kind is a leaf: choosing it narrows the list
  (`?kind=approve|merges|confirm|retire|agent`); Needs you itself shows
  everything that needs the person. Items are never tree rows: a row
  brought out (`?item=`), a request's page or a merge's marks its kind.
  All four roots open one level: Needs you to its kinds, Concepts to
  folders and files, Files to kinds, History to years. History is
  filed by year ("2026"), month ("December"), week ("Dec 1 – 6") and
  day ("Dec 2, 2026", the leaf, a calendar icon); year, month and week
  are folders, only periods with changes exist, newest first, no counts
  (`history-periods.ts` `periodChildren`, the one list the tree's
  children and the pane's rows both come from). Weeks start on Monday for everyone and are
  clipped to their month, so a day is under one month: Mon Nov 30 2026
  is the week "Nov 30" under November (a week of one day is named by that
  day), Dec 1 to 6 the week "Dec 1 – 6" under December. Days are the
  viewer's own (`?tz=`). Any level opens in the pane what's under it
  (`?from=&to=`) and is marked; a version's address reveals its year,
  month and week and marks its day. Each level's periods are one read when it first opens (a
  month's weeks and days together), or come with that screen's own
  read. **The tree and the pane never disagree**, a file explorer's
  contract (`lib/tree-press.ts`, one press for every row, roots and
  every depth): a row's name or icon always shows it in the pane (a
  closed folder also opens one level), even when the folder is open;
  its chevron (a 24px press area round a 16px glyph) opens or closes it
  in the tree alone, the pane and the mark unchanged; the name of the
  row the pane already shows opens or closes it, the only press on a
  name that folds. A modified press (Ctrl, ⌘, Shift, middle) is the
  browser's. The keys are the SDK Tree's: Up and Down move, Right opens
  then enters, Left closes then goes to the parent, Enter shows the row
  in the pane. The pane drives the tree back: wherever the person
  arrives (the list, the breadcrumb, a link, search, back and forward),
  exactly one row is marked, the one the pane shows (a document's own
  row, its folder open), only its folders open, and it scrolls into
  view. **The selected row** is unmistakable: `bg-selected` (a pale
  green, clearly darker than a hovered row), the name in ink at 500,
  and a 2px green bar at its left edge, the same in Settings' side nav;
  a folder folded over it wears the same look, so the mark isn't lost.
  The pane mirrors it: a row brought out (`?item=`), or the row the
  person came back from (Back, or the breadcrumb up), has the same
  background, its text all ink. A folder's children are read once,
  the first time it opens, the first 20 files with a "Show all N" row.
  **The tree starts closed.** With nothing remembered every folder is
  closed, the four roots too: four rows. **The tree shows no counts**, as
  an editor's doesn't: a row's right end holds only the green dot or a
  change's letter (the dot on Needs you while something needs the person,
  on each kind they decide, on Concepts when something waits inside). How many is in a row's name for
  a screen reader and the bridge ("Needs you, 11 items"), and in the
  lists' Items column. A root's own screen, and `/dashboard`, marks its row without
  opening it; folders open only when the person clicks. The one
  exception is an IDE's "reveal": landing on a deep address (a concept,
  a file, a request, a folder) opens just the folders above it. One
  level opens at a time (`lib/tree-open.ts`): a folder shows what's
  directly in it with its own folders closed, and closing a folder
  forgets everything open under it. **The tree opens along the path to
  what the pane shows, and stays as you leave it while you move around;
  a reload shows that path open and everything else closed.** Nothing is
  stored: the server paints the way down to the address open with its
  row marked, so nothing opens or moves after the first paint. A folder
  past the server's 12, a kept file kind, or History away from its own
  pages shows closed until pressed, since what's under it is read when
  it opens. Choosing a root or a file
  closes a phone's drawer.
- **The green dot** is the one mark, with one meaning, as an editor marks
  an uncommitted file: something here needs the person. **What needs the
  person is what they decide** (`decidesHere`, `needsYou` in
  `lib/explorer.ts`): an item theirs to approve, or their own request to
  withdraw; an Editor while the library asks an Admin to approve, and a
  Reader, have none. What waits for an agent never does: it has its own
  kind, with no dot. The dot, the root's count ("Needs you, 2 items"), a
  folder's "N waiting", and `/dashboard` opening on Needs you all follow
  this one rule. **One dot, the same on both sides** (`lib/needs-dots.ts`,
  from the tree's own read): a file carries it, and so does every
  folder above it, in the tree at its row's end and in the list at the
  start of its Needs you cell (between Name and Items), before green
  words: a folder's "● 3 waiting", a concept's "● Move" (its What in
  Needs you, from the one table, `NEED_WORDS` in `lib/need-words.ts`), a
  link to the folder or to the item. One can follow the dots from the
  root down to the file on either side. A concept that exists only as
  a waiting request carries its letter (A) in the same places. The tree
  still has no counts: they're in its rows' names for a screen reader
  and in the list's words. What waits keeps its place in the one order
  (below), so the dots line up row for row on both sides. The Needs you
  column shows on every page while anything in the folder waits, on
  whichever page. A
  concept's open page leads its notice with the same dot ("● A change
  is waiting · Review").
- `Pane`: `PaneBar`, then the place. `FileHead`: an opened file's title
  (`type-title`), one badge, one meta line.
- `Grid` (`ui/grid.tsx`): the one list, flex rows of fixed-width cells
  by kind (`path`, `where`, `what`, `change`, `wide`, `size`, `date`,
  `who`, `actions`), so a heading sits over its cells in every list. The
  name is the one flexible column, taking all the width the others
  leave; every other column is as wide as its widest content, capped (a
  date 6rem, What 16rem, a change's chip 7rem, Where 9rem, By 10rem), so
  a wide pane gives the name the room (about 21rem in Needs you at
  1280). As the list narrows (a container query on the list, not the
  window), a folder's path (Needs you's Where) goes first (under 72rem),
  then By (56rem), then the other Where columns (48rem), then the date
  (42rem). A chip or status label is whole or absent, never cut: Needs
  you's one chip ("Out of date", "Libro is sure") leads its What cell
  before the short ask, both whole (What is 16rem; a phone keeps the
  words, 9rem, and leaves the chip out; only a detail after them, "Move
  to …", may be cut); a folder's Needs you column (11rem) holds its
  longest words whole ("● Waiting for approval", "● Possible
  duplicate"); History's ("Updated", "Created", "Deleted since") is its What
  cell alone, and a status chip beside a name goes when the list is
  under 42rem. A cut name says all of itself in its tooltip. A column no row fills is
  left out. `GridColumn` is a heading, and a link when the list sorts by
  it, with one quiet arrow for the order in force; `GridRow` is 40px
  (44px on a phone), or 56px with a second line; `GridName` is the row's
  link (the whole row is its target; a row decided in place has no
  link), with a folder's muted line (cut to the name column),
  at most one badge, and a file's `gist` on the same line (Needs you); `GridActions` is the last column, a row's
  decision, and on a phone the row's second line. A folder's row has
  real columns under their headings, the same template as the files
  beside it: **Items** (how many it holds, a `count` cell) and the date
  that is true of the place (Concepts: **Changed**). No row ends in a chevron: the whole row is
  the link, its icon says what it is, and the last column ends at the
  pane's content edge, under Add. A `wide` cell takes the room the name
  leaves and runs to two lines before it is cut: nothing is truncated
  while there is room. A phone keeps the name and one column. Rows,
  hairlines and heading cells sit on the pane's content edges (the
  header row's: its first icon, Add's right edge); only a row's
  hover runs 8px into the padding. Right-click a row: Open, Copy link,
  Copy id, and on a folder Request a change.
- `ShortList`: the same rows in a Settings section (Members with their
  pictures, Invites waiting, Agents), a screen of them a page (below).
- `ExplorerList`: a `Grid` from rows, folders first, in `Paged`.
- `Paged`: a list a window's worth at a time, its page numbers centred
  on their own row at the pane's foot (below). A new order starts on
  page 1.
- `Details` (`ui/collapsible.tsx`): a file's one quiet disclosure, closed
  until asked for.
- `Capped`: a short list that isn't paged; "Show all N" brings the rest.
- `PaneLine`: **the empty state**, the same in every pane (an empty
  library, Needs you, a folder, Files, History, a search): `Empty` with
  the place's icon, one sentence, and at most one action, centred at
  the same height under the header row. `EmptyLine`: one muted line
  inside a page that has other things on it.

**Rows in sections** (`ui/item.tsx`)

- `Item variant="flush"`: a hairline row with `ItemActions wrap` for its
  buttons, under its text on a phone. Settings' rows are Fields
  (`SettingRow`), not Items.

**Sections** (`section.tsx`)

- `Section`: two columns from `md`: the name and at most one short line
  (or one link) on the left; on the right a one-line `note`, an `action`
  beside it, then the controls. One column on a phone. The public pages
  use it.
- **Settings follows shadcn's Field anatomy** (`section.tsx` on
  `ui/field.tsx`). `SettingsSection` is a `FieldSet`: its legend is the
  section's heading (`type-heading`), then at most one muted line (the
  part's own button at its right); a hairline between sections.
- `SettingRows` / `SettingRow`: a section's rows are a `FieldGroup`,
  evenly spaced, no hairline between them. A switch or an action is a
  horizontal `Field`: its name and one muted line at the left, the
  control at the block's right edge, stacking under them when narrow. A
  text field is stacked (`SettingRow stacked`): the name above, the
  field, the muted line under it. Buttons are `outline`; `destructive`
  only for what can't be undone (Empty, Delete). A setting never appears
  as a bare control, or as a line of words with no name.
- `Sections`: sections under hairlines. `ruled` when they follow a body
  that isn't a section.
- `Facts` / `Fact`: named values (a concept's folder, a link to it, and
  its tags; a change's fields as `before → after`). Not a table.
- `Notices`: a page's alerts, before its sections.
- `SaveField`: one value edited in place; Save appears once it differs.

**Other**

- `PageHeader`, `PageBody` (Settings; templates below).
- Tabs (`ui/tabs.tsx`): `line` for a page's tabs (Settings, a file's
  Preview and Text); `pill` for a choice of a few (a concept's Current or
  Proposed, `ToggleGroup`, Monthly or Annual).
- `Badge`: `outline` for a status worth a glance (Draft, Waiting, You,
  Owner); `destructive` for a failure. One a row.
- `Who`: a person or "person with agent", short.
- `ConfirmButton`: the one confirmation of a destructive action.
- `CopyButton`, `CopyField`, `Meter`, `Alert`, `Dialog`, `DropdownMenu`,
  `Card` (a self-contained object only: a plan, a document, a code field).
- `LogoMark`: the cat's head, the one mark in the app's chrome (the side
  bar's library row, auth, empty library, favicon). The dashboard shows
  no wordmark. The line drawing (`line`) is the landing
  hero's only.

## Templates

**The shell** (`app/dashboard/layout.tsx`, every dashboard page): no bar
across the window. The signed-out pages and the landing keep their own
header with the logo.

```
side bar (16 / 18 / 21rem by window, fixed) | pane
  [cat] Acme engineering|  Concepts › deploys      [Search    ⌘K][✦ Ask Libro]      + Add
        Team · Admin    |  Grid: folders, then files       as many as fit the window
  Needs you          10 |  "Connected to" under the list
  Concepts          120 |  Paged                           page numbers on the window's last line
    api  •              |
    deploys             |
  Files              12 |
  History               |
  [N] name              |
      email             |
```

**Settings** (shadcn's settings layouts: a nav at the left, the section
at the right) takes the same shell: the side bar's tree gives way to
"Back to library" and Settings' sections (Library, Team, Billing,
Account) as rows with the tree's own anatomy (its height, padding and
icon column: library, users, credit card, user; the same selected look),
"Back to library" the same row with its arrow over a hairline. The
header row is the breadcrumb alone ("Settings › Team", no search, Add or
Connect), and the page has no title or tabs of its own: it starts with
the section's parts, each a legend over its fields (`SettingsSection`,
`SettingRow`). New library sits in the pane under a header row that
names it.

**Connect** (`/dashboard/connect`) is a page of Settings' kind, in the
same container: the header row's "Connect" is its heading (no title of
its own, no serif), then three numbered steps (shadcn's Steps: each
`SettingsSection` with `step`, its number in a small circle before its
legend) and one more part. 1, Add librocat to your agent: the kind of
agent on line tabs (Coding agents, Desktop agents, Any other agent),
then that kind's agents on pill tabs over the block to copy (shadcn's
Installation: tabs over a code block with its copy button), the same
cards and the same commands as the public `/connect` (`connect-cards.tsx`
on `site.ts`, one source; Any other agent leads with the one address).
2, Sign in: one line, what happens the first time. 3, Try it: one
prompt to copy (first-run's). Then Connected agents: whether one has
connected, and Settings › Team, where they're listed. The Connect dialog
keeps its one row of agents (`connect-panel.tsx`). On a phone the steps
stack and a block to copy scrolls inside itself.

**One container.** Everything in the pane sits in one centred container
(`pane-block`, 80rem): the header row's content, lists (Needs you, a
folder, Files, History, a search), a document, every Settings page, New
library. The breadcrumb starts where the list and the document start,
Add ends where they end, and the search is centred between. Narrower
than that (1280 wide with the tree), the container fills the pane inside
its 16px padding. Settings' tables (members, invites, agents) span it;
a single field stays at `max-w-form`.

**A work page** (a change request, a merge) is not prose and not a
list, and spans the container exactly as a list does, no width of its
own. Inside it, words keep a measure
and stay left: a description or a note at `max-w-measure` (72ch), a diff
or a proposed text at `max-w-diff` (100ch).

It takes the window's whole width and height; the pane scrolls, the tree
scrolls, the page doesn't. One scroll container each (the pane under
its fixed header row, the tree), both with the one
quiet scrollbar (`scroll-quiet` in globals.css, as shadcn's ScrollArea
looks: 8px, a thumb in the border colour, no track, no arrows, its room
always kept): the container takes `pr-2` against `pl-4`, so content sits
16px in on both sides, open or folded, and ends under Add's right
edge. The dashboard opens on Needs you when
something waits for the person, else on Concepts.

Every place has one address, built by one function
(`src/lib/location-url.ts` `locationHref`, which `hrefOf`, Ask Libro's
replies and `show` all call), and `goTo(location)` (`useGoTo`) reaches
any of them:

| Place | Address |
| --- | --- |
| Concepts' root | `/dashboard/concepts` |
| A folder | `/dashboard/folders/<path>` |
| A concept | `/dashboard/concepts/<id>`: the document (`/dashboard/folders/<dir>?open=<id>`, from the panel's time, goes there) |
| Needs you, one kind, an item on its row, an item with a page | `/dashboard/needs`, `?kind=<approve\|merges\|confirm\|retire\|agent>`, `?item=<id>`, `/needs/approve/<request>` and `/needs/merges/<id>` (`/needs/<group>` redirects to `?kind=<group>`) |
| Files, a kind, a file | `/dashboard/files`, `/files/<kind>`, `/files/<kind>/<id>` (`/files/all/<id>` when the kind isn't known; `?open=<id>` goes there) |
| History, a year, month, week or day, one change of it | `/dashboard/history`, `?from=<YYYY-MM-DD>&to=<YYYY-MM-DD>` (the old `?day=` and `/history/<day>` redirect to that day's span), `/history/<day>/<revision>/<concept id>` (its day marked in the tree) |
| One change of a request of several | `/dashboard/needs/approve/<request>#<change>` (its section of the request's page) |
| A search, with Libro's answer | `/dashboard/search?q=`, `&ask=1` |

A list's order and page ride in the query (`?sort=name`, `?page=2`).
Links from before the explorer (`?tab=`, `?shelf=`, `/dashboard/review`,
`/dashboard/libro/<id>`, `/dashboard/sources/<id>`) redirect to these
(`legacyHref`); the old filter keys are ignored.

**One order of names.** Everything that is a list of names is A to Z,
the same in the tree and the pane: case ignored, accents folded, numbers
by value ("api2" before "api10"; `@librocat/core/order`, one function,
stored as `titleKey` where an index pages it). A folder lists its
folders, then its files, each A to Z, Unfiled last at the root; a
concept that exists only as a waiting request comes after the files, on
both sides. Name's heading shows the order (ascending) and flips it to Z
to A, Changed sorts newest and oldest, for that visit; the tree stays A
to Z. Files' kinds and the files in each, Needs you's kinds (Change
requests, Confirm, Merges, Retire, Waiting for your agent), a concept's
tags, sources and related concepts, a folder's "Connected to", the
libraries, Settings › Team's members, agents (by app, then whose) and
invites are A to Z too. Not A to Z, on purpose: the four roots (fixed),
History and its periods and a concept's versions (newest first), Needs
you's items within a kind, search results (by match), roles (Admin,
Editor, Reader: a rank), pagers, the agent tabs and the ready questions
(authored order).

**A folder** lists its folders first, then its files, A to Z. Its
columns are its root's:

| Root | Columns |
| --- | --- |
| Concepts | Name · Changed · By |
| Files | Name · Size · Added · By |
| Needs you | Name · Kind · Where · Since · Decide |
| History (a year, a month, a week) | Name · Changes · Last change |
| History, a day | Change · What · Time · By |
| Search | Name · Where |

Name and Changed sort (a press on the heading; again to turn it round).
A Concepts folder's muted line is its scope note, the sentence its agents
wrote for it, or else the first titles in it; under its list one quiet
line directly under the rows, "Connected to decisions 12 oncall 8",
links the folders its concepts point to most. Files' root lists its
kinds only.

**A Needs you item is decided on its row unless there's something to
read first** (`location-url.ts` `needHasPage`, the one rule, used by the
pane, the tree, the concept page's line and Convex). A change request (a
diff), a merge (two concepts and the draft) and a replacement open
alone. Every other kind (a tag pair, a see-also link, a review date, a
move, retiring) has no page: its row carries its name, its one sentence
on its one line after the name, the concept to check in Where, Since, and in Decide
its two slots (`decide` cell, `NeedActions`): the suggested answer, an
outline button filling a fixed slot, so every one starts and ends on the
same two lines and the heading starts there too; then the other answer,
quiet, in a second fixed slot (Reject, Dismiss). A row whose only answer
is Dismiss has it in the second slot; a row this person can't decide
says who does, from the first slot's edge. A long word is shortened
("Set date"; its tooltip and name say the date). Its name links to
the concept it is about. In the tree it is still a file under Needs you;
choosing it opens the list with that row brought out (`?item=<id>`: its
page shows, the row shaded). Its old `/needs/<group>/<id>` address
redirects there. Every item is decided on its own row: there is no bulk
approval (removed 2026-12-02), and the Decide heading is the word alone.

**Tree | document; folders list; only change requests and merges are
other pages.** The tree is the list: choosing a file in it
(or a row of a folder's list, a search result, a link, `show`) shows
only that file in the pane, at its own address. Nothing opens over or
beside a list. A folder is its list (header row, column heads, rows:
the gist, Needs you, Connected to), nothing else; a concept is read on
its own page. A folder's Request
a change is in its row's right-click menu.

*The document* (`Pane file facts`): the header row (the breadcrumb up
its folders, the search, Add), and under it the pane's container (`pane-block`): from `xl`
(1280px) the text at its measure (42rem) from the container's left edge
and, after a 3rem gap, the facts column filling the rest to its right
edge (Add's; at least 16rem); below `xl` a reading column (`max-w-2xl`)
at the left edge with the facts under the text. The text column holds the
title in the book face with its one action at the right end of the
same line (a concept's Request a change, outline, icon and word, for
Editors and Admins; `FileHead action`), the description as the gist
line under it (`FileHead gist`), one quiet line (changed, by), at most
one notice, then the text.

**One notice pattern on a document** (`FileNotice`): a quiet row under
the meta line, a green dot when it waits for the person, one sentence,
and its action or switch at the right. "Needs you: Possible duplicate"
with Review; "Needs you: Edit" with Current | Proposed (the words of
Needs you's What, `NEED_WORDS`)
(Proposed shows its decision); "Version N, from …" with Current version,
and no dot. No warning triangle. A body over the soft limit (2,000 characters,
`CONCEPT_SOFT_LIMIT`) says "Long concept: N characters. Ask your agent
to split it." and scrolls with the pane. In a tight header row the
breadcrumb says where and the page says what: on a document (a concept,
a kept file, a version, a change request or Needs you item, a History
change) it ends at what holds it ("Concepts › deploys › runbooks", a
kind, a period), every step a link, and doesn't repeat the title, which
is the heading right below; on a list its last step is the list itself
(`aria-current="page"`). A phone shows the last step alone: the way back
up on a document, the list's name on a list. Steps are whole or folded,
never cut (shadcn's Collapsed breadcrumb): all of them while they fit;
when they're wider than the room (measured against a hidden copy of the
whole way, before the paint and as the row resizes), the first and last
stay and the middle folds into "…", a menu of the folded steps ("More of
the path", a 24px press area). The server paints a way of five steps or
more folded and a shorter one whole, which is right unless the way is
the exception. The last step is cut only as a last resort, its whole
name in its tooltip.

*The facts* (`facts-side.tsx`, `Facts stacked`) are part of the
document, never a pane: from `xl` a column beside the text, as a docs
site sets "On this page", with no border and no scroll of its own,
`sticky` so it stays in view down a long document; below `xl` and on a
phone a "Details" section under the text. No toggle, nothing
remembered. Read at a glance, as a sidebar group is: each part a small
medium-weight label (20px above, 6px under) over its values, in one
order, a part with nothing left out: **Tags** (quiet chips in a row),
Review by (when set), **Sources** (paperclip and the file's title),
**Related** (one list of the concepts it links to and is linked from,
each once: a file icon and its title in the text's colour, green and
underlined only under the pointer or focus), **Versions** (one line,
"2 versions, last changed Nov 30, 2026 by Maya", that opens the list
under it; each row its date and time, the shown one in medium weight;
one version is its own line). No Folder: the breadcrumb says it. A list
shows five then "Show all N" (`FactList`, `FactRow`). The document's
one action ("Request a change") is the first thing in the column, a
hairline under it; below `xl` it has a line of its own under the meta
line. A kept file's: Kind, Size, From, Added, By. A
kept file and an old version sit the same way.

*A kept file* is the same view, and none of its text shows in librocat:
the reading column holds its title (the browser tab's title too), its
ways out (Open in browser, the primary: a new tab with a saved page's own
address, the stored PDF or picture in the browser's viewer, or its text
as plain text; Download; then Delete, last and quiet), then "Cited by", the concepts that
cite it as a short list (or "No concept cites this yet. …"). No meta
line: its kind, size and date are in the facts.

*History*: a change opens the concept's document as that version left
it (History › 2026 › December › Dec 1 – 6 › Dec 2, 2026 › title, its day marked in the tree), what it changed over the text, and in the
facts that version (which, when, who), "Current version", and the
versions to step through.

*The tree* marks the open file and keeps it in view; a file past its
folder's first 20 is listed under it while it's open. Up, Down and
Enter walk the tree and open files, and focus stays in the tree; `[`
and `]` open the file before and after in the folder. Choosing the open
file again changes nothing. One read a document (the concept's page, or
the file's); no list is read with it, the tree holds its folder.

A folder has no Read view (removed 2026-12-02): `?view=read` redirects
to the folder's own address.

**A work page opens alone, and uses the width.** A change request and a
merge span the pane's container under the header row (`Pane file wide`): a diff is
the one content that needs the room.

```
Pane crumbs = the way back ("Needs you › Rolling back")
  title, one badge, who asked, its message          Approve · Send back · Reject   (right, from lg; sticky)
  Notices
  per change: M/A/D, the file's name, its folder
    one block, two equal columns from xl          Current | Proposed
```

Each change is one bordered block the content's whole width
(`ChangeBlock`), two equal columns from `xl` up, as a pull request's
split view: an edit's fields as rows (label, current, proposed), then
its text side by side (`DiffSplit`), a changed line opposite its
replacement, a faint tint where one side has nothing, the words that
changed a shade stronger, unchanged runs folded into "N unchanged
lines" across both columns (a press shows them). A new concept is its
text at the reading measure and, beside it, what it will be filed as; a
retirement, the text that goes and "Will be retired" with the reason; a
merge, the merged text and what it's drawn from with Libro's check.
Below `xl` the block is one column and the diff is the unified one
(`DiffLines`). A diff is set in the page's face, not monospace; only a
line inside a fenced block keeps the fixed-width one. Long lines wrap
in their column: no sideways scroll.

The breadcrumb's folder goes back to the list on the page the person
left (`return-to.ts`).

There is no map of folders (removed 2026-12-02): what a folder is
connected to is the last line of its own list ("Connected to"), which is
the graph in the explorer. `?view=map` goes to the list.

**Search, and Ask Libro beside it: a librarian at the desk.** The
header row's field searches by word: placeholder "Search", the ⌘K /
Ctrl K keys at its right end; Enter opens the results in the pane (one
call, no credit). Nothing is listed or called while typing, and
pressing the field opens nothing. "Ask Libro", right beside it, is a
toggle (a sparkle and its words): pressed, it fills green, the field's
ring turns green, its placeholder is "Ask Libro about this library",
"1 credit" replaces the keys, and Enter asks Libro. The empty field
then offers four ready questions in a small list under it ("Where is…"
only starts the sentence), as wide as its longest question and "1
credit", each whole on one line (at least the field's width, at most
28rem, from the field's left edge, inside the window); choosing one asks
it. The mode is never
guessed from the words, and goes back to Search after asking and on any
move, so nobody spends a credit by accident. Pressing Ask Libro again,
or Escape in the empty field, goes back to Search. Escape clears the
field, then leaves it. A word search fills the pane with file rows, each
with its folder in Where, under the heading "Search", and offers "Get
Libro's answer" above them (a name that doesn't hold the header
button's, so an agent can press either by name); an asked question's heading is "Libro's answer"; asked
where something is,
Libro takes the person there and a toast says so ("Libro: Rolling back
a bad release is in deploys/runbooks"). The answer is the one calm block of the
screen, set apart on the quiet surface (`bg-muted/40`, `rounded-lg`, no
border) under the question in small muted words: the concept's title
(`type-entry`, it opens the concept), the passage quoted behind a
hairline, then one muted line, "Libro is 91% sure", with the next
likeliest as quiet links. Asked about the library itself, Libro answers
in the same block with a list of rows ("See all N" opens it), a place
("Open deploys"), or its numbers, each over one muted line, "Libro
understood: …". The other word matches list under it. No
answer is one sentence in the same block. When Libro isn't asked (no
credit left, unreachable) the word matches stand under one quiet line; no
credits links to Billing.

**Needs you: agents and Libro prepare, a person approves.** It is one
flat list, as an editor's Source Control, of what the person decides:
change requests, merges, Confirm, Retire. Its columns are Name, What (its chip first),
Where (the folder), Since and Decide. `?kind=` narrows it to one kind,
the tree's row for it (the breadcrumb "Needs you › Change requests"): a
person's kind lists all of it, with "An Admin approves this" in Decide
for a member who can't decide (never to one who can, never to a
Reader); `?kind=agent` lists what waits for an agent, each row's only
action a Dismiss in the second slot. There is no Kind filter in the
column heading.

- **Each row says each thing once.** Name is the concept's own title
  (a question's, a file's), no prefix; a request of several changes is
  its own title; a tag pair is its two tags ("k8s → kubernetes"). What
  says the ask in two or three words, from one table (`NEED_WORDS`):
  "Edit", "New concept", "Delete", "3 changes", "Possible duplicate",
  "Same tag?", "See also", "Move to product", "Review by Mar 2, 2027",
  "Still true?", "Replace", "Retire", "Missed a question"; for an
  agent's, "Note for agents", "No answer yet", "Not cited yet". Its
  tooltip holds the reason. At most one quiet chip: "Out of date",
  "Yours" or "Libro is sure". No sentence after the name, no letter.
- **Row decisions:** the one decision is an outline `sm` button in the
  last column (Approve, Merge, Replace, Retire, Link, Move, Set date). A
  single other answer (Reject, Dismiss, Retire…) is a quiet ghost button
  beside the primary, in a fixed 5rem slot; a `⋯` menu, in the same
  slot, only when it would hold two or more. Every row keeps that slot,
  so the Decide buttons line up down the column. Every row is one line
  (40px; 44px on a phone). The row opens the item only when there's
  something to read before deciding (above); on a phone the decision is
  the row's second line.
- **As the pane narrows** Where gives way below 1280px, Since below
  1024px; a phone keeps Name, What (narrower) and Decide. What stays as
  long as the name and the decision.
- **Change requests read like an editor's source control.** On the
  request's page each changed file carries a letter in a fixed-width
  slot: **M** edited (amber, `text-warning`), **A** new (green), **D**
  retired (red) (`ChangeLetter`, read aloud as the word); in the
  Concepts tree a concept that exists only as a request carries **A**,
  in the one right-aligned slot where the green dot would sit. The
  request is **one page**, a work page, like a pull request's "Files
  changed": its title on one line (`type-subtitle`: a work item, not a
  document), how it stands (and "Yours"), who asked and when, its
  message; the decision bar once, at the right end of the title's line
  from `lg` up, kept at the top of the pane while the page scrolls; then
  every change in order, each a section headed by its letter, its file's
  name and its folder, over its block (see "A work page opens alone"). No sentence repeats what the letter says, and
  no change has a page of its own: its address goes to its section
  (`#<change id>`), marked for a moment (`RequestFocus`), and the tree
  marks Change requests.
- **The decision bar** (`DecisionBar`) is the same everywhere a request
  can be decided: "Approve 3 changes" (filled), Send back, Reject;
  Withdraw for the one who asked. The note's field appears only once Send
  back (required) or Reject (optional) is chosen. Who can't decide sees
  one line instead: "Admins approve changes here." or "You asked for this
  one." A request of one can be approved from its row; Revert once
  approved.
- **From the concept itself**: a concept with a waiting edit says
  "Needs you: Edit" (the notice above) with Current | Proposed; Proposed shows the proposed text (its changes a press away)
  and the decision bar. A concept that exists only
  as a request lists in its folder in the Concepts tree, marked **A**,
  and opens to what's proposed.
- **Request a change** (`RequestChangeDialog`, one for the dashboard:
  a concept's title line and a folder's row menu open it,
  Editors and Admins): a small dialog, one field, "What
  should change?", and Send. No editor and nothing to copy: the note
  waits under Waiting for your agent (no dot: it's the agent's), the next
  agent connected writes the change, and it comes back as a change
  request saying who asked and what for.
- **Waiting for your agent** (`?kind=agent`) lists what an agent writes
  or checks first, each row holding only a Dismiss. It isn't in the
  person's list, their count or their dot. With no agent connected one
  line under it says so and holds the one Copy prompt.
- Who may approve is Settings' to say: "Approve changes", and under it
  "Editors can approve too".

**History** is a file explorer's folders, as the tree files it: the pane
lists what's under the period chosen, newest first, in the tree's own
order (the timeline's: the documented exception to A to Z). History
lists its years under one shortcut ("Latest changes", a clock icon, its
Last change filled and no count: a link to the newest day that has
changes, that day's own page; the pane's alone, never a tree row, so the
pane's period rows are the tree's children), a year its months, a month its weeks
("Dec 1 – 6"), a week its days ("Dec 2, 2026", a calendar icon): folder
rows of Name, Changes and Last change (its date, or the time today).
Changes counts a week's and a day's, up to 100 ("100+" past it); a
year's and a month's leave it empty (counting would read every change in
them). A day lists its changes, newest first, paged: Change (the title
and a kind badge), Time and By, each opening the concept at that version;
the day is the page, so there's no date heading. The breadcrumb is the
way down, each step a link ("History › 2026 › December › Dec 1 – 6");
an address that is no period (`?from=&to=` any run of days) shows the
smallest period that holds it. A change is filed under the day it was
made (an imported change under its own date), on one clock for the
tree, the pane and the Time column.

**Dates, one rule everywhere**: a date is always written with its year
("Nov 20, 2026"): in lists, facts, versions, meta lines, requests, the
tree's days and History's days. A time alone ("2:14 pm") stands only
for today in a list's date column, and in a History day's Time column
(the day is the page). Never "Today" or "Yesterday". A column too narrow for a
date is widened (`CELL.date`); the year is never dropped.

**Waiting**: one small system, three cases, one of each part. No
`loading.tsx`, no skeleton, no full-pane spinner, no overlay; a click
keeps the screen until the next is ready, and no action shows two
indicators at once.

- **Navigation (the pane changes):** the pressed row (the tree's, a
  list's, a page number) takes its selected look at once, and one thin
  green progress line runs along the header row's foot, the same place
  on every screen (`NavProgress`, UI SDK's Progress, indeterminate).
  Every link reports to it (`NavLink`, the pager's links), and so does a
  word search; nothing else shows for a move.
- **In-place work on a control:** the control shows it. The pressed
  button is disabled and its spinner takes its icon's place (or stands
  before its words); a tree chevron's slot spins while its folders are
  read; the rest of the row stays put.
- **Longer work** (a file being read, an import, Libro answering): an
  inline status where the result will come ("Reading…", "Importing 3 of
  10", the search field's spinner while Libro thinks) with the same
  spinner; a toast only for completion or failure. A file being read is
  the one thing that polls (`refresh-while.tsx`), backing off and
  stopping. Coming back to the tab re-reads the screen silently.

One spinner (`ui/spinner.tsx`: 16px, muted, a button's own colour
inside one, one turn a second), one line (`ui/nav-progress.tsx`), one
delay rule (`lib/pending.ts`): nothing for the first 150ms, so a quick
wait shows nothing, and once shown at least 300ms, so nothing flickers;
the spinner keeps its room from the start, so nothing moves. Under
reduced motion neither turns nor slides. The line says `aria-busy`, the
spinner "Loading" (or what it waits for).

**Every list pages to the window; nothing scrolls.** Needs you (all and
by kind), a folder (Unfiled too), Files, History at every span, search
results and Settings' tables show as many rows as fit, and the person
goes to the next page rather than scrolling (`Paged`, `src/lib/fit.ts`):

- Rows a page come from the room between the first row's top and the
  pane's foot, less the pager's own row (56px) and the pane's 16px
  under it, by the rows' measured heights (before they're drawn: 44px a
  row, 48px on a phone, 60px a folder's two lines). Measured before the
  list paints and again when the pane's size changes (a ResizeObserver,
  settled for 100ms), keeping the row that led the page on screen. The
  server renders 10.
- Never fewer than 3 rows (a window too short for three scrolls rather
  than break), never more than 50.
- The pager (`ui/pagination.tsx`, over UI SDK's Pagination): Previous ·
  1 2 3 … · Next, centred on a 56px row pinned to the pane's foot, in the
  same place on every list screen; gone when there is one page. A
  folder's "Connected to" sits at that row's start. While focus is in
  the list, Left or PageUp turns back a page, Right or PageDown on (the
  SDK's Pagination ships no keys; `Paged` adds them). Server pages are
  read as they're reached, one read a page, with the cursor the list
  already has: nothing is read ahead, nothing polls.
- A Settings table (Members, Invites waiting, Agents) holds a screen:
  the table and its section's heading fit the pane once scrolled to.
  The Settings page around it is a form and scrolls.
- Not paged: **the tree** (an explorer scrolls, with the quiet bar),
  **a document's text** (a concept longer than the window scrolls in the
  pane), a change request's page (a work page: its changes are diffs, not
  rows), and Libro's answer over search results (the results under it
  page in what's left, three rows at least).
- A phone pages the same way, with its taller rows, the pager centred.

**A new library** is one calm screen in the pane: the mark, one title,
one sentence, and the one step (connect an agent, or what the connected
agent does next).

**Settings page**:

```
PaneBar crumbs="Settings › Team" bare       the breadcrumb alone
pane-block                                  the pane's one container
  Notices
  SettingsSection (FieldSet): legend, one muted line, its action
    SettingRows (FieldGroup)
      SettingRow                            name + one line | control at the right
      SettingRow stacked                    name, field, one line under it
    a ShortList                             spans the block
  SettingsSection title="Danger zone"       outline buttons; red only in the confirmation
```

**Auth panel** (`auth-panel.tsx`): `AuthFrame` (the cat's head at 56px,
centred, a link home) > `AuthPanel` (title, one line) > the form at
`max-w-form`, full-width filled button, `AuthLinks`, the legal line. The
same on sign-in, sign-up, reset, invite and consent.

**Dialog**: title (`type-subtitle`), at most one line, then the content
(the Connect panel: tabs and fields to copy). A confirmation is
`ConfirmButton` (`AlertDialog`): Cancel and the destructive confirm. It
fits a phone's viewport and scrolls inside itself.

## Differences from shadcn/ui

Everything else in `src/components/ui` matches shadcn/ui's recipe (the
versions at `d70906d`, or `pnpm dlx shadcn@latest view <name>`).

| Wrapper | Difference | Why |
| --- | --- | --- |
| all | Open and close by `data-starting-style` / `data-ending-style`; highlight by `data-highlighted` | UI SDK's state attributes |
| `button` | `hit-area`; `quiet` variant; `link` is always underlined | 44px touch; text links look one way |
| `tabs`, `toggle-group` | `line` and `pill` looks only; `ToggleGroup` is the pill | Two tab looks for the whole app |
| `item` | `flush`, `line`, `row` variants with hairlines and 44px rows; `ItemEntry`, `ItemMeta`, `ItemGroupLabel`; `ItemActions wrap` a column of one width from `sm`; no `outline`/`muted` | Sections' rows are hairline rows |
| `tree`, `drawer`, `breadcrumb`, `grid` | Ours, with no shadcn recipe to match for `grid`: hairlines, `bg-muted` for the place that's open, 32px tree rows (44px to touch), 16px indent per depth; the drawer opens from the left only | The explorer |
| `collapsible` | `Details`: a quiet 44px trigger with a chevron | A file's one disclosure |
| `toggle` | An outline button that fills green while pressed | Ask Libro, beside the search |
| `search-bar` | Ours: the header's field (UI SDK's Autocomplete), Ask Libro beside it, the ready questions under it; across the row on a phone | The header's search |
| `dialog` | `max-w-lg`, roomier padding, scrolls inside the viewport, title in `type-subtitle`, no footer bar | It holds the Connect panel |
| `progress` | 6px track in `bg-input` | An empty meter still shows its track |
| `field` | `FieldGroup` gap is `gap-inner` | One inner spacing |
| `empty` | `EmptyLine`; `size="page"` | Lists say empty in one line |
| `sonner` | Built on UI SDK's toast | No second toast library |
| `badge` | Sans, as every badge, inside a serif title | Type scale |

## Do and don't

| Don't | Do |
| --- | --- |
| A list of facts hanging under a body | `Sections ruled` > `Section` > `Facts` |
| A header with a floating button between title and meta | `PageHeader`: actions on the title's row |
| A wide empty box around one line | A text document's `Card` at `max-w-reading` |
| Approve, a field, then Reject below | The field, then the buttons side by side |
| Rows of a third height, or a file row with a second line | A folder row (two lines) or a file row (one) |
| A file opened under its row, or beside the list | The file alone in the pane; the breadcrumb goes back |
| A long email truncated with "…" | `Who`; the full address in `title` |
| A paragraph in a section | One sentence and one link |
| A disabled Save at rest | `SaveField` |
| A menu and a button on a crowded phone row | `ItemActions wrap` |
| A table on a phone | `Facts`; a `Grid` keeps its name and one column |
| A row that is a link plus an "Open" button | One of them |
| A Filter, chips, or a dropdown to order a list | A column heading that sorts |
| A decision somewhere new on each row | `GridActions`, the last column: one other answer a ghost button in its fixed slot, `⋯` only for two or more |
| A fixed number of rows a page, or a list that scrolls | `Paged`: the rows that fit the window |
| A root with its own way to group, open or go back | Folder rows, one flat list, and the breadcrumb |
| "Copy prompt" on a row an agent will pick up, or a second button in an empty state | The one "waiting for your agent" line; an empty state's one action |
| Asking Libro without showing it will (a hidden guess, a call while typing) | Ask Libro pressed by the person: the green field, its "1 credit", then back to Search |
| Approve-all buttons over the list, or any page action in the header row | A decision on each row; each action on what it acts on |
| `rounded-*`, a colour, `text-xl`, a custom gap on a page | The wrapper's variant, a token, a `type-*` class |
| A new wrapper look from memory | shadcn/ui's recipe, then list any difference above |
