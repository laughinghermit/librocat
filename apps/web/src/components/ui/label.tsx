"use client";

import type * as React from "react";
import { Label as LabelPrimitive } from "@ui-sdk/react/label";

import { cn } from "@/lib/utils";

/** A label's look, shared with ui/field.tsx's FieldLabel. */
const labelClass =
  "flex items-center gap-2 text-sm leading-none font-medium select-none data-disabled:pointer-events-none data-disabled:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50";

function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive>) {
  return (
    <LabelPrimitive
      className={cn(labelClass, className)}
      {...props}
    />
  );
}

export { Label, labelClass };
