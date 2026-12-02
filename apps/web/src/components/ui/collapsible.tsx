"use client"

import type * as React from "react"
import {
  Collapsible as CollapsiblePrimitive,
  CollapsiblePanel as CollapsiblePanelPrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from "@ui-sdk/react/collapsible"
import { ChevronRightIcon } from "lucide-react"
import { quietFocus } from "@/lib/utils"

// Opening and closing only shows what's there: the agent bridge may (lib/agent-policy.ts).
function Collapsible(props: React.ComponentProps<typeof CollapsiblePrimitive>) {
  return <CollapsiblePrimitive data-control="library.row" {...props} />
}

function CollapsibleTrigger({
  onPointerDown,
  ...props
}: React.ComponentProps<typeof CollapsibleTriggerPrimitive>) {
  return (
    <CollapsibleTriggerPrimitive
      data-control="library.row"
      onPointerDown={quietFocus(onPointerDown)}
      {...props}
    />
  )
}

function CollapsibleContent(
  props: React.ComponentProps<typeof CollapsiblePanelPrimitive>
) {
  return <CollapsiblePanelPrimitive {...props} />
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }

/**
 * A file's one quiet disclosure, under its text: "Details", closed until
 * asked for, holding what the file is filed as (its folder, tags, links,
 * versions). Opening it changes nothing and reads nothing: what it shows
 * came with the page.
 */
function Details({ children, label = "Details" }: { children: React.ReactNode; label?: string }) {
  return (
    <CollapsiblePrimitive data-control="library.row" className="border-t">
      <CollapsibleTriggerPrimitive
        data-control="library.row"
        onPointerDown={quietFocus()}
        className="group/details hit-area flex h-11 w-full items-center gap-2 rounded-sm text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 transition-transform group-data-open/details:rotate-90 motion-reduce:transition-none"
        />
        {label}
      </CollapsibleTriggerPrimitive>
      <CollapsiblePanelPrimitive className="pb-6">{children}</CollapsiblePanelPrimitive>
    </CollapsiblePrimitive>
  )
}

export { Details }
