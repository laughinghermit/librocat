"use client"

import type * as React from "react"
import {
  Toggle as TogglePrimitive,
  ToggleGroup as ToggleGroupPrimitive,
} from "@ui-sdk/react/toggle"
import type { VariantProps } from "class-variance-authority"
import { cn, quietFocus } from "@/lib/utils"

import { tabVariants, tabsListClass } from "@/components/ui/tabs"

/**
 * A few choices, one or none pressed (Newest/Oldest, a filter, who new
 * people join as): the same look as Tabs (ui/tabs.tsx), so every
 * tab-like control reads as one.
 */
function ToggleGroup({
  className,
  orientation = "horizontal",
  children,
  ...props
}: Omit<React.ComponentProps<typeof ToggleGroupPrimitive>, "children"> & {
  children?: React.ReactNode
  orientation?: "horizontal" | "vertical"
}) {
  return (
    <ToggleGroupPrimitive
      orientation={orientation}
      className={cn(tabsListClass, "w-fit data-vertical:flex-col data-vertical:items-stretch", className)}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive>
  )
}

function ToggleGroupItem({
  className,
  children,
  size,
  onPointerDown,
  ...props
}: React.ComponentProps<typeof TogglePrimitive> & VariantProps<typeof tabVariants>) {
  return (
    <TogglePrimitive
      onPointerDown={quietFocus(onPointerDown)}
      className={cn(tabVariants({ size }), "focus-visible:z-10", className)}
      {...props}
    >
      {children}
    </TogglePrimitive>
  )
}

export { ToggleGroup, ToggleGroupItem }
