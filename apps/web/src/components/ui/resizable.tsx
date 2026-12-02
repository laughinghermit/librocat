"use client"

import type * as React from "react"
import {
  createResizableController,
  Resizable as ResizablePrimitive,
  ResizableHandle as ResizableHandlePrimitive,
  ResizablePanel as ResizablePanelPrimitive,
} from "@ui-sdk/react/resizable"
import { cn } from "@/lib/utils"

/**
 * Panes side by side with a handle to drag between them (UI SDK's
 * Resizable; shadcn's names). `autoSaveId` remembers the widths in this
 * browser. Under `md` the panes stack as one column and the handle goes:
 * a phone has no room for two.
 */
function ResizablePanelGroup({ className, ...props }: React.ComponentProps<typeof ResizablePrimitive>) {
  return (
    <ResizablePrimitive
      className={cn("flex min-h-0 w-full max-md:flex-col data-[orientation=vertical]:flex-col", className)}
      {...props}
    />
  )
}

function ResizablePanel({ className, ...props }: React.ComponentProps<typeof ResizablePanelPrimitive>) {
  return (
    <ResizablePanelPrimitive
      className={cn("min-h-0 min-w-0 max-md:!w-full max-md:!flex-none max-md:!basis-auto", className)}
      {...props}
    />
  )
}

/** The hairline between two panes: wider to grab than it looks, green while dragged or focused. */
function ResizableHandle({ className, ...props }: React.ComponentProps<typeof ResizableHandlePrimitive>) {
  return (
    <ResizableHandlePrimitive
      className={cn(
        "relative w-px shrink-0 bg-border outline-none transition-colors after:absolute after:inset-y-0 after:-inset-x-1.5 data-hovering:bg-ring data-dragging:bg-primary focus-visible:bg-primary max-md:hidden motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  )
}

export { createResizableController, ResizableHandle, ResizablePanel, ResizablePanelGroup }
