# Design

librocat's screens share one small system: white paper, neutral grey ink,
and the logo's green as the only accent. Literata for titles, IBM Plex Sans
for everything a person operates, Plex Mono only for what a person copies.
Simple and quiet: when in doubt, show less.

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
| Colour | `text-muted-foreground`, `border`, `bg-secondary`, `text-primary` | No hard-coded greys; green is the only accent |
| Radius | `rounded-md` controls, `rounded-lg` boxes | One border colour (`border`) for both |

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

- `PageHeader` (title, one muted line, actions, `nav` for tabs) and
  `PageBody` (what follows, a section apart): every dashboard page.
- `Section`, `Sections`, `SectionNote`, `Notices` (`section.tsx`): two
  columns, the name and at most one short line on the left, the words
  (`note`), an `action` and the controls on the right, a hairline between
  sections; one column under `md`.
- `Item` (`ui/item.tsx`): every list. `flush` rows in a section, `line`
  rows in the Library's lists, `row` for a row that opens something; rows
  draw a hairline between them. `ItemEntry` for a concept's or a file's
  title, `ItemGroupLabel` over a list (a day, Needs you).
- Tabs, one look for every tab-like control: `ui/tabs.tsx` (`Tabs`,
  `tabVariants`), `ToggleGroup` (a filter), and `TabLink` for navs of
  links (the top bar, Settings, the Library). Quiet words; the chosen one
  on a pale pill. A tab may carry its count beside its name, muted; the
  one coloured count is Needs you's, green while something waits. The
  Library's tabs (`library-tabs.tsx`) sit in `PageHeader`'s `nav`, as
  Settings' do, and switch in place: each tab's list is on the page.
- A Library tab's toolbar: the search (`SearchBox`, `lg`, naming what
  it searches) and one Filter button beside it, the filters in use as
  chips under them; then a list's actions for a whole group, `outline`
  `sm` on one line on the right, only when one applies; then the list,
  `Paged` under it.
- `Button`: `default` (filled green, at most one a screen), `outline`,
  `ghost`, `secondary`, `destructive` (the step that can't be undone),
  `link` and `quiet` (text with no box). Sizes `sm` in rows and toolbars,
  `default` in forms and page headers, `xl` only on the landing page.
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
5. Lists are `Item` rows under hairlines; a framed box only for a
   self-contained object (a plan card, a code field, a document, a
   screenshot). One filled button a screen.

No grey placeholders anywhere: what's on its way shows the thin green
line (`LinkPending`, `PendingBar`) and the screen stays as it is until it's
here. The page keeps the scrollbar's room (`scrollbar-gutter: stable`),
so the frame never shifts between a long screen and a short one.

Keyboard focus shows a ring; a mouse click leaves none (`quietFocus` in
`src/lib/utils.ts`). On a phone every control has at least 44px to touch
(`hit-area`), and nothing scrolls the page sideways.
