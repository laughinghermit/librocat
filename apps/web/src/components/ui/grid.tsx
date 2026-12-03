"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  createMenuController,
  Menu as MenuPrimitive,
  MenuContent as MenuContentPrimitive,
  MenuContextTrigger as MenuContextTriggerPrimitive,
  MenuItem as MenuItemPrimitive,
} from "@ui-sdk/react/menu"
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "@/lib/toast"

import { NavLink } from "@/components/ui/nav-link"

/**
 * The explorer's one list (docs/design.md, "The explorer"): rows under
 * hairlines. One rule for every list, here so no list can differ:
 *
 * - The name is the one flexible column: it takes all the width the
 *   others leave (GridName, GridColumn without a `kind`).
 * - Every other column is as wide as its widest possible content, capped
 *   (`CELL`): a fixed width per kind, chosen from what it can hold ("Nov
 *   28, 2026" is a date's widest, "Review by Mar 2, 2027" an ask's), so a
 *   column lines up down separate rows without measuring, and its own
 *   text truncates past the cap. A wide pane gives the extra to the name,
 *   so no column floats away from its neighbour.
 * - As the pane narrows (a container query on the list, not the window:
 *   the tree's width steps), columns drop, lowest first (`DROP`): a
 *   folder's path (Needs you's Where) first, so the name keeps ~22rem at
 *   1280, then By, then the other Where columns, then the date; a phone
 *   keeps the name and its `phone` columns.
 * - A chip is whole or absent, never cut: one about the ask or the change
 *   leads its What cell (Needs you, History); a status chip beside a name
 *   (a concept's, a file's, a member's) goes when the list is narrow.
 *
 * A file's row is one line, 44px; a folder's is two, its name and one
 * muted line, 60px. Right-click a row for its menu (Open, Copy link, Copy
 * id, and on a folder Request a change, which opens its dialog): nothing
 * in it changes anything by itself. The green dot is the tree's: a list
 * says what waits in words, in its Needs you column (GridWaits).
 */
const CELL = {
  /** A folder's path (Needs you's Where): capped, cut short past it; the first to go. */
  path: "w-36",
  /** Settings' quiet text columns (Invited by, Expires, Library): capped, cut short past it. */
  where: "w-36",
  /** A search's Where, a member's agents: two lines from `lg`, cut short past them. */
  wide: "w-60",
  size: "w-16",
  /** How many a folder holds: a number, at its column's right ("Items"). */
  count: "w-14 justify-end text-right",
  /** "Nov 28, 2026" or "12:59 pm": Since, Changed, Time. */
  date: "w-24",
  /** Who (By): a name with its agent, cut short past it. */
  who: "w-40",
  /** A row's buttons: they end at the row's edge, and so does their heading. */
  actions: "w-56 justify-end text-right max-md:w-auto",
  /**
   * A row's decision, two slots that start on one line down the column: the
   * suggested answer (w-24), a gap, the other (w-20). Its heading starts
   * where the first slot does.
   */
  decide: "w-46 max-md:w-auto",
  /**
   * What waits for the person on a row, in words, whole: as wide as its longest
   * (the dot and "Waiting for approval", "Possible duplicate", "Missed a question",
   * lib/need-words.ts); the name gives up the room.
   */
  needs: "w-44",
  /**
   * What a Needs you item asks: its chip, whole, then a few words ("[Out of date] Edit",
   * "[Libro is sure] Possible duplicate"), wide enough for both whole; only a detail
   * after them ("Move to …") is cut. A phone keeps the words alone (no chip), whole.
   */
  what: "w-64 max-md:w-36",
  /** What a History change did: its chip alone ("Updated", "Deleted since"), whole. */
  change: "w-28",
} as const

/**
 * Which columns give way as the list narrows (its own width, `@container/grid`),
 * lowest first: a folder's path below 72rem, By below 56rem, the other Where
 * columns below 48rem, the date below 42rem.
 */
const DROP: Partial<Record<GridCellKind, string>> = {
  path: "@max-6xl/grid:hidden",
  who: "@max-4xl/grid:hidden",
  where: "@max-3xl/grid:hidden",
  wide: "@max-3xl/grid:hidden",
  date: "@max-2xl/grid:hidden",
}

type GridCellKind = keyof typeof CELL

/** What a row's menu acts on: where it opens, the id to copy, and a folder's path to ask a change on. */
type RowTarget = { href: string; id: string; request?: string }

type RowMenu = ReturnType<typeof createMenuController<RowTarget>>
const RowMenuContext = React.createContext<RowMenu | null>(null)

const MENU_ITEM =
  "relative flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-hidden select-none pointer-coarse:min-h-11 data-highlighted:bg-accent data-highlighted:text-accent-foreground"

function Grid({
  className,
  children,
  onRequest,
  ...props
}: React.ComponentProps<"div"> & {
  /** A folder row's Request a change: opens its dialog (library-dialogs.tsx). */
  onRequest?: (dir: string) => void
}) {
  const router = useRouter()
  const [menu] = React.useState(() => createMenuController<RowTarget>())
  const [asks, setAsks] = React.useState(false)
  const copy = (text: string, said: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast.success(said),
      () => toast.error("Couldn't copy that.")
    )
  return (
    <RowMenuContext value={menu}>
      <div
        role="table"
        data-slot="grid"
        // Its own width decides which columns it keeps (DROP), not the window's.
        className={cn("@container/grid flex flex-col text-sm", className)}
        {...props}
      >
        {children}
      </div>
      <MenuPrimitive
        controller={menu}
        // Which row it's for: a folder's menu offers Request a change too.
        onPayloadChange={(payload: unknown) =>
          setAsks(Boolean(onRequest && (payload as RowTarget | undefined)?.request))
        }
        onAction={(action: string) => {
          const target = menu.getPayload()
          if (!target) return
          if (action === "open") router.push(target.href)
          if (action === "link") void copy(`${window.location.origin}${target.href}`, "Link copied")
          if (action === "id") void copy(target.id, "Id copied")
          if (action === "request" && target.request) onRequest?.(target.request)
        }}
      >
        <MenuContentPrimitive
          // Named for a screen reader and the agent bridge: a row's right-click menu. Its
          // triggers are the rows themselves, so nothing else names it: the content, kept in
          // the page while closed (hidden), does (UI SDK reads a popup's content for its name).
          aria-label="Row menu"
          keepMounted
          className="z-50 min-w-40 origin-(--transform-origin) rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none transition-[opacity,scale] duration-100 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none"
        >
          <MenuItemPrimitive value="open" data-control="library.row-menu" className={MENU_ITEM}>
            Open
          </MenuItemPrimitive>
          <MenuItemPrimitive value="link" data-control="library.row-menu" className={MENU_ITEM}>
            Copy link
          </MenuItemPrimitive>
          <MenuItemPrimitive value="id" data-control="library.row-menu" className={MENU_ITEM}>
            Copy id
          </MenuItemPrimitive>
          {asks && (
            <MenuItemPrimitive value="request" data-control="library.row-menu" className={MENU_ITEM}>
              Request a change
            </MenuItemPrimitive>
          )}
        </MenuContentPrimitive>
      </MenuPrimitive>
    </RowMenuContext>
  )
}

/**
 * A row and the headings share one line-up, on the pane's content edges
 * (the header row's: its first icon, and Connect's right edge): icons,
 * hairlines and the last column end there. Only a row's hover runs 8px
 * into the padding (GridRow).
 */
const ROW = "flex shrink-0 items-center gap-x-5"

/** The column names, one quiet line over the rows. */
function GridHead({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="row"
      data-slot="grid-head"
      className={cn(ROW, "h-10 border-b text-xs font-medium text-muted-foreground", className)}
      {...props}
    />
  )
}

/**
 * A heading among the rows (History's dates): one quiet line the height of
 * a file's row, so a page of rows still fits the window.
 */
function GridGroup({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="row"
      data-slot="grid-group"
      data-fit-row="row"
      className={cn(
        ROW,
        "h-11 items-end border-b pb-2 text-xs font-medium text-muted-foreground max-md:h-12",
        className
      )}
      {...props}
    >
      {/* The rows under it are its group: a row header spanning the row, not a column's header. */}
      <div role="rowheader" aria-colspan={99}>
        {children}
      </div>
    </div>
  )
}

/**
 * A column's name, as wide as its cells (`kind`; none: the name's, which
 * starts over the names, past the icons). `sort`: pressing it orders the
 * list by this column (the address keeps it), with one quiet arrow on the
 * column in force.
 */
function GridColumn({
  className,
  children,
  kind,
  phone = false,
  sort,
  media = false,
  ...props
}: React.ComponentProps<"div"> & {
  kind?: GridCellKind
  /** The rows lead with an avatar, not an icon: the name's heading starts past it. */
  media?: boolean
  /** Whether a phone keeps this column (the name and the date). */
  phone?: boolean
  sort?: { href: string; direction: "ascending" | "descending" | null }
}) {
  const inner = sort ? (
    <NavLink
      href={sort.href}
      prefetch={false}
      scroll={false}
      data-control="library.sort"
      className="hit-area -mx-1 flex items-center gap-1 rounded-sm px-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[sorted]:text-foreground"
      data-sorted={sort.direction ? "" : undefined}
    >
      {children}
      {sort.direction === "ascending" && <ArrowUpIcon aria-hidden="true" className="size-3" />}
      {sort.direction === "descending" && <ArrowDownIcon aria-hidden="true" className="size-3" />}
    </NavLink>
  ) : (
    children
  )
  return (
    <div
      role="columnheader"
      aria-sort={sort?.direction ?? undefined}
      className={cn(
        "flex min-w-0 items-center",
        kind ? ["shrink-0", CELL[kind]] : "flex-1",
        !phone && "max-md:hidden",
        kind && DROP[kind],
        className
      )}
      {...props}
    >
      {kind ? (
        inner
      ) : (
        // The name's heading starts over the names, past the icons. The indent is
        // inside the column, so it stays as wide as the rows' own name cell.
        <span className={cn("flex min-w-0 items-center", media ? "pl-10" : "pl-6")}>
          {inner}
        </span>
      )}
    </div>
  )
}

/**
 * A row: a file's (40px; 44px on a phone, to touch) or, `tall`, a folder's
 * (56px, two lines). `menu`:
 * what its right-click menu opens and copies.
 */
function GridRow({
  className,
  tall = false,
  menu,
  focused = false,
  decides = false,
  ...props
}: React.ComponentProps<"div"> & {
  tall?: boolean
  menu?: RowTarget
  /** The row an address names (`?item=`): brought out, and scrolled into view. */
  focused?: boolean
  /** The row holds its decision: a phone shows it on a line of its own under the name. */
  decides?: boolean
}) {
  const controller = React.useContext(RowMenuContext)
  const self = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (focused) self.current?.scrollIntoView({ block: "nearest" })
  }, [focused])
  const row = (
    <div
      ref={self}
      role="row"
      data-slot="grid-row"
      data-fit-row={tall ? "tall" : "row"}
      data-focused={focused || undefined}
      className={cn(
        ROW,
        // The highlight alone runs past the content's edges, behind the row.
        "relative isolate border-b outline-none before:pointer-events-none before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 hover:before:bg-muted/40 has-[a:focus-visible]:before:bg-muted/40 data-focused:before:bg-selected data-focused:[&_.text-muted-foreground]:text-foreground has-[[data-slot=link-pending]]:before:bg-selected",
        tall ? "h-15" : "h-11 max-md:h-12",
        decides && "max-md:h-auto max-md:flex-wrap max-md:gap-y-1 max-md:py-2",
        className
      )}
      {...props}
    />
  )
  if (!menu || !controller) return row
  return <MenuContextTriggerPrimitive controller={controller} payload={menu} render={row} />
}

/**
 * A row's name, the link that opens it (the whole row is its target):
 * an icon, the name, a folder's count beside it and its one muted line
 * under it. What waits on it is said in its row's Needs you cell, not
 * with a dot (the dot is the tree's).
 * `label` is what a screen reader and a browser agent hear: "deploys,
 * folder, 18 concepts".
 */
function GridName({
  href,
  icon,
  label,
  count,
  line,
  gist,
  badge,
  children,
}: {
  /** Where it opens; none: the row is all there is (decided in place). */
  href?: string
  icon?: React.ReactNode
  label?: string
  /** A folder's count, quiet beside its name. */
  count?: React.ReactNode
  /** A folder's one muted line: never a file's. */
  line?: React.ReactNode
  /**
   * A file's one sentence, on its own line of the row: after the name and
   * its chips, muted, cut short with the whole of it as its tooltip. For a
   * list whose rows are one line each (Needs you), so they keep one height.
   */
  gist?: string
  badge?: React.ReactNode
  children: React.ReactNode
}) {
  // A name cut short says all of itself to a pointer.
  const whole = typeof children === "string" ? children : undefined
  return (
    <div role="cell" className="flex min-w-0 flex-1 items-center gap-2">
      {icon && (
        <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="flex min-w-0 flex-col">
        <div className="flex min-w-0 items-center gap-2">
          {href ? (
            <NavLink
              href={href}
              prefetch={false}
              aria-label={label}
              title={whole}
              className="truncate font-medium outline-none after:absolute after:inset-0"
            >
              {children}
            </NavLink>
          ) : (
            <span title={whole} className="truncate font-medium">
              {children}
            </span>
          )}
          {count !== undefined && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{count}</span>
          )}
          {/* A status chip is whole or absent: it goes when the list is narrow, never cut. */}
          {badge && (
            <span className="flex shrink-0 whitespace-nowrap max-md:hidden @max-2xl/grid:hidden">
              {badge}
            </span>
          )}
          {gist && (
            <span
              title={gist}
              className="relative z-10 min-w-0 shrink-99 truncate text-xs text-muted-foreground max-md:hidden"
            >
              {gist}
            </span>
          )}
        </div>
        {line !== undefined && (
          <p className="truncate text-xs/5 text-muted-foreground">{line || " "}</p>
        )}
      </div>
    </div>
  )
}

/**
 * The small green dot: something here needs the person. It says so to a
 * pointer (its tooltip) and to a screen reader (its name): "Needs you: 2
 * items". The same dot on the same rows on both sides (lib/needs-dots.ts):
 * the tree's row, and the list's Needs you cell before its words.
 */
function NeedsDot({ label, className }: { label: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-slot="needs-dot"
      className={cn("relative z-10 size-1.5 shrink-0 rounded-full bg-primary", className)}
    />
  )
}

/** A row's quiet cell: where, when, who. One line; a phone keeps only `phone` ones. */
function GridCell({
  className,
  kind,
  phone = false,
  ...props
}: React.ComponentProps<"div"> & { kind: GridCellKind; phone?: boolean }) {
  return (
    <div
      role="cell"
      className={cn(
        "min-w-0 shrink-0 truncate text-muted-foreground tabular-nums",
        CELL[kind],
        // With the room, it says all it has: two lines before it's cut.
        kind === "wide" && "lg:line-clamp-2 lg:whitespace-normal",
        !phone && "max-md:hidden",
        DROP[kind],
        className
      )}
      {...props}
    />
  )
}

/** A row's last cell when it holds buttons: over the row's link, ending at the row's edge. On a phone it's the row's second line, under the name. */
function GridActions({
  className,
  kind = "actions",
  ...props
}: React.ComponentProps<"div"> & { kind?: "actions" | "decide" }) {
  return (
    <div
      role="cell"
      className={cn(
        "relative z-10 flex min-w-0 shrink-0 items-center max-md:w-full max-md:justify-start max-md:pl-6",
        kind === "decide" ? "gap-2" : "gap-1",
        CELL[kind],
        className
      )}
      {...props}
    />
  )
}

/** A link inside a cell (a row's folder): over the row's own link. */
function GridLink({ className, ...props }: React.ComponentProps<typeof NavLink>) {
  return (
    <NavLink
      prefetch={false}
      className={cn(
        "relative z-10 rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  )
}

/**
 * What waits for the person on a row, in words, in its Needs you cell: a
 * folder's "3 waiting", a concept's "A move". Green as the tree's dot,
 * no chip, no icon; a link over the row's own (to the item in Needs you,
 * or into the folder).
 */
function GridWaits({ className, ...props }: React.ComponentProps<typeof NavLink>) {
  return (
    <NavLink
      prefetch={false}
      data-slot="grid-waits"
      className={cn(
        "relative z-10 inline-flex items-center gap-1.5 rounded-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  )
}

/**
 * What a waiting change does to its file, as an editor's source control
 * marks it: M edited (amber), A new (green), D retired (red), read aloud
 * as the word. One fixed slot, the letter centred in it, so a column of
 * them lines up and a chip beside one keeps its distance.
 */
function ChangeLetter({ mark, className }: { mark: "M" | "A" | "D"; className?: string }) {
  const word = { M: "edited", A: "new", D: "retired" }[mark]
  return (
    <span
      role="img"
      aria-label={word}
      title={word}
      data-slot="change-letter"
      data-mark={mark}
      className={cn(
        "inline-flex w-4 shrink-0 justify-center font-mono text-xs font-medium data-[mark=A]:text-primary data-[mark=D]:text-destructive data-[mark=M]:text-warning",
        className
      )}
    >
      {mark}
    </span>
  )
}

export {
  ChangeLetter, Grid, GridActions, GridGroup, GridCell, GridColumn, GridHead, GridLink, GridName, GridRow, GridWaits, NeedsDot }
export type { GridCellKind, RowTarget }
