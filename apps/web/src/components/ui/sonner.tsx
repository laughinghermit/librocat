"use client";

import { ToastRegion, Toast, ToastAction, ToastDescription, ToastTitle } from "@ui-sdk/react/toast";
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { toast } from "@/lib/toast";

const ICON = "hidden size-4 shrink-0";

/** Where `toast()` shows: the bottom corner, newest in front, the rest stacked behind. */
const Toaster = () => {
  return (
    <ToastRegion
      toaster={toast}
      side="bottom"
      align="end"
      className="fixed right-4 bottom-4 left-4 z-50 h-(--toast-front-height) transition-[height] duration-300 data-expanded:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*8px)] sm:right-6 sm:bottom-6 sm:left-auto sm:w-89 motion-reduce:transition-none"
    >
      {() => (
        <Toast className="group/toast absolute inset-x-0 bottom-0 z-[calc(100-var(--toast-index))] flex h-(--toast-height) translate-x-(--toast-swipe-x,0px) translate-y-[calc(var(--toast-index)*-14px+var(--toast-swipe-y,0px))] scale-[calc(1-var(--toast-index)*0.05)] items-center gap-1.5 overflow-hidden rounded-lg border border-border bg-popover p-4 text-sm text-popover-foreground shadow-lg transition-[translate,scale,opacity,height] duration-400 select-none not-data-front:not-data-expanded:h-(--toast-front-height) data-expanded:translate-y-[calc(-1*(var(--toast-offset)+var(--toast-index)*8px)+var(--toast-swipe-y,0px))] data-expanded:scale-100 data-starting-style:transition-none data-starting-style:data-front:translate-y-full data-ending-style:opacity-0 data-starting-style:not-data-front:opacity-0 data-swiping:transition-none motion-reduce:transition-opacity">
          <CircleCheckIcon className={`${ICON} group-data-[type=success]/toast:block`} aria-hidden="true" />
          <InfoIcon className={`${ICON} group-data-[type=info]/toast:block`} aria-hidden="true" />
          <TriangleAlertIcon className={`${ICON} group-data-[type=warning]/toast:block`} aria-hidden="true" />
          <OctagonXIcon className={`${ICON} group-data-[type=error]/toast:block`} aria-hidden="true" />
          <Loader2Icon className={`${ICON} animate-spin motion-reduce:animate-none group-data-[type=loading]/toast:block`} aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <ToastTitle className="font-medium" />
            <ToastDescription className="text-muted-foreground" />
          </div>
          {/* A toast's one action, like the agent bridge's Undo: only when it has one. */}
          {/* Button's outline xs look, written out: importing button.tsx here would put UI SDK's Button on every page. */}
          <ToastAction className="ml-auto inline-flex h-6 shrink-0 items-center rounded-[min(var(--radius-md),10px)] border border-border bg-background px-2 text-xs font-medium whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50" />
        </Toast>
      )}
    </ToastRegion>
  );
};

export { Toaster };
