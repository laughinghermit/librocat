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
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, ChevronRightIcon } from "lucide-react"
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
 * link, Copy id): nothing in it changes anything.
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
} as const

type GridCellKind = keyof typeof CELL

/** What a row's menu acts on: where it opens, and the id to copy. */
type RowTarget = { href: string; id: string }

type RowMenu = ReturnType<typeof createMenuController<RowTarget>>
const RowMenuContext = React.createContext<RowMenu | null>(null)

const MENU_ITEM =
  "relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden select-none pointer-coarse:min-h-11 data-highlighted:bg-accent data-highlighted:text-accent-foreground"

function Grid({ className, children, ...props }: React.ComponentProps<"div">) {
  const router = useRouter()
  const [menu] = React.useState(() => createMenuController<RowTarget>())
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
        onAction={(action: string) => {
          const target = menu.getPayload()
          if (!target) return
          if (action === "open") router.push(target.href)
          if (action === "link") void copy(`${window.location.origin}${target.href}`, "Link copied")
          if (action === "id") void copy(target.id, "Id copied")
        }}
      >
        <MenuContentPrimitive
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
  open = false,
  ...props
}: React.ComponentProps<"div"> & {
  /** It is open in place: one surface with what shows under it. */
  open?: boolean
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
      data-open={open || undefined}
      className={cn(
        ROW,
        "data-open:border-b-0 data-open:before:bg-muted/40",
        // The highlight alone runs past the content's edges, behind the row.
        "relative isolate border-b outline-none before:pointer-events-none before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 hover:before:bg-muted/40 has-[a:focus-visible]:before:bg-muted/40 data-focused:before:bg-muted/40",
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
 * under it, and a small green dot when something in it needs the person.
 * `label` is what a screen reader and a browser agent hear: "deploys,
 * folder, 18 concepts".
 */
function GridName({
  href,
  icon,
  label,
  count,
  line,
  mark,
  badge,
  expanded,
  onPress,
  onOpen,
  onSpace,
  children,
}: {
  /** Space on the row's link: it opens in place (Enter follows the link). */
  onSpace?: () => void
  /** It opens in place, under its row: whether it is open (its line gives way to what shows). */
  expanded?: boolean
  /** A press on the row's link, before it is followed: `preventDefault()` keeps the page. */
  onPress?: (e: React.MouseEvent<HTMLAnchorElement>) => void
  /** A double press: the link is followed after all (its own page). */
  onOpen?: () => void
  /** Where it opens; none: the row is all there is (decided in place). */
  href?: string
  icon?: React.ReactNode
  label?: string
  /** A folder's count, quiet beside its name. */
  count?: React.ReactNode
  /** A folder's one muted line: never a file's. */
  line?: React.ReactNode
  /** What the dot says ("2 need you"); none: no dot. */
  mark?: string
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
              aria-expanded={expanded}
              onClick={onPress}
              onDoubleClick={onOpen}
              onKeyDown={
                onSpace
                  ? (e: React.KeyboardEvent) => {
                      if (e.key !== " ") return
                      e.preventDefault()
                      onSpace()
                    }
                  : undefined
              }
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
          {mark && <NeedsDot label={mark} />}
          {badge && <span className="flex shrink-0 max-md:hidden">{badge}</span>}
        </div>
        {line !== undefined && !expanded && (
          <p className="truncate text-xs/5 text-muted-foreground">{line || " "}</p>
        )}
      </div>
    </div>
  )
}

/**
 * The small green dot: something here needs the person. It says so to a
 * pointer (its tooltip) and to a screen reader (its name): "Needs you: 2
 * items". The one mark of its kind, in a list's rows and in the tree.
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
        className
      )}
      {...props}
    />
  )
}

/** A row's last cell when it holds buttons: over the row's link, ending at the row's edge. On a phone it's the row's second line, under the name. */
function GridActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="cell"
      className={cn(
        "relative z-10 flex min-w-0 shrink-0 items-center gap-1 max-md:w-full max-md:justify-start max-md:pl-7.5",
        CELL.actions,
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
 * What a waiting change does to its file, as an editor marks it: M edited,
 * A new, D retired. Quiet gray, read aloud as the word.
 */
function ChangeLetter({ mark, className }: { mark: "M" | "A" | "D"; className?: string }) {
  const word = { M: "edited", A: "new", D: "retired" }[mark]
  return (
    <span
      role="img"
      aria-label={word}
      title={word}
      className={cn("shrink-0 font-mono text-xs text-muted-foreground", className)}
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
function GridOpens({
  shown = false,
  expands,
}: {
  shown?: boolean
  /** The row opens in place: a chevron down, turned up while it is open. */
  expands?: "closed" | "open"
}) {
  return (
    <span aria-hidden="true" className="-ml-3 flex w-4 shrink-0 justify-end text-muted-foreground">
      {expands ? (
        <ChevronDownIcon
          className={cn(
            "size-4 transition-transform motion-reduce:transition-none",
            expands === "open" && "rotate-180"
          )}
        />
      ) : (
        shown && <ChevronRightIcon className="size-4" />
      )}
    </span>
  )
}

/**
 * What a row shows under itself when it opens in place (a document,
 * explorer-list.tsx): the row's full width on the same edges, a faint
 * surface and the hairline under it, its content starting under the name.
 */
function GridExpanded({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="row"
      data-slot="grid-expanded"
      className={cn(
        "relative isolate shrink-0 border-b pt-1 pb-4 pl-7.5 before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 before:bg-muted/40",
        className
      )}
      {...props}
    />
  )
}

export {
  ChangeLetter, Grid, GridActions, GridExpanded, GridOpens, GridCell, GridColumn, GridHead, GridLink, GridName, GridRow, NeedsDot }
export type { GridCellKind, RowTarget }
