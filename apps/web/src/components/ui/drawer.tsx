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
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * A sheet from the screen's edge (UI SDK's Drawer; shadcn's names): a
 * phone's way to the explorer's folders. It traps focus, closes on Escape,
 * a press outside or a swipe, and gives focus back to what opened it.
 */
function Drawer({ side = "left", ...props }: React.ComponentProps<typeof DrawerPrimitive>) {
  return <DrawerPrimitive side={side} {...props} />
}

function DrawerTrigger(props: React.ComponentProps<typeof DrawerTriggerPrimitive>) {
  return <DrawerTriggerPrimitive data-control="library.tree" {...props} />
}

function DrawerClose(props: React.ComponentProps<typeof DrawerClosePrimitive>) {
  return <DrawerClosePrimitive {...props} />
}

/** The sheet and the dimmed page behind it. It scrolls inside itself. */
function DrawerContent({ className, children, ...props }: React.ComponentProps<typeof DrawerContentPrimitive>) {
  return (
    <>
      <DrawerBackdropPrimitive className="fixed inset-0 z-50 bg-black/10 supports-backdrop-filter:backdrop-blur-xs" />
      <DrawerContentPrimitive
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(20rem,85vw)] flex-col gap-2 overflow-y-auto bg-popover p-3 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none",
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

/**
 * A row's details beside the list (shadcn's data-table Drawer): from the
 * right on a wide screen, full height, where the page behind stays usable
 * (`modal={false}` on its Drawer: no backdrop, the list still scrolls and
 * its rows still press); from the bottom on a phone, over a dimmed page.
 * Its header and footer stay put and its body scrolls.
 */
function DrawerPanel({
  side,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerContentPrimitive> & { side: "right" | "bottom" }) {
  return (
    <>
      {side === "bottom" && (
        <DrawerBackdropPrimitive className="fixed inset-0 z-50 bg-black/10" />
      )}
      <DrawerContentPrimitive
        data-slot="drawer-panel"
        // The panel itself takes focus: its text stays at its start, and no field asks for a keyboard.
        initialFocus="content"
        className={cn(
          "fixed z-50 flex flex-col bg-popover text-popover-foreground shadow-lg outline-none",
          side === "right"
            ? "top-14 right-0 bottom-0 w-[min(30rem,100vw)] border-l"
            : "inset-x-0 bottom-0 max-h-[80dvh] rounded-t-xl border-t",
          className
        )}
        {...props}
      >
        {children}
      </DrawerContentPrimitive>
    </>
  )
}

/** A panel's title and one line under it (shadcn's DrawerHeader). */
function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="drawer-header" className={cn("flex shrink-0 flex-col gap-1 p-4", className)} {...props} />
}

/** A panel's own text, the part that scrolls. */
function DrawerBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-body"
      className={cn("scroll-quiet flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-2 pb-4 pl-4 text-sm", className)}
      {...props}
    />
  )
}

/** A panel's actions, the primary first, at its end (shadcn's DrawerFooter, in a row). */
function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("flex shrink-0 flex-wrap items-center justify-end gap-2 border-t p-4", className)}
      {...props}
    />
  )
}

/** A panel's heading and line, as shadcn's: the title plain, the description shown. */
function DrawerPanelTitle({ className, ...props }: React.ComponentProps<typeof DrawerTitlePrimitive>) {
  return <DrawerTitlePrimitive className={cn("type-heading", className)} {...props} />
}

function DrawerPanelDescription({ className, ...props }: React.ComponentProps<typeof DrawerDescriptionPrimitive>) {
  return <DrawerDescriptionPrimitive className={cn("text-sm text-muted-foreground", className)} {...props} />
}

/** "Done": the panel's close, an outline button (shadcn's). */
function DrawerDone({ className, ...props }: React.ComponentProps<typeof DrawerClosePrimitive>) {
  return (
    <DrawerClosePrimitive
      data-control="library.row"
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerDone,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerPanelDescription,
  DrawerPanelTitle,
  DrawerTitle,
  DrawerTrigger,
}
