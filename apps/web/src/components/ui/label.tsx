"use client";

import type * as React from "react";
import { Label as LabelPrimitive } from "@ui-sdk/react/label";

import { cn } from "@/lib/utils";

/** A `data-slot` given here replaces the SDK's (`field-label`, say). */
function Label({
  className,
  "data-slot": slot,
  ...props
}: React.ComponentProps<typeof LabelPrimitive> & { "data-slot"?: string }) {
  return (
    <LabelPrimitive
      render={slot ? <label data-slot={slot} /> : undefined}
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
