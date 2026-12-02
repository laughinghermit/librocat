"use client"

import * as React from "react"
import { Button as ButtonPrimitive } from "@ui-sdk/react/button"
import {
  Command as CommandPrimitive,
  CommandEmpty as CommandEmptyPrimitive,
  CommandGroup as CommandGroupPrimitive,
  CommandGroupLabel as CommandGroupLabelPrimitive,
  CommandInput as CommandInputPrimitive,
  CommandItem as CommandItemPrimitive,
  CommandList as CommandListPrimitive,
  CommandSeparator as CommandSeparatorPrimitive,
} from "@ui-sdk/react/command"
import {
  Dialog as DialogPrimitive,
  DialogBackdrop as DialogBackdropPrimitive,
  DialogContent as DialogContentPrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  DialogTitle as DialogTitlePrimitive,
} from "@ui-sdk/react/dialog"
import { SearchIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A field over a list of things to run (UI SDK's Command, shadcn's look):
 * typing narrows the list, the arrows move the highlight, Enter runs the
 * highlighted row, and focus stays in the field. `filter={false}` when the
 * caller decides what's listed.
 */
function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      className={cn("flex min-h-0 w-full flex-col overflow-hidden text-popover-foreground", className)}
      {...props}
    />
  )
}

/**
 * The command dialog: the field and its list over the page, near the top
 * of the window (a phone: across its top, edge to edge). It closes on
 * Escape or a press outside. `title` and `description` name it for a
 * screen reader; nothing shows them.
 */
function CommandDialog({
  title,
  description,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive> & {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <DialogPrimitive {...props}>
      <DialogBackdropPrimitive className="fixed inset-0 isolate z-50 bg-black/10 transition-opacity duration-100 supports-backdrop-filter:backdrop-blur-xs data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none" />
      <DialogContentPrimitive className="fixed inset-x-0 top-[12vh] z-50 mx-auto mt-0 mb-auto flex max-h-[min(40rem,calc(100dvh-14vh))] w-[calc(100%-2rem)] max-w-xl flex-col overflow-hidden rounded-xl bg-popover p-0 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none transition-[opacity,scale] duration-150 backdrop:bg-transparent data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none max-sm:top-0 max-sm:max-h-dvh max-sm:w-full max-sm:max-w-none max-sm:rounded-t-none">
        <DialogTitlePrimitive className="sr-only">{title}</DialogTitlePrimitive>
        <DialogDescriptionPrimitive className="sr-only">{description}</DialogDescriptionPrimitive>
        {children}
      </DialogContentPrimitive>
    </DialogPrimitive>
  )
}

/** The field, a magnifier before it; `end`: what sits at its right (a shortcut's keys, a spinner). */
function CommandInput({
  className,
  end,
  ...props
}: React.ComponentProps<typeof CommandInputPrimitive> & { end?: React.ReactNode }) {
  return (
    <div data-slot="command-input-row" className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
      <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <CommandInputPrimitive
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground max-md:text-base",
          className
        )}
        {...props}
      />
      {end}
    </div>
  )
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandListPrimitive>) {
  return (
    <CommandListPrimitive
      className={cn("scroll-quiet min-h-0 flex-1 [scrollbar-gutter:auto] scroll-py-1 overflow-y-auto p-1 outline-none", className)}
      {...props}
    />
  )
}

function CommandEmpty({ className, ...props }: React.ComponentProps<typeof CommandEmptyPrimitive>) {
  return (
    <CommandEmptyPrimitive
      className={cn("py-6 text-center text-sm text-muted-foreground not-data-empty:hidden", className)}
      {...props}
    />
  )
}

function CommandGroup({ className, ...props }: React.ComponentProps<typeof CommandGroupPrimitive>) {
  return <CommandGroupPrimitive className={cn("flex flex-col", className)} {...props} />
}

function CommandGroupLabel({
  className,
  ...props
}: React.ComponentProps<typeof CommandGroupLabelPrimitive>) {
  return (
    <CommandGroupLabelPrimitive
      className={cn("px-2 py-1.5 text-xs font-medium text-muted-foreground", className)}
      {...props}
    />
  )
}

/** A row: an icon, its words, and at its right `CommandHint` (a shortcut, a price). The highlighted one is what Enter runs. */
function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandItemPrimitive>) {
  return (
    <CommandItemPrimitive
      className={cn(
        "relative flex min-h-9 cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground data-pending:opacity-80 pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg:not([class*='text-'])]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

/** What a row says quietly at its right edge: "1 credit", where a folder is, a shortcut's keys. */
function CommandHint({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-hint"
      className={cn(
        "ml-auto flex shrink-0 items-center gap-2 pl-3 text-xs text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

/**
 * The field in a header row that opens the dialog (shadcn's docs search):
 * a button that looks like a field, its words and shortcut inside; on a
 * phone, the magnifier alone. One UI SDK Button at every width, so the
 * agent bridge lists it once, by its name.
 */
function CommandField({
  className,
  children,
  hint,
  ...props
}: Omit<React.ComponentProps<typeof ButtonPrimitive>, "children"> & {
  children?: React.ReactNode
  /** Its shortcut, at the right. */
  hint?: React.ReactNode
}) {
  return (
    <ButtonPrimitive
      data-slot="command-field"
      className={cn(
        "flex size-8 min-w-0 shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-transparent text-sm text-muted-foreground outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-md:text-foreground md:w-48 md:justify-start md:border-input md:px-2.5 md:hover:bg-muted/40 lg:w-64 2xl:w-80",
        className
      )}
      {...props}
    >
      <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-left max-md:hidden">{children}</span>
      {hint && <span className="flex max-md:hidden">{hint}</span>}
    </ButtonPrimitive>
  )
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandSeparatorPrimitive>) {
  return <CommandSeparatorPrimitive className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />
}

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandField,
  CommandGroup,
  CommandGroupLabel,
  CommandHint,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
}
