import * as React from "react"
import { renderElement, type RenderProp } from "@ui-sdk/react/primitive"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

import { Separator } from "@/components/ui/separator"

function ItemGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="list"
      data-slot="item-group"
      className={cn(
        // Rows (flush, line, row) draw their own hairlines between them; other items get a small gap.
        "group/item-group flex w-full flex-col gap-2 has-data-[variant=flush]:gap-0 has-data-[variant=line]:gap-0 has-data-[variant=row]:gap-0",
        className
      )}
      {...props}
    />
  )
}

function ItemSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="item-separator"
      orientation="horizontal"
      className={cn("my-2", className)}
      {...props}
    />
  )
}

const itemVariants = cva(
  "group/item flex w-full flex-wrap items-center rounded-lg border text-left text-sm transition-colors duration-100 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
  {
    variants: {
      variant: {
        default: "border-transparent",
        // A row of a page's list: no box, its text on the column's edge, at least 44px tall;
        // the list's first row starts on the section's top line.
        flush: "min-h-11 rounded-none border-transparent first:pt-0 last:pb-0",
        // A row of the Library's lists (under hairlines, edge to edge): `line` holds
        // its own buttons; `row` opens something, with a quiet hover.
        line: "min-h-11 rounded-none border-transparent",
        row: "min-h-11 cursor-pointer rounded-none border-transparent hover:bg-muted/40",
      },
      size: {
        default: "gap-2.5 px-3 py-2.5",
        sm: "gap-2.5 px-3 py-2.5",
        xs: "gap-2 px-2.5 py-2 in-data-[slot=menu-content]:p-0",
      },
    },
    // A hairline above each row but a list's first.
    compoundVariants: [
      {
        variant: ["flush", "line", "row"],
        class: "border-x-0 border-t border-b-0 border-t-border px-0 py-3 first:border-t-0",
      },
      // The Library's rows sit a little closer, so one more fits the window (lib/fit.ts).
      { variant: ["line", "row"], class: "py-2.5" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Item({
  className,
  variant = "default",
  size = "default",
  render,
  ...props
}: React.ComponentProps<"div"> & { render?: RenderProp } & VariantProps<typeof itemVariants>) {
  return renderElement(
    "div",
    {
      ...props,
      className: cn(itemVariants({ variant, size, className })),
      "data-slot": "item",
      "data-variant": variant,
      "data-size": size,
    },
    render
  )
}

const itemMediaVariants = cva(
  "flex shrink-0 items-center justify-center gap-2 group-has-data-[slot=item-description]/item:translate-y-0.5 group-has-data-[slot=item-description]/item:self-start [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        icon: "[&_svg:not([class*='size-'])]:size-4",
        image:
          "size-10 overflow-hidden rounded-sm group-data-[size=sm]/item:size-8 group-data-[size=xs]/item:size-6 [&_img]:size-full [&_img]:object-cover",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function ItemMedia({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemMediaVariants>) {
  return (
    <div
      data-slot="item-media"
      data-variant={variant}
      className={cn(itemMediaVariants({ variant, className }))}
      {...props}
    />
  )
}

function ItemContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-content"
      className={cn(
        "flex flex-1 flex-col gap-1 group-data-[size=xs]/item:gap-0 [&+[data-slot=item-content]]:flex-none",
        className
      )}
      {...props}
    />
  )
}

function ItemTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-title"
      className={cn(
        "line-clamp-1 flex w-fit items-center gap-2 text-sm leading-snug font-medium underline-offset-4",
        className
      )}
      {...props}
    />
  )
}

/** `full`: every line shows, at a reading measure (a setting's description holds facts: a price, a date); else two at most. */
function ItemDescription({
  className,
  full = false,
  ...props
}: React.ComponentProps<"p"> & { full?: boolean }) {
  return (
    <p
      data-slot="item-description"
      className={cn(
        full ? "max-w-measure" : "line-clamp-2",
        "text-left text-sm leading-normal font-normal text-muted-foreground group-data-[size=xs]/item:text-xs [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
        className
      )}
      {...props}
    />
  )
}

/**
 * A concept's or a file's title in a row, in the book face (type-entry),
 * with its badges after it, wrapping on a phone. People and agents in rows
 * use ItemTitle; what's in the library uses this.
 */
function ItemEntry({ className, children, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="item-entry"
      className={cn("flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1", className)}
      {...props}
    >
      {children}
    </span>
  )
}

/** The words of an ItemEntry: the title itself. */
function ItemEntryTitle({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="item-entry-title" className={cn("type-entry", className)} {...props} />
}

/**
 * A row's quiet facts on its right: who, then when, on the row's centre
 * line, the one its buttons (ItemActions) sit on (docs/design.md, "Row
 * alignment"). Who drops on a phone, where the row keeps its title and its
 * time.
 */
function ItemMeta({
  who,
  when,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  who?: React.ReactNode
  when?: React.ReactNode
}) {
  if (!who && !when) return null
  return (
    <span
      data-slot="item-meta"
      className={cn(
        "ml-auto flex shrink-0 items-baseline gap-3 text-sm font-normal text-muted-foreground tabular-nums",
        className
      )}
      {...props}
    >
      {who && <span className="hidden max-w-80 truncate sm:inline">{who}</span>}
      {when}
    </span>
  )
}

/** A list's label over its rows: a day in the timeline, Needs you. */
function ItemGroupLabel({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="item-group-label"
      className={cn("pb-2 text-sm font-medium text-muted-foreground", className)}
      {...props}
    />
  )
}

/**
 * A row's buttons. `wrap`: on a phone they take their own line under the
 * row's text (Needs you's decisions, a teammate's role and Remove), so the
 * text keeps the row's width and every button stays in reach.
 */
function ItemActions({
  className,
  wrap = false,
  ...props
}: React.ComponentProps<"div"> & { wrap?: boolean }) {
  return (
    <div
      data-slot="item-actions"
      className={cn(
        "flex items-center gap-2",
        // Under the text, not under the row's avatar (size-8 and the row's gap).
        // From `sm` they end the row in a column of one width, so the times before them line up.
        wrap &&
          "max-sm:basis-full max-sm:flex-wrap max-sm:group-has-data-[slot=item-media]/item:pl-10.5 sm:min-w-48 sm:justify-end",
        className
      )}
      {...props}
    />
  )
}

function ItemHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-header"
      className={cn(
        "flex basis-full items-center justify-between gap-2",
        className
      )}
      {...props}
    />
  )
}

function ItemFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-footer"
      className={cn(
        "flex basis-full items-center justify-between gap-2",
        className
      )}
      {...props}
    />
  )
}

export {
  Item,
  ItemMedia,
  ItemContent,
  ItemActions,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  ItemDescription,
  ItemHeader,
  ItemFooter,
  ItemEntry,
  ItemEntryTitle,
  ItemGroupLabel,
  ItemMeta,
}
