"use client"

import type * as React from "react"
import {
  Tabs as TabsPrimitive,
  TabsList as TabsListPrimitive,
  TabsPanel as TabsPanelPrimitive,
  TabsTab as TabsTabPrimitive,
} from "@ui-sdk/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"

import { cn, quietFocus } from "@/lib/utils"

function Tabs({
  className,
  orientation = "horizontal",
  onValueChange,
  ...props
}: Omit<React.ComponentProps<typeof TabsPrimitive>, "onValueChange"> & {
  onValueChange?: (value: string) => void
}) {
  return (
    <TabsPrimitive
      orientation={orientation}
      onValueChange={
        onValueChange &&
        ((value: unknown) => {
          if (typeof value === "string") onValueChange(value)
        })
      }
      className={cn(
        "group/tabs flex gap-inner data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

/*
 * One look for every tab-like control (docs/design.md): Tabs here, the
 * ToggleGroup's choices (Newest/Oldest, a filter), and the navs that are
 * links (the top bar, Settings' tabs, via `tabVariants`). Quiet grey
 * words; the chosen one ink on a pale grey pill. No track, no underline.
 */
const tabVariants = cva(
  "hit-area relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-[current=page]:bg-secondary aria-[current=page]:text-foreground data-pressed:bg-secondary data-pressed:text-foreground data-selected:bg-secondary data-selected:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      size: {
        default: "h-8 px-3 text-sm",
        sm: "h-7 px-2.5 text-sm",
      },
    },
    defaultVariants: { size: "default" },
  }
)

/** The row the choices sit in: it wraps on a narrow screen, every choice whole. */
const tabsListClass = "flex flex-wrap items-center gap-1"

/**
 * `scroll`: one row that scrolls sideways on a narrow screen, with no bar
 * and its end fading out, instead of wrapping a tab onto a line of its own;
 * the chosen tab scrolls into view (TabsTrigger). From `lg` it's a plain row.
 */
function TabsList({
  className,
  scroll = false,
  ...props
}: React.ComponentProps<typeof TabsListPrimitive> & { scroll?: boolean }) {
  return (
    <TabsListPrimitive
      data-scroll={scroll || undefined}
      className={cn(
        tabsListClass,
        "group-data-vertical/tabs:flex-col group-data-vertical/tabs:items-stretch",
        scroll && "max-lg:no-scrollbar max-lg:fade-end max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:pr-6",
        className
      )}
      {...props}
    />
  )
}

/** In a list that scrolls, the tab chosen (or reached with the arrows) scrolls into view. */
function intoView(e: React.SyntheticEvent<HTMLElement>) {
  const list = e.currentTarget.parentElement
  if (list && list.scrollWidth > list.clientWidth) {
    e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })
  }
}

function TabsTrigger({
  className,
  onPointerDown,
  onClick,
  onFocus,
  size,
  ...props
}: React.ComponentProps<typeof TabsTabPrimitive> & VariantProps<typeof tabVariants>) {
  return (
    <TabsTabPrimitive
      onPointerDown={quietFocus(onPointerDown)}
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        intoView(e)
        onClick?.(e as never)
      }}
      onFocus={(e: React.FocusEvent<HTMLElement>) => {
        intoView(e)
        onFocus?.(e as never)
      }}
      className={cn(tabVariants({ size }), "group-data-vertical/tabs:justify-start", className)}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPanelPrimitive>) {
  return (
    <TabsPanelPrimitive
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabVariants, tabsListClass }
