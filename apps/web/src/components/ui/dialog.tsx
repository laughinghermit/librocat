"use client"

import * as React from "react"
import {
  createDialogController,
  Dialog as DialogPrimitive,
  DialogBackdrop as DialogBackdropPrimitive,
  DialogClose as DialogClosePrimitive,
  DialogContent as DialogContentPrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  DialogTitle as DialogTitlePrimitive,
  DialogTrigger as DialogTriggerPrimitive,
} from "@ui-sdk/react/dialog"
import { XIcon } from "lucide-react"
import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"

/**
 * A focused task over the page (UI SDK's Dialog): it traps focus, closes on
 * Escape or a press outside, and gives focus back to what opened it. Its
 * content is in the page only while it's open.
 */
function Dialog(props: React.ComponentProps<typeof DialogPrimitive>) {
  return <DialogPrimitive {...props} />
}

function DialogTrigger(props: React.ComponentProps<typeof DialogTriggerPrimitive>) {
  return <DialogTriggerPrimitive {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogBackdropPrimitive>) {
  return (
    <DialogBackdropPrimitive
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/10 transition-opacity duration-100 supports-backdrop-filter:backdrop-blur-xs data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  )
}

/**
 * The dialog, the dimmed page behind it, and a close button in its corner.
 * Renders in place, in the top layer. A long dialog keeps its header in
 * view and scrolls what's under it (dialog.md "Scrollable Content"): the
 * dialog holds to the window's height, and each part under the header
 * scrolls within it.
 */
function DialogContent({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof DialogContentPrimitive>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <>
      <DialogOverlay />
      <DialogContentPrimitive
        className={cn(
          "fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg flex-col gap-5 overflow-hidden rounded-xl *:data-[slot=dialog-header]:shrink-0 *:not-data-[slot=dialog-header]:min-h-0 *:not-data-[slot=dialog-header]:scroll-quiet *:not-data-[slot=dialog-header]:overflow-y-auto *:not-data-[slot=dialog-header]:[scrollbar-gutter:auto] bg-popover p-6 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none sm:p-8 backdrop:bg-transparent transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none",
          className
        )}
        {...props}
      >
        {children}
        <DialogClosePrimitive
          aria-label="Close"
          render={<Button variant="ghost" size="icon-sm" className="absolute top-3 right-3" />}
        >
          <XIcon />
        </DialogClosePrimitive>
      </DialogContentPrimitive>
    </>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 pr-8", className)}
      {...props}
    />
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogTitlePrimitive>) {
  return (
    <DialogTitlePrimitive
      className={cn("type-subtitle", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogDescriptionPrimitive>) {
  return (
    <DialogDescriptionPrimitive
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

/** One dialog, several triggers: each trigger and the dialog take the same controller, and code opens it with `controller.open()`. */
export {
  createDialogController,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
}
