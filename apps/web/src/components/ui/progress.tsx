"use client";

import type * as React from "react";
import {
  Progress as ProgressPrimitive,
  ProgressIndicator as ProgressIndicatorPrimitive,
  ProgressLabel as ProgressLabelPrimitive,
  ProgressTrack as ProgressTrackPrimitive,
  ProgressValue as ProgressValuePrimitive,
} from "@ui-sdk/react/progress";

import { cn } from "@/lib/utils";

/** `tone` colors the bar, and the value too, as a limit gets close (`warning`) or is reached (`destructive`). */
function Progress({
  className,
  children,
  value,
  tone = "default",
  ...props
}: Omit<React.ComponentProps<typeof ProgressPrimitive>, "children"> & {
  children?: React.ReactNode;
  tone?: "default" | "warning" | "destructive" }) {
  return (
    <ProgressPrimitive
      value={value}
      data-tone={tone}
      // One compact row from md up: the label, the bar, then the value (given last via order).
      className={cn(
        "group/progress flex flex-wrap gap-3 md:grid md:grid-cols-[12rem_minmax(0,1fr)_10rem] md:items-center md:gap-6",
        className,
      )}
      {...props}
    >
      {children}
      <ProgressTrack>
        <ProgressIndicator />
      </ProgressTrack>
    </ProgressPrimitive>
  );
}

function ProgressTrack({ className, ...props }: React.ComponentProps<typeof ProgressTrackPrimitive>) {
  return (
    <ProgressTrackPrimitive
      className={cn(
        "relative flex h-1.5 w-full items-center overflow-x-hidden rounded-full bg-input",
        className,
      )}
      {...props}
    />
  );
}

function ProgressIndicator({ className, ...props }: React.ComponentProps<typeof ProgressIndicatorPrimitive>) {
  return (
    <ProgressIndicatorPrimitive
      className={cn(
        "h-full bg-primary transition-all group-data-[tone=destructive]/progress:bg-destructive group-data-[tone=warning]/progress:bg-warning",
        className,
      )}
      {...props}
    />
  );
}

function ProgressLabel({ className, ...props }: React.ComponentProps<typeof ProgressLabelPrimitive>) {
  return (
    <ProgressLabelPrimitive
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function ProgressValue({ className, ...props }: React.ComponentProps<typeof ProgressValuePrimitive>) {
  return (
    <ProgressValuePrimitive
      className={cn(
        "ml-auto text-sm text-muted-foreground tabular-nums group-data-[tone=destructive]/progress:font-medium group-data-[tone=destructive]/progress:text-destructive group-data-[tone=warning]/progress:font-medium group-data-[tone=warning]/progress:text-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue };
