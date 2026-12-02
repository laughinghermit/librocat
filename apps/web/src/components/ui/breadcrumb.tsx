import type * as React from "react"
import { ChevronRightIcon, MoreHorizontalIcon } from "lucide-react"
import { cn } from "@/lib/utils"

import { NavLink } from "@/components/ui/nav-link"

/**
 * Where the person is, as the way down to it (shadcn's Breadcrumb): each
 * step a link back up, the last one the place itself. One line; a long
 * way down scrolls sideways inside it rather than wrap.
 */
function Breadcrumb({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      aria-label="Breadcrumb"
      data-slot="breadcrumb"
      className={cn("no-scrollbar min-w-0 overflow-x-auto", className)}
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
 * A step. `parent`: a step back up, which a phone leaves out (it shows the
 * place alone). `titled`: the place is a document whose page shows its
 * title as the heading, so in a tight row the title gives way and the
 * folders above it stay.
 */
function BreadcrumbItem({
  className,
  parent = false,
  titled = false,
  ...props
}: React.ComponentProps<"li"> & { parent?: boolean; titled?: boolean }) {
  return (
    <li
      className={cn(
        // A step back up gives way first, cut with an ellipsis; the place itself keeps its start.
        "inline-flex min-w-0 items-center gap-1.5",
        titled
          ? parent
            ? "shrink-0 max-md:hidden"
            : "min-w-8 shrink-[1000]"
          : parent
            ? "shrink-[4] max-md:hidden"
            : "min-w-24 shrink",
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
        "hit-area truncate rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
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
  return <Tag aria-current="page" className={cn("truncate font-medium text-foreground", className)} {...props} />
}

function BreadcrumbSeparator() {
  return (
    <li role="presentation" aria-hidden="true" className="max-md:hidden [&>svg]:size-3.5">
      <ChevronRightIcon />
    </li>
  )
}

/** The steps left out of a long way down (shadcn's BreadcrumbEllipsis): three dots, where the last of them goes. */
function BreadcrumbEllipsis({ href, label }: { href?: string; label: string }) {
  const dots = <MoreHorizontalIcon aria-hidden="true" className="size-4" />
  return (
    <li className="inline-flex shrink-0 items-center max-md:hidden">
      {href ? (
        <NavLink
          href={href}
          prefetch={false}
          aria-label={label}
          title={label}
          className="hit-area rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {dots}
        </NavLink>
      ) : (
        <span role="img" aria-label={label} title={label}>
          {dots}
        </span>
      )}
    </li>
  )
}

export { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator }
