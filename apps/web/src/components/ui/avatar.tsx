"use client"

import * as React from "react"
import {
  Avatar as AvatarPrimitive,
  AvatarFallback as AvatarFallbackPrimitive,
  AvatarImage as AvatarImagePrimitive,
} from "@ui-sdk/react/avatar"
import { cn } from "@/lib/utils"

/** The avatar's name, for its image's `alt` and its fallback's hidden text (avatar.md). */
const Named = React.createContext<string | undefined>(undefined)

function Avatar({
  className,
  size = "default",
  shape = "round",
  label,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive> & {
  size?: "default" | "sm" | "lg"
  /** `square`: a rounded square, for the account's row under the tree. */
  shape?: "round" | "square"
  /**
   * Whose picture it is ("Ada's picture"): the image's `alt`, and hidden
   * text beside the initials, so a screen reader and the agent bridge read
   * the name whether the image or the initials show (avatar.md).
   */
  label?: string
}) {
  return (
    <Named.Provider value={label}>
    <AvatarPrimitive
      data-size={size}
      data-shape={shape}
      className={cn(
        "group/avatar relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken data-[size=lg]:size-10 data-[size=sm]:size-6 data-[shape=square]:rounded-lg data-[shape=square]:after:rounded-lg dark:after:mix-blend-lighten",
        className
      )}
      {...props}
    />
    </Named.Provider>
  )
}

function AvatarImage({ className, alt, ...props }: React.ComponentProps<typeof AvatarImagePrimitive>) {
  return (
    <AvatarImagePrimitive
      alt={React.useContext(Named) ?? alt}
      className={cn(
        "aspect-square size-full rounded-full object-cover group-data-[shape=square]/avatar:rounded-lg",
        className
      )}
      {...props}
    />
  )
}

function AvatarFallback({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AvatarFallbackPrimitive>) {
  const name = React.useContext(Named)
  return (
    <AvatarFallbackPrimitive
      className={cn(
        "flex size-full items-center justify-center rounded-full bg-muted text-sm text-muted-foreground group-data-[shape=square]/avatar:rounded-lg group-data-[size=sm]/avatar:text-xs",
        className
      )}
      {...props}
    >
      {name ? (
        <>
          <span aria-hidden>{children as React.ReactNode}</span>
          <span className="sr-only">{name}</span>
        </>
      ) : (
        children
      )}
    </AvatarFallbackPrimitive>
  )
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "absolute right-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground bg-blend-color ring-2 ring-background select-none",
        "group-data-[size=sm]/avatar:size-2 group-data-[size=sm]/avatar:[&>svg]:hidden",
        "group-data-[size=default]/avatar:size-2.5 group-data-[size=default]/avatar:[&>svg]:size-2",
        "group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2",
        className
      )}
      {...props}
    />
  )
}

function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "group/avatar-group flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background",
        className
      )}
      {...props}
    />
  )
}

function AvatarGroupCount({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground ring-2 ring-background group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6 [&>svg]:size-4 group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 group-has-data-[size=sm]/avatar-group:[&>svg]:size-3",
        className
      )}
      {...props}
    />
  )
}

export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarBadge,
}
