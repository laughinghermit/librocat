"use client"

import type * as React from "react"
import {
  Drawer as DrawerPrimitive,
  DrawerBackdrop as DrawerBackdropPrimitive,
  DrawerClose as DrawerClosePrimitive,
  DrawerContent as DrawerContentPrimitive,
  DrawerDescription as DrawerDescriptionPrimitive,
  DrawerTitle as DrawerTitlePrimitive,
  DrawerTrigger as DrawerTriggerPrimitive,
} from "@ui-sdk/react/drawer"
import { cn } from "@/lib/utils"

/**
 * A sheet from the screen's edge (UI SDK's Drawer; shadcn's names): a
 * phone's way to the explorer's folders. It traps focus, closes on Escape,
 * a press outside or a swipe, and gives focus back to what opened it.
 */
function Drawer(props: React.ComponentProps<typeof DrawerPrimitive>) {
  return <DrawerPrimitive side="left" {...props} />
}

function DrawerTrigger(props: React.ComponentProps<typeof DrawerTriggerPrimitive>) {
  return <DrawerTriggerPrimitive data-control="library.tree" {...props} />
}

function DrawerClose(props: React.ComponentProps<typeof DrawerClosePrimitive>) {
  return <DrawerClosePrimitive {...props} />
}

/**
 * The sheet and the dimmed page behind it: a size and a surface only; the
 * drawer places and moves it (drawer.md "Composition"). Long content goes
 * in an inner `min-h-0 flex-1 overflow-y-auto` area, so a drag scrolls it
 * first ("Scrollable Content"): the explorer's drawer has one.
 */
function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerContentPrimitive>) {
  return (
    <>
      <DrawerBackdropPrimitive className="fixed inset-0 z-50 bg-black/10 supports-backdrop-filter:backdrop-blur-xs" />
      <DrawerContentPrimitive
        className={cn(
          "flex h-full w-[min(20rem,85vw)] flex-col gap-2 bg-popover p-3 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none",
          className
        )}
        {...props}
      >
        {children}
      </DrawerContentPrimitive>
    </>
  )
}

function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerTitlePrimitive>) {
  return <DrawerTitlePrimitive className={cn("type-heading px-2 pt-1", className)} {...props} />
}

function DrawerDescription({ className, ...props }: React.ComponentProps<typeof DrawerDescriptionPrimitive>) {
  return <DrawerDescriptionPrimitive className={cn("sr-only", className)} {...props} />
}

export { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger }
