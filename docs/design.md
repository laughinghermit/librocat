# Design

librocat's screens share one small system: white paper, neutral grey ink,
and the logo's green as the only accent. Literata for titles, IBM Plex Sans
for everything a person operates, Plex Mono only for what a person copies.
Simple and quiet: when in doubt, show less.

The controls are shadcn/ui's look on Vercel Labs' UI SDK: shadcn's neutral
theme and radius, its button, input, card, dialog, menu, toggle and line
tab classes, carried over from the last shadcn/ui dashboard (`d70906d`).
When a wrapper in `src/components/ui` needs a look, take it from shadcn's
component of the same name first.

Everything below is defined once, in `apps/web/src/app/globals.css` and the
shared components. A page composes them and makes no styling decisions of
its own beyond placing things in a grid.

## Tokens (`globals.css`)

| What | Token | Use |
| --- | --- | --- |
| Frame | `frame` (75rem, 16px gutter, 24px from `sm`) | The dashboard's top bar and pages, the public header, footer and sections: one left and one right edge everywhere |
| Reading width | `max-w-reading` (40rem) | Long prose only: a concept's body, the legal pages, a section's words |
| Form width | `max-w-form` (22rem) | The sign-in screens' column, a single-field form |
| Space between sections | `gap-section`, `py-section` (2rem) | Under a page's title, between sections, between notices and sections |
| Space inside a section | `gap-inner` (1rem) | Between the things a section holds |
| Settings' left column | `--spacing-aside` (15rem) | A section's name |
| Colour | `text-muted-foreground`, `border`, `bg-muted`, `text-primary` | shadcn's neutral greys; no hard-coded greys; green is the only accent |
| Radius | `--radius` 10px: `rounded-lg` controls and boxes, `sm` controls 8px, `rounded-xl` cards and dialogs (a ring, not a border) | shadcn's; one border colour (`border`) |

Type, one class per level:

| Level | Class | Where |
| --- | --- | --- |
| Display | `type-display` | The landing page's headline, nothing else |
| Title | `type-title` (Literata 30px) | Every page's name: dashboard pages, sign-in screens, public pages, the landing page's sections |
| Subtitle | `type-subtitle` (Literata 20px) | A titled thing inside a page: a dialog, an open concept, a landing promise |
| Heading | `type-heading` (Plex 16px medium) | A section's name |
| Entry | `type-entry` (Literata 16px) | A concept's or a file's title in a list (`ItemEntryTitle`) |
| Lede | `type-lede` (18px, muted) | The line under a public page's title |
| Body, secondary | `text-sm`, `text-sm text-muted-foreground` | Rows, forms, notes |

## Components

- The top bar (`app-header.tsx`): the brand (the mark and "librocat", a
  link to the Library), a hairline, the library selector (its name and
  plan; open, each library with its plan and your role there: Owner,
  Admin, Editor, Reader), the two places (Library, Settings) as pills, and
  you. On a phone the places take a second row.
- `PageHeader` and `PageBody` (what follows, a section apart): every
  dashboard page. The header is one shape: on a detail page its way back
  first (`back`), then the title in the book face with its `badges`, one
  muted line (the meta line), the actions on the right, and `nav` for
  tabs under it.
- A detail page (a file, a concept's own address, a change request, a
  version read from History) goes back with `BackLink` (`back-link.tsx`),
  never a breadcrumb: a quiet ghost button, a left arrow and the name of
  the Library tab it returns to ("Files", "Concepts", "Needs you",
  "History"), above the title. It returns to that tab as it was left (its
  page, order and typed search, kept in sessionStorage by `LibraryTabs`
  and `ListSearch`), else to the tab's first page.
- `Section`, `Sections`, `SectionNote`, `Notices` (`section.tsx`): two
  columns, the name and at most one short line on the left, the words
  (`note`), an `action` and the controls on the right, a hairline between
  sections; one column under `md`.
- `Item` (`ui/item.tsx`): every list. `flush` rows in a section, `line`
  rows that hold their own buttons, `row` for a row that opens something;
  rows draw a hairline between them. `ItemEntry` for a concept's or a
  file's title, `ItemMeta` for who and when on the right,
  `ItemGroupLabel` over a list (a day).
- The Library's four tabs (Needs you, Concepts, Files, History) list one
  way (`library-list.tsx`): `DayGroups` puts the rows under the
  timeline's headings (Today, Yesterday, Earlier this week, a month), and
  every row's text is `RowText`: the title in the book face with its
  badges (a kind, a status), who and when quiet on the right (a time
  today and yesterday, else a date), one muted line under it. Twenty rows
  a page, `Paged` under them. A row opens in place (a concept, a version,
  something to decide) or opens its page (a file, a change request); a
  Needs you row's buttons sit on its right, under it on a phone.
- `EmptyLine` (`ui/empty.tsx`): a list with nothing to show says so in
  one muted line where its rows would be ("No files yet.", "Nothing
  matches."), with at most one next step.
- Tabs (`ui/tabs.tsx` `tabVariants`), two looks after shadcn's: `line`
  for a page's tabs (the Library's, Settings', a file's Preview and Text:
  `TabLink` and `TabsList`/`TabsTrigger` with `variant="line"`), words at
  60% ink and the chosen one in ink over a 2px rule; `pill` for a choice
  of a few (the top bar's places, `ToggleGroup`, Connect's agents, Monthly
  or Annual), the chosen one on a pale pill. A tab may carry its count
  beside its name, muted; the one coloured count is Needs you's, green
  while something waits. The Library's tabs (`library-tabs.tsx`) sit in
  `PageHeader`'s `nav`, as Settings' do, and switch in place: each tab's
  list is on the page.
- A Library tab's toolbar: the search (`SearchBox`, `lg`, naming what
  it searches) and one Filter button beside it, the filters in use as
  chips under them; then a list's actions for a whole group, `outline`
  `sm` on one line on the right, only when one applies; then the list,
  `Paged` under it.
- `Button`: `default` (filled green, at most one a screen), `outline`,
  `ghost` (a detail page's way back), `secondary`, `destructive` (the step
  that can't be undone), `link` and `quiet` (text with no box). Sizes `sm`
  in rows, toolbars and the way back, `lg` beside a tab's search,
  `default` in forms and page headers, `xl` only on the landing page.
- Settings › Team: each member's row has its role in one place, on the
  right: an Admin's role menu (with each role's one line) on a teammate,
  else the role's word (Owner, Admin, Editor, Reader); "You" beside your
  name.
- `Meter`, `CopyField`, `Paged`, `Empty`, `Dialog`, `Badge` (outline; red
  for a failure), `Alert`.
- `AuthFrame`, `AuthPanel`, `AuthLinks` (`auth-panel.tsx`): the sign-in
  screens. `SitePage`, `Prose`, `SiteHeader`, `SiteFooter`
  (`site-chrome.tsx`): the public pages.

## Rules

1. One frame: every screen sits in `frame`; only prose narrows to
   `max-w-reading`.
2. One type scale: a heading's size comes from a `type-*` class, never
   from `text-2xl` and the like on a page.
3. One spacing scale: `section` between sections, `inner` inside one; no
   one-off gaps between siblings.
4. Tokens only for colour: no greys by hand, green only for the one filled
   button, links, focus and progress.
5. Lists are `Item` rows under hairlines, and the Library's are
   `DayGroups` of `RowText`; a framed box only for a self-contained
   object (a plan card, a code field, a document, a screenshot). One
   filled button a screen.

No grey placeholders anywhere: what's on its way shows the thin green
line (`LinkPending`, `PendingBar`) and the screen stays as it is until it's
here. The page keeps the scrollbar's room (`scrollbar-gutter: stable`),
so the frame never shifts between a long screen and a short one.

Keyboard focus shows a ring; a mouse click leaves none (`quietFocus` in
`src/lib/utils.ts`). On a phone every control has at least 44px to touch
(`hit-area`), and nothing scrolls the page sideways.
