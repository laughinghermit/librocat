import type * as React from "react"
import Link from "next/link"
import { ChevronRightIcon, MoreHorizontalIcon } from "lucide-react"
import { cn } from "@/lib/utils"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { NavLink } from "@/components/ui/nav-link"
import { LinkReport } from "@/components/ui/nav-progress"

/**
 * The breadcrumb's width under which a way of three or more steps folds its
 * middle into "…" (shadcn's Collapsed breadcrumb): a container query on the
 * breadcrumb itself, so the server and the browser paint the same and
 * nothing moves on load.
 */
const FOLDED = "@max-[30rem]/crumbs:hidden"
const UNFOLDED = "@min-[30rem]/crumbs:hidden"

/**
 * Where the person is, as the way down to it (shadcn's Breadcrumb): each
 * step a link back up, the last one the place itself. One line. A step is
 * whole or folded, never cut: when the way doesn't fit, the first step and
 * the place stay and the middle folds into "…" (BreadcrumbEllipsis); the
 * place is cut only as a last resort, its whole title in its tooltip.
 */
function Breadcrumb({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      aria-label="Breadcrumb"
      data-slot="breadcrumb"
      className={cn("@container/crumbs min-w-0 overflow-hidden", className)}
      {...props}
    />
  )
}

function BreadcrumbList({ className, ...props }: React.ComponentProps<"ol">) {
  return (
    <ol
      className={cn("flex items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground", className)}
      {...props}
    />
  )
}

/**
 * A step. `parent`: a step back up, whole (never cut), which a phone
 * leaves out (it shows the place alone). `middle`: a step between the
 * first and the place, folded into "…" when the breadcrumb is narrow.
 * The place itself is the one that may be cut, last.
 */
function BreadcrumbItem({
  className,
  parent = false,
  middle = false,
  ...props
}: React.ComponentProps<"li"> & { parent?: boolean; middle?: boolean }) {
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1.5",
        parent ? "shrink-0 max-md:hidden" : "min-w-0 shrink",
        middle && FOLDED,
        className
      )}
      {...props}
    />
  )
}

function BreadcrumbLink({ className, ...props }: React.ComponentProps<typeof NavLink>) {
  return (
    <NavLink
      prefetch={false}
      className={cn(
        "hit-area rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  )
}

/** The place itself. `heading`: it is the screen's name too (a list has no other title). */
function BreadcrumbPage({
  className,
  heading = false,
  ...props
}: Omit<React.ComponentProps<"span">, "ref"> & { heading?: boolean }) {
  const Tag = heading ? "h1" : "span"
  // Cut only as a last resort: its whole title is its tooltip.
  const title = typeof props.children === "string" ? props.children : undefined
  return (
    <Tag
      aria-current="page"
      title={title}
      className={cn("truncate font-medium text-foreground", className)}
      {...props}
    />
  )
}

/** The chevron between two steps. `middle`: before a middle step, so it folds with it. */
function BreadcrumbSeparator({ middle = false, folded = false }: { middle?: boolean; folded?: boolean }) {
  return (
    <li
      role="presentation"
      aria-hidden="true"
      className={cn("max-md:hidden [&>svg]:size-3.5", middle && FOLDED, folded && UNFOLDED)}
    >
      <ChevronRightIcon />
    </li>
  )
}

/**
 * The middle of the way, folded (shadcn's Collapsed and Dropdown
 * breadcrumb): "…", a menu of the steps it holds, each a link. `always`:
 * folded at any width (a way of five steps or more); else only while the
 * breadcrumb is narrow, when its steps hide.
 */
function BreadcrumbEllipsis({
  steps,
  always = false,
}: {
  steps: { label: string; href?: string }[]
  always?: boolean
}) {
  return (
    <li className={cn("inline-flex shrink-0 items-center max-md:hidden", !always && UNFOLDED)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="More of the path"
          title={steps.map((x) => x.label).join(" / ")}
          // Moving around only: the agent bridge may open it (lib/agent-policy.ts).
          data-control="nav.path"
          className="hit-area flex items-center rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <MoreHorizontalIcon aria-hidden="true" className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {steps.map((x) =>
            x.href ? (
              <DropdownMenuItem key={x.href} render={<Link href={x.href} prefetch={false} />}>
                {x.label}
                <LinkReport />
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem key={x.label} disabled>
                {x.label}
              </DropdownMenuItem>
            )
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}

export { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator }
