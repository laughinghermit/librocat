"use client"

import * as React from "react"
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
 * Whether a way folds its middle into "…" (shadcn's Collapsed breadcrumb):
 * only when its steps, all shown, are wider than the room. `natural` is a
 * hidden copy of the way with every step (it never folds, so the answer
 * can't swing back and forth); `room` is the breadcrumb. Measured before
 * the paint (a layout effect) and again as either changes size. The
 * server can't measure: it paints a way of five steps or more folded,
 * fewer unfolded, which a reload keeps unless the way is the exception.
 */
function useFold(steps: number) {
  const room = React.useRef<HTMLElement>(null)
  const natural = React.useRef<HTMLOListElement>(null)
  const [folded, setFolded] = React.useState(steps >= 5)
  React.useLayoutEffect(() => {
    const nav = room.current
    const all = natural.current
    if (!nav || !all) return
    const check = () => setFolded(steps > 2 && all.scrollWidth > nav.clientWidth + 1)
    check()
    const seen = new ResizeObserver(check)
    seen.observe(nav)
    seen.observe(all)
    return () => seen.disconnect()
  }, [steps])
  return { room, natural, folded }
}

/** The hidden copy useFold measures: every step's words (generated content) and chevrons, as wide as they are. */
function BreadcrumbMeasure({
  labels,
  ref,
}: {
  labels: string[]
  ref: React.Ref<HTMLOListElement>
}) {
  return (
    <ol
      ref={ref}
      aria-hidden="true"
      inert
      className="pointer-events-none invisible absolute top-0 left-0 flex w-max items-center gap-1.5 text-sm whitespace-nowrap"
    >
      {labels.map((l, i) => (
        <React.Fragment key={`${i}:${l}`}>
          {i > 0 && <ChevronRightIcon className="size-3.5" />}
          {/* The words as generated content: as wide as the step, but no text a search for
              the step's name finds twice. */}
          <li
            data-label={l}
            className={cn(
              "before:content-[attr(data-label)]",
              i === labels.length - 1 && "font-medium"
            )}
          />
        </React.Fragment>
      ))}
    </ol>
  )
}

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
      className={cn("relative min-w-0 overflow-hidden", className)}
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
 * A step. `parent`: a step before the last, whole (never cut), which a
 * phone leaves out (it shows the last step alone). The last step is the
 * one that may be cut, as a last resort.
 */
function BreadcrumbItem({
  className,
  parent = false,
  ...props
}: React.ComponentProps<"li"> & { parent?: boolean }) {
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1.5",
        parent ? "shrink-0 max-md:hidden" : "min-w-0 shrink [&>a]:truncate",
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

/** The chevron between two steps. */
function BreadcrumbSeparator() {
  return (
    <li role="presentation" aria-hidden="true" className="max-md:hidden [&>svg]:size-3.5">
      <ChevronRightIcon />
    </li>
  )
}

/**
 * The middle of the way, folded (shadcn's Collapsed and Dropdown
 * breadcrumb): "…", a menu of the steps it holds, each a link. Its press
 * area is 24px, round the 16px dots.
 */
function BreadcrumbEllipsis({ steps }: { steps: { label: string; href?: string }[] }) {
  return (
    <li className="inline-flex shrink-0 items-center max-md:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="More of the path"
          title={steps.map((x) => x.label).join(" / ")}
          // Moving around only: the agent bridge may open it (lib/agent-policy.ts).
          data-control="nav.path"
          className="relative flex items-center rounded-sm outline-none before:absolute before:-inset-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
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

export { Breadcrumb, BreadcrumbEllipsis, BreadcrumbMeasure, useFold, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator }
