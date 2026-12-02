"use client"

import * as React from "react"
import { useLinkStatus } from "next/link"
import {
  Progress as ProgressPrimitive,
  ProgressIndicator as ProgressIndicatorPrimitive,
  ProgressTrack as ProgressTrackPrimitive,
} from "@ui-sdk/react/progress"
import { shownAt } from "@/lib/pending"
import { cn } from "@/lib/utils"

/**
 * Whether the pane is on its way somewhere: how many links (NavLink's
 * Next link status) and other moves (`useReportPending`) are pending now.
 * One small store for the whole page; nothing is requested.
 */
let pendingCount = 0
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const snapshot = () => pendingCount > 0
const serverSnapshot = () => false

/** Count `pending` toward the pane's progress line while it's true. */
function useReportPending(pending: boolean) {
  React.useEffect(() => {
    if (!pending) return
    pendingCount += 1
    emit()
    return () => {
      pendingCount -= 1
      emit()
    }
  }, [pending])
}

/**
 * Inside a link (NavLink puts it in every one): reports the link's
 * pending to the progress line, and marks the link while it is (a hidden
 * `data-slot="link-pending"`), so the pressed row takes its selected look
 * at once (ui/tree.tsx, ui/grid.tsx).
 */
function LinkReport() {
  const { pending } = useLinkStatus()
  useReportPending(pending)
  return pending ? <span hidden aria-hidden data-slot="link-pending" /> : null
}

/** `pending`, through the one delay rule (lib/pending.ts): after 150ms, at least 300ms. */
function useShownAfter(pending: boolean) {
  const [shown, setShown] = React.useState(false)
  const clock = React.useRef<{ started: number; ended: number | null; appeared: number | null }>({
    started: 0,
    ended: null,
    appeared: null,
  })
  React.useEffect(() => {
    const now = performance.now()
    const c = clock.current
    if (pending) {
      // A new wait; a line still on screen from the last one carries on.
      if (c.started === 0 || c.ended !== null) {
        clock.current = { started: now, ended: null, appeared: c.ended !== null ? c.appeared : null }
      }
    } else if (c.started !== 0 && c.ended === null) {
      clock.current = { ...c, ended: now }
    }
    if (clock.current.started === 0) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const look = () => {
      const t = performance.now()
      const r = shownAt({ ...clock.current, now: t })
      if (r.shown && clock.current.appeared === null) clock.current.appeared = t
      if (!r.shown && clock.current.ended !== null) {
        clock.current = { started: 0, ended: null, appeared: null }
      }
      setShown(r.shown)
      if (r.next !== null) timer = setTimeout(look, Math.max(0, r.next - t))
    }
    look()
    return () => clearTimeout(timer)
  }, [pending])
  return shown
}

/**
 * The pane's one progress line: 2px, green, along the header row's foot,
 * the same place on every screen, while the pane is on its way to its next
 * screen (UI SDK's Progress, indeterminate). It shows only after 150ms and
 * stays 300ms (useShownAfter); under reduced motion it holds still.
 */
function NavProgress({ className }: { className?: string }) {
  const pending = React.useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const shown = useShownAfter(pending)
  return (
    <ProgressPrimitive
      value={null}
      aria-label="Loading the page"
      aria-hidden={!shown}
      aria-busy={shown || undefined}
      data-slot="nav-progress"
      data-shown={shown || undefined}
      className={cn(
        "pointer-events-none absolute inset-x-0 -bottom-px h-0.5 overflow-hidden opacity-0 transition-opacity duration-150 data-shown:opacity-100 motion-reduce:transition-none",
        className
      )}
    >
      <ProgressTrackPrimitive className="h-full w-full">
        <ProgressIndicatorPrimitive className="animate-progress-slide h-full w-1/3 rounded-full bg-primary motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-60" />
      </ProgressTrackPrimitive>
    </ProgressPrimitive>
  )
}

export { LinkReport, NavProgress, useReportPending, useShownAfter }
