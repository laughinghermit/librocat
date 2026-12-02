"use client"

import * as React from "react"
import { Loader2Icon } from "lucide-react"
import { SHOW_AFTER } from "@/lib/pending"
import { cn } from "@/lib/utils"

/**
 * The one spinner (docs/design.md, "Waiting"): 16px, the muted colour (a
 * button's own colour inside one), one turn a second. Its room is kept
 * from the start and it shows only after SHOW_AFTER (lib/pending.ts), so
 * a quick wait shows nothing and nothing moves; under reduced motion it
 * holds still. It says "Loading" (or `aria-label`) to a screen reader.
 */
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  const [shown, setShown] = React.useState(false)
  React.useEffect(() => {
    const timer = setTimeout(() => setShown(true), SHOW_AFTER)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Loader2Icon
      data-slot="spinner"
      data-shown={shown || undefined}
      role="status"
      aria-label="Loading"
      className={cn(
        "size-4 shrink-0 animate-spin text-muted-foreground opacity-0 data-shown:opacity-100 motion-reduce:animate-none in-data-[slot=button]:text-current",
        className
      )}
      {...props}
    />
  )
}

export { Spinner }
