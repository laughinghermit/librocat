"use client"

import type * as React from "react"
import {
  Tree as TreePrimitive,
  TreeGroup as TreeGroupPrimitive,
  TreeItem as TreeItemPrimitive,
  TreeItemIndicator as TreeItemIndicatorPrimitive,
  TreeItemLabel as TreeItemLabelPrimitive,
} from "@ui-sdk/react/tree"
import { ChevronRightIcon, LoaderCircleIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A hierarchy to move around in (UI SDK's Tree): the explorer's folders.
 * A navigation tree: nothing is selected, `current` marks where the person
 * is and opens the way down to it, and a branch's children load the first
 * time it opens (`loadChildren`). Opening and moving change nothing, so
 * the agent bridge may (lib/agent-policy.ts `library.tree`).
 */
function Tree({ className, ...props }: React.ComponentProps<typeof TreePrimitive>) {
  return (
    <TreePrimitive
      mode="none"
      data-control="library.tree"
      className={cn("flex flex-col gap-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

function TreeItem({ className, ...props }: React.ComponentProps<typeof TreeItemPrimitive>) {
  return <TreeItemPrimitive className={cn("group/tree-item outline-none", className)} {...props} />
}

/**
 * An item's row: 32px (44px to touch; shadcn's sidebar menu button),
 * 16px further in at each depth, 4px between rows, the current one on the
 * quiet surface in 500. Render it as a `NavLink` for a place to go.
 */
function TreeItemLabel({ className, ...props }: React.ComponentProps<typeof TreeItemLabelPrimitive>) {
  return (
    <TreeItemLabelPrimitive
      className={cn(
        "relative flex h-8 min-w-0 cursor-default items-center gap-2 rounded-md pr-2 pl-[calc(var(--tree-level)*1rem-0.5rem)] text-foreground outline-none select-none hover:bg-muted/60 hover:text-foreground pointer-coarse:h-11 data-current:bg-muted data-current:font-medium data-current:text-foreground group-focus-visible/tree-item:ring-2 group-focus-visible/tree-item:ring-ring/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

/** A branch's chevron: it turns when open, and spins while its children load. A leaf keeps its room. */
function TreeItemIndicator({
  className,
  ...props
}: Omit<React.ComponentProps<typeof TreeItemIndicatorPrimitive>, "children">) {
  return (
    <TreeItemIndicatorPrimitive
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-transform hover:text-foreground data-expanded:rotate-90 data-loading:rotate-0 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      {(state: { loading: boolean }) =>
        state.loading ? (
          <LoaderCircleIcon aria-hidden="true" className="animate-spin" />
        ) : (
          <ChevronRightIcon aria-hidden="true" />
        )
      }
    </TreeItemIndicatorPrimitive>
  )
}

/** The room a chevron takes, for an item with none: names line up down a level. */
function TreeItemSpacer() {
  return <span aria-hidden="true" className="size-4 shrink-0" />
}

function TreeGroup({ className, ...props }: React.ComponentProps<typeof TreeGroupPrimitive>) {
  return <TreeGroupPrimitive className={cn("flex flex-col gap-1", className)} {...props} />
}

export { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel, TreeItemSpacer }
