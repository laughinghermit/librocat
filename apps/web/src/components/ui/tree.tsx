"use client"

import type * as React from "react"
import {
  Tree as TreePrimitive,
  TreeGroup as TreeGroupPrimitive,
  TreeItem as TreeItemPrimitive,
  TreeItemIndicator as TreeItemIndicatorPrimitive,
  TreeItemLabel as TreeItemLabelPrimitive,
} from "@ui-sdk/react/tree"
import { ChevronRightIcon } from "lucide-react"
import { Spinner } from "@/components/ui/spinner"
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
 * The selected row's look, the tree's and Settings' side nav's (and a list
 * row brought out, ui/grid.tsx): the `selected` surface, clearly darker
 * than a hovered row's, the name in ink at 500, and a 2px green bar on the
 * row's left edge. `data-folded`: a folded folder over the selected row
 * wears it, so the mark isn't lost. A row pressed takes the look at once,
 * while its page is on its way (NavLink's `link-pending`).
 */
const SELECTED =
  "has-[[data-slot=link-pending]]:bg-selected has-[[data-slot=link-pending]]:font-medium data-current:bg-selected data-current:font-medium data-current:text-foreground data-current:hover:bg-selected data-current:before:absolute data-current:before:inset-y-1.5 data-current:before:left-0 data-current:before:w-0.5 data-current:before:rounded-full data-current:before:bg-primary data-folded:bg-selected data-folded:font-medium data-folded:hover:bg-selected data-folded:before:absolute data-folded:before:inset-y-1.5 data-folded:before:left-0 data-folded:before:w-0.5 data-folded:before:rounded-full data-folded:before:bg-primary"

/**
 * An item's row: 36px (44px to touch; shadcn's sidebar menu button),
 * 16px further in at each depth, 4px between rows, the selected one as
 * SELECTED says. Render it as a `NavLink` for a place to go.
 */
function TreeItemLabel({ className, ...props }: React.ComponentProps<typeof TreeItemLabelPrimitive>) {
  return (
    <TreeItemLabelPrimitive
      className={cn(
        "relative flex h-9 min-w-0 cursor-default items-center gap-2 rounded-md pr-2 pl-[calc(var(--tree-level)*1rem-0.5rem)] text-foreground outline-none select-none hover:bg-muted/60 hover:text-foreground pointer-coarse:h-11 group-focus-visible/tree-item:ring-2 group-focus-visible/tree-item:ring-ring/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        SELECTED,
        className
      )}
      {...props}
    />
  )
}

/**
 * A branch's chevron: it turns when open, and spins while its children
 * load. The glyph is 16px; what it takes a press on is 24px (4px round
 * it, into the indent and half the gap to the icon), the rest of the row
 * the link. A leaf keeps its room.
 */
function TreeItemIndicator({
  className,
  ...props
}: Omit<React.ComponentProps<typeof TreeItemIndicatorPrimitive>, "children">) {
  return (
    <TreeItemIndicatorPrimitive
      data-slot="tree-indicator"
      className={cn(
        "relative flex size-4 shrink-0 before:absolute before:-inset-1 items-center justify-center rounded-sm text-muted-foreground transition-transform hover:text-foreground data-expanded:rotate-90 data-loading:rotate-0 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      {(state: { loading: boolean }) =>
        state.loading ? (
          <Spinner aria-label="Opening" />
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
