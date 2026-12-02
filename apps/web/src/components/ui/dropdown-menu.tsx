"use client"

import * as React from "react"
import {
  Menu as MenuPrimitive,
  MenuCheckboxItem as MenuCheckboxItemPrimitive,
  MenuContent as MenuContentPrimitive,
  MenuGroup as MenuGroupPrimitive,
  MenuGroupLabel as MenuGroupLabelPrimitive,
  MenuItem as MenuItemPrimitive,
  MenuItemIndicator as MenuItemIndicatorPrimitive,
  MenuRadioGroup as MenuRadioGroupPrimitive,
  MenuRadioItem as MenuRadioItemPrimitive,
  MenuSeparator as MenuSeparatorPrimitive,
  MenuSub as MenuSubPrimitive,
  MenuSubContent as MenuSubContentPrimitive,
  MenuSubTrigger as MenuSubTriggerPrimitive,
  MenuTrigger as MenuTriggerPrimitive,
} from "@ui-sdk/react/menu"
import { cn } from "@/lib/utils"
import { ChevronRightIcon, CheckIcon } from "lucide-react"

const ITEM =
  "relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden pointer-coarse:min-h-11 select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

const POPUP =
  "scroll-quiet z-50 max-h-(--available-height) min-w-32 [scrollbar-gutter:auto] origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none transition-[opacity,scale] duration-100 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none"

function DropdownMenu(props: React.ComponentProps<typeof MenuPrimitive>) {
  return <MenuPrimitive {...props} />
}

function DropdownMenuTrigger(
  props: React.ComponentProps<typeof MenuTriggerPrimitive>
) {
  return <MenuTriggerPrimitive {...props} />
}

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  className,
  ...props
}: React.ComponentProps<typeof MenuContentPrimitive>) {
  return (
    <MenuContentPrimitive
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className={cn("w-(--anchor-width)", POPUP, className)}
      {...props}
    />
  )
}

function DropdownMenuGroup(
  props: React.ComponentProps<typeof MenuGroupPrimitive>
) {
  return <MenuGroupPrimitive {...props} />
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof MenuGroupLabelPrimitive> & {
  inset?: boolean
}) {
  return (
    <MenuGroupLabelPrimitive
      data-inset={inset || undefined}
      className={cn(
        "px-1.5 py-1 text-xs font-medium text-muted-foreground data-inset:pl-7",
        className
      )}
      {...props}
    />
  )
}

type ItemProps = Omit<
  React.ComponentProps<typeof MenuItemPrimitive>,
  "onClick"
> & {
  inset?: boolean
  variant?: "default" | "destructive"
  /** Runs when the item is chosen, by pointer or keyboard (the item's `onSelect`). */
  onClick?: (event: Event) => unknown
  /** Kept from the old API: plain items close when chosen anyway. */
  closeOnClick?: boolean
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  onClick,
  onSelect,
  closeOnClick,
  closeOnSelect,
  ...props
}: ItemProps) {
  return (
    <MenuItemPrimitive
      data-inset={inset || undefined}
      data-variant={variant}
      destructive={variant === "destructive" || undefined}
      onSelect={onSelect ?? onClick}
      closeOnSelect={closeOnSelect ?? closeOnClick}
      className={cn(
        "group/dropdown-menu-item",
        ITEM,
        "not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:data-highlighted:bg-destructive/10 data-[variant=destructive]:data-highlighted:text-destructive data-[variant=destructive]:*:[svg]:text-destructive",
        className
      )}
      {...props}
    />
  )
}

/** A menu item that is a link (`href`); Enter follows it like a click. */
function DropdownMenuLinkItem({
  href,
  target,
  rel,
  ...props
}: ItemProps & { href: string; target?: string; rel?: string }) {
  return (
    <DropdownMenuItem
      render={<a href={href} target={target} rel={rel} />}
      {...props}
    />
  )
}

function DropdownMenuSub(props: React.ComponentProps<typeof MenuSubPrimitive>) {
  return <MenuSubPrimitive {...props} />
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: Omit<React.ComponentProps<typeof MenuSubTriggerPrimitive>, "children"> & {
  children?: React.ReactNode
  inset?: boolean
}) {
  return (
    <MenuSubTriggerPrimitive
      data-inset={inset || undefined}
      className={cn(ITEM, "data-open:bg-accent data-open:text-accent-foreground", className)}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto" />
    </MenuSubTriggerPrimitive>
  )
}

function DropdownMenuSubContent({
  className,
  ...props
}: React.ComponentProps<typeof MenuSubContentPrimitive>) {
  return (
    <MenuSubContentPrimitive
      className={cn(POPUP, "w-auto min-w-24 shadow-lg", className)}
      {...props}
    />
  )
}

function DropdownMenuCheckboxItem({
  className,
  children,
  inset,
  ...props
}: Omit<React.ComponentProps<typeof MenuCheckboxItemPrimitive>, "children"> & {
  children?: React.ReactNode
  inset?: boolean
}) {
  return (
    <MenuCheckboxItemPrimitive
      data-inset={inset || undefined}
      className={cn(ITEM, "pr-8 data-highlighted:**:text-accent-foreground", className)}
      {...props}
    >
      <span className="pointer-events-none absolute right-2 flex items-center justify-center">
        <MenuItemIndicatorPrimitive>
          <CheckIcon />
        </MenuItemIndicatorPrimitive>
      </span>
      {children}
    </MenuCheckboxItemPrimitive>
  )
}

function DropdownMenuRadioGroup(
  props: React.ComponentProps<typeof MenuRadioGroupPrimitive>
) {
  return <MenuRadioGroupPrimitive {...props} />
}

function DropdownMenuRadioItem({
  className,
  children,
  inset,
  closeOnClick,
  closeOnSelect,
  ...props
}: Omit<React.ComponentProps<typeof MenuRadioItemPrimitive>, "children"> & {
  children?: React.ReactNode
  inset?: boolean
  /** The old name of `closeOnSelect`. */
  closeOnClick?: boolean
}) {
  return (
    <MenuRadioItemPrimitive
      data-inset={inset || undefined}
      closeOnSelect={closeOnSelect ?? closeOnClick}
      className={cn(ITEM, "pr-8 data-highlighted:**:text-accent-foreground", className)}
      {...props}
    >
      <span className="pointer-events-none absolute right-2 flex items-center justify-center">
        <MenuItemIndicatorPrimitive>
          <CheckIcon />
        </MenuItemIndicatorPrimitive>
      </span>
      {children}
    </MenuRadioItemPrimitive>
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof MenuSeparatorPrimitive>) {
  return (
    <MenuSeparatorPrimitive
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground group-data-highlighted/dropdown-menu-item:text-accent-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
