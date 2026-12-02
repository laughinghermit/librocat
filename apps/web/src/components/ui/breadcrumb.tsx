import type * as React from "react"
import { ChevronRightIcon } from "lucide-react"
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

/** A step. `parent`: a step back up, which a phone leaves out (it shows the place alone). */
function BreadcrumbItem({
  className,
  parent = false,
  ...props
}: React.ComponentProps<"li"> & { parent?: boolean }) {
  return (
    <li
      className={cn("inline-flex min-w-0 items-center gap-1.5", parent && "max-md:hidden", className)}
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
  return <Tag aria-current="page" className={cn("truncate font-medium text-foreground", className)} {...props} />
}

function BreadcrumbSeparator() {
  return (
    <li role="presentation" aria-hidden="true" className="max-md:hidden [&>svg]:size-3.5">
      <ChevronRightIcon />
    </li>
  )
}

export { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator }
