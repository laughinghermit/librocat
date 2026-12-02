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
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "@/lib/toast"

import { NavLink } from "@/components/ui/nav-link"
import { LinkPending } from "@/components/link-pending"

/**
 * The explorer's one list (docs/design.md, "The explorer"): rows under
 * hairlines, each cell a fixed width by what it holds (`CELL`), so a
 * column sits at the same place on every row and in every root, a heading
 * sits over its cells, and a list leaves out a column it has nothing for.
 * A file's row is one line, 40px; a folder's is two, its name and one
 * muted line, 56px (the tree's rows are 32px: one 8px scale). A phone
 * keeps the name and the date. Right-click a row for its menu (Open, Copy
 * link, Copy id, and on a folder Request a change, which opens its dialog):
 * nothing in it changes anything by itself. The green dot is the tree's:
 * a list says what waits in words, in its Needs you column (GridWaits).
 */
const CELL = {
  /** A folder's path. */
  where: "w-48",
  /** A search's Where, a member's agents: it takes the room the name leaves, and says all it can. */
  wide: "w-80 lg:w-auto lg:flex-1",
  size: "w-20",
  /** How many a folder holds: a number, at its column's right. */
  count: "w-20 justify-end text-right",
  date: "w-28",
  who: "w-56",
  /** A row's buttons: they end at the row's edge, and so does their heading. */
  actions: "w-56 justify-end text-right max-md:w-auto",
  /**
   * A row's decision, two slots that start on one line down the column: the
   * suggested answer (w-24), a gap, the other (w-20). Its heading starts
   * where the first slot does.
   */
  decide: "w-46 max-md:w-auto",
  /** What waits for the person on a row, in words ("3 waiting", "A move"). */
  needs: "w-36",
} as const

/** Below which width a column gives way, before the phone's own cut. */
const NARROW = { lg: "max-lg:hidden", xl: "max-xl:hidden" } as const

type GridNarrow = keyof typeof NARROW

type GridCellKind = keyof typeof CELL

/** What a row's menu acts on: where it opens, the id to copy, and a folder's path to ask a change on. */
type RowTarget = { href: string; id: string; request?: string }

type RowMenu = ReturnType<typeof createMenuController<RowTarget>>
const RowMenuContext = React.createContext<RowMenu | null>(null)

const MENU_ITEM =
  "relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden select-none pointer-coarse:min-h-11 data-highlighted:bg-accent data-highlighted:text-accent-foreground"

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
        className={cn("flex flex-col text-sm", className)}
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
          // Named for a screen reader and the agent bridge: a row's right-click menu.
          aria-label="Row menu"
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
const ROW = "flex shrink-0 items-center gap-x-6"

/** The column names, one quiet line over the rows. */
function GridHead({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="row"
      data-slot="grid-head"
      className={cn(ROW, "h-9 border-b text-xs font-medium text-muted-foreground", className)}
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
        "h-10 items-end border-b pb-1.5 text-xs font-medium text-muted-foreground max-md:h-11",
        className
      )}
      {...props}
    >
      <div role="columnheader" aria-colspan={99}>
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
  narrow,
  ...props
}: React.ComponentProps<"div"> & {
  kind?: GridCellKind
  /** Below this width the column gives way. */
  narrow?: GridNarrow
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
        narrow && NARROW[narrow],
        className
      )}
      {...props}
    >
      {kind ? (
        inner
      ) : (
        // The name's heading starts over the names, past the icons. The indent is
        // inside the column, so it stays as wide as the rows' own name cell.
        <span className={cn("flex min-w-0 items-center", media ? "pl-11.5" : "pl-7.5")}>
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
        "relative isolate border-b outline-none before:pointer-events-none before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 hover:before:bg-muted/40 has-[a:focus-visible]:before:bg-muted/40 data-focused:before:bg-accent",
        tall ? "h-14" : "h-10 max-md:h-11",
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
  return (
    <div role="cell" className="flex min-w-0 flex-1 items-center gap-3.5">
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
              className={cn(
                "truncate outline-none after:absolute after:inset-0",
                line !== undefined && "font-medium"
              )}
            >
              {children}
              <LinkPending />
            </NavLink>
          ) : (
            <span className={cn("truncate", line !== undefined && "font-medium")}>{children}</span>
          )}
          {count !== undefined && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{count}</span>
          )}
          {badge && <span className="flex shrink-0 max-md:hidden">{badge}</span>}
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
 * items". The tree's mark alone: a list says it in words (GridWaits).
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
  narrow,
  ...props
}: React.ComponentProps<"div"> & { kind: GridCellKind; phone?: boolean; narrow?: GridNarrow }) {
  return (
    <div
      role="cell"
      className={cn(
        "min-w-0 shrink-0 truncate text-muted-foreground tabular-nums",
        CELL[kind],
        // With the room, it says all it has: two lines before it's cut.
        kind === "wide" && "lg:line-clamp-2 lg:whitespace-normal",
        !phone && "max-md:hidden",
        narrow && NARROW[narrow],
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
        "relative z-10 flex min-w-0 shrink-0 items-center max-md:w-full max-md:justify-start max-md:pl-7.5",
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
        "relative z-10 rounded-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50",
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

/**
 * A row's far right edge: one quiet chevron on a row that opens a folder,
 * and the same room, empty, on the rows and the heading beside it, so the
 * columns line up.
 */
function GridOpens({ shown = false }: { shown?: boolean }) {
  return (
    <span aria-hidden="true" className="-ml-3 flex w-4 shrink-0 justify-end text-muted-foreground">
      {shown && <ChevronRightIcon className="size-4" />}
    </span>
  )
}

export {
  ChangeLetter, Grid, GridActions, GridGroup, GridOpens, GridCell, GridColumn, GridHead, GridLink, GridName, GridRow, GridWaits, NeedsDot }
export type { GridCellKind, GridNarrow, RowTarget }
