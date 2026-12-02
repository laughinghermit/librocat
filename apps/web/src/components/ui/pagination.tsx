"use client"

import type * as React from "react"
import Link from "next/link"
import { LinkReport } from "@/components/ui/nav-progress"
import {
  Pagination as PaginationPrimitive,
  PaginationEllipsis as PaginationEllipsisPrimitive,
  PaginationItem as PaginationItemPrimitive,
  PaginationLink as PaginationLinkPrimitive,
  PaginationList as PaginationListPrimitive,
  PaginationNext as PaginationNextPrimitive,
  PaginationPrevious as PaginationPreviousPrimitive,
} from "@ui-sdk/react/pagination"
import type { VariantProps } from "class-variance-authority"
import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon } from "lucide-react"
import { cn } from "@/lib/utils"

import { buttonVariants } from "@/components/ui/button"

/**
 * UI SDK's pagination, shadcn's look. Give it `getHref`: every page and
 * step is then a Next.js link, never prefetched, and the page's link is
 * marked `aria-current`. A change the owner keeps in place cancels it
 * (`details.cancel()` in `onPageChange`), so the link doesn't navigate.
 */
function Pagination({
  className,
  "aria-label": label = "Pages",
  ...props
}: React.ComponentProps<typeof PaginationPrimitive>) {
  return (
    <PaginationPrimitive
      aria-label={label}
      // Turning a page only reads: the agent bridge may (lib/agent-policy.ts).
      data-control="nav.link"
      data-slot="pagination"
      className={cn("mx-auto flex w-full justify-center", className)}
      {...props}
    />
  )
}

function PaginationContent({
  className,
  ...props
}: React.ComponentProps<typeof PaginationListPrimitive>) {
  return (
    <PaginationListPrimitive
      data-slot="pagination-content"
      className={cn("flex items-center gap-0.5", className)}
      {...props}
    />
  )
}

function PaginationItem(props: React.ComponentProps<typeof PaginationItemPrimitive>) {
  return <PaginationItemPrimitive data-slot="pagination-item" {...props} />
}

/**
 * A page or a step as a router link, with the `href` the root's `getHref`
 * gave it. A page of another read on its way: the pressed number takes the
 * current page's look at once and the pane's progress line runs
 * (ui/nav-progress.tsx).
 */
const asLink = ({ children, ...props }: Record<string, unknown>) => (
  <Link {...props} href={typeof props.href === "string" ? props.href : ""} prefetch={false}>
    {children as React.ReactNode}
    <LinkReport />
  </Link>
)

function PaginationLink({
  className,
  size = "icon",
  ...props
}: Omit<React.ComponentProps<typeof PaginationLinkPrimitive>, "className"> &
  Pick<VariantProps<typeof buttonVariants>, "size"> & { className?: string }) {
  return (
    <PaginationLinkPrimitive
      // A page of the list, for the agent bridge too (lib/agent-policy.ts).
      data-control="nav.link"
      className={(state) =>
        cn(
          buttonVariants({ variant: state.current ? "outline" : "ghost", size }),
          "has-[[data-slot=link-pending]]:border-border has-[[data-slot=link-pending]]:bg-background",
          className
        )
      }
      render={asLink}
      {...props}
    />
  )
}

function PaginationPrevious({
  className,
  text = "Previous",
  ...props
}: Omit<React.ComponentProps<typeof PaginationPreviousPrimitive>, "className" | "children"> & {
  className?: string
  text?: string
}) {
  return (
    <PaginationPreviousPrimitive
      aria-label="Go to previous page"
      data-control="nav.link"
      className={cn(buttonVariants({ variant: "ghost" }), "pl-1.5!", className)}
      render={asLink}
      {...props}
    >
      <ChevronLeftIcon data-icon="inline-start" />
      <span className="hidden sm:block">{text}</span>
    </PaginationPreviousPrimitive>
  )
}

function PaginationNext({
  className,
  text = "Next",
  ...props
}: Omit<React.ComponentProps<typeof PaginationNextPrimitive>, "className" | "children"> & {
  className?: string
  text?: string
}) {
  return (
    <PaginationNextPrimitive
      aria-label="Go to next page"
      data-control="nav.link"
      className={cn(buttonVariants({ variant: "ghost" }), "pr-1.5!", className)}
      render={asLink}
      {...props}
    >
      <span className="hidden sm:block">{text}</span>
      <ChevronRightIcon data-icon="inline-end" />
    </PaginationNextPrimitive>
  )
}

function PaginationEllipsis({
  className,
  ...props
}: Omit<React.ComponentProps<typeof PaginationEllipsisPrimitive>, "className" | "children"> & {
  className?: string
}) {
  return (
    <PaginationEllipsisPrimitive
      data-slot="pagination-ellipsis"
      className={cn(
        "flex size-8 items-center justify-center [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <MoreHorizontalIcon />
    </PaginationEllipsisPrimitive>
  )
}

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
}
