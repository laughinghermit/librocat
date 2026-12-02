"use client"

import type * as React from "react"
import {
  Collapsible as CollapsiblePrimitive,
  CollapsiblePanel as CollapsiblePanelPrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from "@ui-sdk/react/collapsible"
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
