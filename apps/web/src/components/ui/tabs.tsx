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
      // Choosing a tab only shows another panel: the agent bridge may (lib/agent-policy.ts).
      data-control="library.view"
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
 * Two looks, after shadcn/ui's (docs/design.md):
 * - `line`, a page's tabs (the Library's, Settings', a file's Preview and
 *   Text): words at 60% ink, the chosen one in ink with a 2px rule under
 *   it, as shadcn's line tabs.
 * - `pill`, a choice of a few (the top bar's two places, a ToggleGroup,
 *   Connect's agents, Monthly or Annual): the chosen one on a pale pill,
 *   as shadcn's toggles and ghost buttons.
 * The chosen one is whichever the SDK or the link marks: `data-selected`,
 * `data-pressed`, or `aria-current=page`.
 */
const tabVariants = cva(
  "hit-area relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent font-medium whitespace-nowrap transition-colors outline-none hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        pill: "text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground data-pressed:bg-muted data-pressed:text-foreground data-selected:bg-muted data-selected:text-foreground",
        line: "text-muted-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground after:opacity-0 after:transition-opacity aria-[current=page]:text-foreground aria-[current=page]:after:opacity-100 data-selected:text-foreground data-selected:after:opacity-100",
      },
      size: {
        default: "h-8 px-3 text-sm",
        sm: "h-8 px-2.5 text-sm",
      },
    },
    compoundVariants: [{ variant: "line", class: "h-9 px-2" }],
    defaultVariants: { variant: "pill", size: "default" },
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
  variant = "pill",
  ...props
}: React.ComponentProps<typeof TabsListPrimitive> & {
  scroll?: boolean
  /** `line`: a page's tabs, their words on the column's edge (give each trigger `line` too). */
  variant?: "line" | "pill"
}) {
  return (
    <TabsListPrimitive
      data-scroll={scroll || undefined}
      className={cn(
        tabsListClass,
        variant === "line" && "-mx-2 gap-0",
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
  variant,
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
      className={cn(tabVariants({ variant, size }), "group-data-vertical/tabs:justify-start", className)}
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
