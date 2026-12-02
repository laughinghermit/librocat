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
import { LinkPending } from "@/components/link-pending"

/**
 * The explorer's one list (docs/design.md, "The grid"): rows under
 * hairlines in columns that sit at the same place on every row and in
 * every root. A root picks its column set; from the right, the last two
 * columns are always a date (7rem) and who or what to do (14rem), so the
 * eye finds them in one place whatever the root. A file's row is one line,
 * 44px; a folder's is two, its name and one muted line, 56px. A phone
 * keeps the name and the date. Right-click or long-press a row for its
 * menu (Open, Copy link, Copy id): nothing in it changes anything.
 */
const COLUMNS = {
  /** Name · Changed · By */
  concepts: "md:grid-cols-[minmax(0,1fr)_7rem_14rem]",
  /** Name · Size · Changed · By */
  files: "md:grid-cols-[minmax(0,1fr)_6rem_7rem_14rem]",
  /** Name · Where · Changed · what to do */
  needs: "md:grid-cols-[minmax(0,1fr)_12rem_7rem_14rem]",
  /** Name · Where */
  search: "md:grid-cols-[minmax(0,1fr)_20rem]",
  /** What · When · Who */
  history: "md:grid-cols-[minmax(0,1fr)_7rem_14rem]",
} as const

type GridColumns = keyof typeof COLUMNS

/** What a row's menu acts on: where it opens, and the id to copy. */
type RowTarget = { href: string; id: string }

type RowMenu = ReturnType<typeof createMenuController<RowTarget>>
const RowMenuContext = React.createContext<RowMenu | null>(null)

const MENU_ITEM =
  "relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden select-none pointer-coarse:min-h-11 data-highlighted:bg-accent data-highlighted:text-accent-foreground"

function Grid({
  columns,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { columns: GridColumns }) {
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
        data-columns={columns}
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 text-sm",
          COLUMNS[columns],
          className
        )}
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

const ROW = "col-span-full grid grid-cols-subgrid items-center px-2"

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
 * A column's name. `sort`: pressing it orders the list by this column (the
 * address keeps it), with one quiet arrow on the column in force.
 */
function GridColumn({
  className,
  children,
  phone = false,
  sort,
  ...props
}: React.ComponentProps<"div"> & {
  /** Whether a phone keeps this column (the name and the date). */
  phone?: boolean
  sort?: { href: string; direction: "ascending" | "descending" | null }
}) {
  return (
    <div
      role="columnheader"
      aria-sort={sort?.direction ?? undefined}
      className={cn("flex min-w-0 items-center", !phone && "max-md:hidden", className)}
      {...props}
    >
      {sort ? (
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
      )}
    </div>
  )
}

/**
 * A row: a file's (44px) or, `tall`, a folder's (56px, two lines). `menu`:
 * what its right-click menu opens and copies.
 */
function GridRow({
  className,
  tall = false,
  menu,
  ...props
}: React.ComponentProps<"div"> & { tall?: boolean; menu?: RowTarget }) {
  const controller = React.useContext(RowMenuContext)
  const row = (
    <div
      role="row"
      data-slot="grid-row"
      data-fit-row={tall ? "tall" : "row"}
      className={cn(
        ROW,
        "relative border-b outline-none hover:bg-muted/40 has-[a:focus-visible]:bg-muted/40",
        tall ? "h-14" : "h-11",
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
  children,
}: {
  href: string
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
    <div role="cell" className="flex min-w-0 items-center gap-3">
      {icon && (
        <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="flex min-w-0 flex-col">
        <div className="flex min-w-0 items-center gap-2">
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
          {count !== undefined && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{count}</span>
          )}
          {mark && (
            <span title={mark} className="size-1.5 shrink-0 rounded-full bg-primary">
              <span className="sr-only">{mark}</span>
            </span>
          )}
          {badge && <span className="flex shrink-0 max-md:hidden">{badge}</span>}
        </div>
        {line !== undefined && (
          <p className="truncate text-xs/5 text-muted-foreground">{line || " "}</p>
        )}
      </div>
    </div>
  )
}

/** A row's quiet cell: where, when, who. One line; a phone keeps only `phone` ones. */
function GridCell({
  className,
  phone = false,
  ...props
}: React.ComponentProps<"div"> & { phone?: boolean }) {
  return (
    <div
      role="cell"
      className={cn(
        "min-w-0 truncate text-muted-foreground tabular-nums",
        !phone && "max-md:hidden",
        className
      )}
      {...props}
    />
  )
}

/** A row's last cell when it holds buttons: over the row's link, ending at the row's edge. Not on a phone, where the row opens to decide. */
function GridActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="cell"
      className={cn("relative z-10 flex min-w-0 items-center justify-end gap-1 max-md:hidden", className)}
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

export { Grid, GridActions, GridCell, GridColumn, GridHead, GridLink, GridName, GridRow }
export type { GridColumns, RowTarget }
