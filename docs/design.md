# Design

The one reference for librocat's screens. Follow it as written; where it
is silent, do what shadcn/ui does.

## The north

- librocat is "The open-source shared knowledge base for AI agents."
- Three promises: memory that lives outside your agents, so it's **always
  current** (Libro keeps it current); you **switch freely** between agents
  (Claude Code, Codex, Grok Build, Copilot) and keep your context; it's the
  **same for everyone** on the team.
- Agent-first: agents do the knowledge work through MCP. A person comes to
  the dashboard to see what's there, decide what needs them, and manage
  access and billing. So the dashboard is two places, Library and
  Settings, and the Library's order is Needs you, Concepts, Files, History.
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
3. **A screen is read at a glance.** One heading, one obvious primary
   action or none, whitespace doing the grouping. A list shows about one
   screen: 10 rows a page on every Library tab, a concept's latest 5
   versions then "Show all", 10 members then "Show all", 5 agents a page.
   No list renders an unbounded number of rows.
4. **One line of meaning per row.** A row is a title, at most one badge,
   who and when, and one muted line. The rest lives where the row opens.
5. **No redundancy.** Nothing is said or offered twice on a screen: no
   label repeating its heading, no badge repeating the line, no meta line
   repeating the row, no two controls going to the same place, no toast for
   a change the screen already shows.
6. **Fewest clicks.** A step that isn't a decision goes. Decisions are on
   the row; search and filters apply as you type or choose (no Apply);
   only a destructive action asks to confirm; a menu with one item is a
   button.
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
10. **Still and instant.** Tab switches, paging, search, filters, opening
    and going back keep the header, tabs and toolbar where they are. No
    `loading.tsx`, no skeletons or grey placeholders: what's on its way
    shows the thin green line (`LinkPending`, `PendingBar`) and the screen
    stays until it's here. The page keeps the scrollbar's room.
11. **Requests cost** (AGENTS.md): no prefetch on dashboard links, a page
    reads each thing once, lists filter and page within what one call
    returned.
12. **Every control is one a browser agent can read** (docs/cloud.md,
    "The dashboard's page tools"): a UI SDK component labelled in the words
    people see (its text, or `aria-label` for an icon), with an id from
    `src/lib/agent-policy.ts` spread as `agentMark("…")` (a menu's on its
    trigger). A dashboard link is a `NavLink` (`ui/nav-link.tsx`;
    `ButtonLink` from `nav-button-link.tsx`, `TabLink` and `Paged` use it);
    collapsibles and tabs are marked in their wrappers, `SaveField` and
    `ConfirmButton` take a `control`. A new control takes an id from the
    right tier (free, or ask first for anything that changes something)
    with its tests; without one the agent is refused. A value only the person may read (an invite
    link) sits in `data-agent-hidden`.

## Tokens (`apps/web/src/app/globals.css`)

| What | Class or token | Use |
| --- | --- | --- |
| Page width | `frame` (75rem, 16px gutter, 24px from `sm`) | Every screen: top bar, pages, public header, footer and sections |
| Reading width | `max-w-reading` (40rem) | Prose: a concept's body, a text file, legal pages, a section's note |
| Form width | `max-w-form` (22rem) | The auth column, a single-field form (`SaveField`) |
| Between sections | `gap-section`, `py-section`, `pt-section` (2rem) | Under a header, between sections, between a body and its sections |
| Inside a section | `gap-inner` (1rem) | Between the things a section holds |
| Tight | `gap-2` (8px), `gap-1` (4px) | A title and its meta line; a heading and its line; a row's title and line |
| Section's left column | `--spacing-aside` (15rem) | `Section` only |
| Ink | `text-foreground` | Titles, values |
| Secondary | `text-muted-foreground` | Meta lines, notes, a row's line, who and when |
| Hairline | `border` (one colour) | Between rows and sections, around controls |
| Hover, chosen pill | `bg-muted` | Rows (`/40`), ghost buttons, the chosen pill |
| Accent | `bg-primary`, `text-primary`, `ring` | The one filled button, links, focus, progress, Needs you's count |
| Failure | `text-destructive`, `Badge variant="destructive"`, `Alert variant="destructive"` | What failed, a limit that is near; the confirm step of something that can't be undone |
| Radius | `rounded-lg` 10px controls and boxes; small controls 8px; `rounded-xl` 14px cards and dialogs (a ring, not a border) | From the wrappers; never on a page |

No hard-coded greys or hex colours. Nothing sets `.dark`.

Type, one class per level, never `text-2xl` and the like on a page:

| Level | Class | Where |
| --- | --- | --- |
| Display | `type-display` | The landing page's headline only |
| Title | `type-title` (Literata 30px) | A page's name (`PageHeader`, `AuthPanel`, public pages) |
| Subtitle | `type-subtitle` (Literata 20px) | A dialog's title, a page-size empty state, a landing promise |
| Heading | `type-heading` (Plex Sans 16px medium) | A section's name |
| Entry | `type-entry` (Literata 16px) | A concept's or file's title in a list (`ItemEntryTitle`) |
| Lede | `type-lede` (18px, muted) | Under a public page's title |
| Body, secondary | `text-sm`, `text-sm text-muted-foreground` | Rows, forms, notes |
| Mono | `font-mono` | Only what a person copies: a command, a path, an id, a diff |

## Components

**Buttons** (`ui/button.tsx`)

| Variant | Use |
| --- | --- |
| `default` (filled green) | The screen's one primary action |
| `outline` | Every other action |
| `ghost` | The way back; a row's way out beside its outlined decision (Dismiss, Reject) |
| `secondary` | A button inside a field (Save a link) |
| `destructive` | Only the confirm step of something that can't be undone (`ConfirmButton`) |
| `link`, `quiet` | Text with no box: a link in a sentence, a quiet foot link |

| Size | Use |
| --- | --- |
| `sm` (28px) | In rows, section actions, the way back |
| `default` (32px) | Page headers and forms |
| `lg` (36px) | Only the Filter button beside a Library tab's search |
| `xl` | Only the landing page |

Buttons in one row are one size.

**Lists** (`ui/item.tsx`, `library-list.tsx`)

- `Item variant="flush"`: a row in a section (Settings, a concept's files).
- `Item variant="row"`: a row that opens something (Concepts, Files,
  History, a version).
- `Item variant="line"`: a row that holds its own buttons (Needs you).
- `RowText`: the text of every Library row: title (`type-entry`), at most
  one badge, who and when on the right (who under the line on a phone), one
  muted line. Every tab fills the same slots.
- `DayGroups`: a tab's rows under Today, Yesterday, Earlier this week, a
  month. `Paged`: numbered pages under them.
- `ItemActions wrap`: a row's buttons, under its text on a phone.
- `Capped`: a short list that isn't paged; "Show all N" brings the rest.
- `EmptyLine`: a list with nothing says so in one muted line ("No files
  yet.", "Nothing matches."). `Empty size="page"`: the whole screen is
  empty (a new library): centred mark, one title, one sentence, the one
  step.

**Sections** (`section.tsx`)

- `Section`: two columns from `md`: the name and at most one short line
  (or one link) on the left; on the right a one-line `note`, an `action`
  beside it, then the controls. One column on a phone.
- `Sections`: sections under hairlines. `ruled` when they follow a body
  that isn't a section.
- `Facts` / `Fact`: named values (a concept's shelf and tags; a change's
  fields as `before → after`). Not a table.
- `Notices`: a page's alerts, before its sections.
- `SaveField`: one value edited in place; Save appears once it differs.

**Other**

- `PageHeader`, `PageBody`, `BackLink` (templates below).
- Tabs (`ui/tabs.tsx`): `line` for a page's tabs (Library, Settings, a
  file's Preview and Text); `pill` for a choice of a few (the top bar's
  places, `ToggleGroup`, Monthly or Annual).
- `Badge`: `outline` for a status worth a glance (Draft, Waiting, You,
  Owner); `destructive` for a failure. One a row.
- `Who`: a person or "person with agent", short.
- `ConfirmButton`: the one confirmation of a destructive action.
- `CopyButton`, `CopyField`, `Meter`, `Alert`, `Dialog`, `DropdownMenu`,
  `Card` (a self-contained object only: a plan, a document, a code field).
- `LogoMark`: the cat's head, the one mark in the app's chrome (top bar,
  auth, empty library, favicon). The line drawing (`line`) is the landing
  hero's only.

## Templates

**Top bar** (`app-header.tsx`): the brand (mark and "librocat", one link
home to the Library), a hairline, the library selector, Library and
Settings as pills, you. On a phone the two places take a second row.

**List page** (the Library, `library-screen.tsx`):

```
PageHeader title="Library" nav={<LibraryNav/>}   actions: Add (outline), Connect an agent (filled)
PageBody
  toolbar: SearchBox + one Filter button          nothing else filters
  DayGroups of RowText rows                       10 a page
  Paged
```

The Filter menu is the same on every tab, each section only if it
applies: **Kind** (tick any), **Who** (tick any), **Order** (one), then
**Clear**. Within a section ticks are OR, across sections AND, none means
all. It applies at once and stays open; the button shows how many are
ticked ("Filter 2"). There are no chips and no "All" option. The address
carries it (`?q=&kind=a,b&who=x&sort=oldest`), so the way back restores it.

**Detail page** (a concept, a file, a change request):

```
PageHeader back={tab} title badges
           description = one meta line ("Updated Dec 1, 2026 by maya with Claude Code.")
           actions = default-size outline buttons, on the title's row
PageBody
  Notices
  the body at max-w-reading (prose) or a Card (a document, a preview)
  Sections ruled: Section title="Details" > Facts, Section "History", Section "Files"
```

A change request's first section is the decision: the reason field, then
Approve (filled) and Reject (outline) side by side. The same concept view
opens in place under a Concepts row.

**Settings page**:

```
PageHeader title="Settings" nav={<SettingsNav/>}
Notices
Sections
  Section title note action        a switch or one sm outline button
  Section title > SaveField
  Section title > ItemGroup of flush rows: ItemTitle, one ItemDescription, ItemActions
  Section title="Danger zone"      outline buttons; red only in the confirmation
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
| `item` | `flush`, `line`, `row` variants with hairlines and 44px rows; `ItemEntry`, `ItemMeta`, `ItemGroupLabel`; no `outline`/`muted` | Lists are hairline rows |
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
| Rows of different heights across tabs | Every row fills `RowText`'s slots |
| A long email truncated with "…" | `Who`; the full address in `title` |
| A paragraph in a section | One sentence and one link |
| A disabled Save at rest | `SaveField` |
| A menu and a button on a crowded phone row | `ItemActions wrap` |
| A table on a phone | `Facts` |
| A row that is a link plus an "Open" button | One of them |
| Chips, a second dropdown, an Apply button | The one Filter menu |
| `rounded-*`, a colour, `text-xl`, a custom gap on a page | The wrapper's variant, a token, a `type-*` class |
| A new wrapper look from memory | shadcn/ui's recipe, then list any difference above |
