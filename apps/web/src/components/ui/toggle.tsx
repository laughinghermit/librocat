"use client"

import type * as React from "react"
import { Toggle as TogglePrimitive } from "@ui-sdk/react/toggle"
import type { VariantProps } from "class-variance-authority"
import { buttonVariants } from "@/components/ui/button"
import { cn, quietFocus } from "@/lib/utils"

/**
 * A button that stays pressed (UI SDK's Toggle): an outline button, filled
 * green while pressed (`aria-pressed`, `data-pressed`). Its name stays the
 * same both ways; a screen reader says whether it's on.
 */
function Toggle({
  className,
  size = "sm",
  onPointerDown,
  ...props
}: React.ComponentProps<typeof TogglePrimitive> & Pick<VariantProps<typeof buttonVariants>, "size">) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      onPointerDown={quietFocus(onPointerDown)}
      className={cn(
        buttonVariants({ variant: "outline", size }),
        "data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:hover:bg-primary/80 data-pressed:hover:text-primary-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Toggle }
