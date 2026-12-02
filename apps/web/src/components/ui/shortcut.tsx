"use client"

import { useShortcut, useShortcutHint } from "@ui-sdk/react/shortcuts"

/** UI SDK's keyboard shortcuts: `useShortcut("mod+k", run)` while a component is mounted, and the keys to show for it. */
export { useShortcut, useShortcutHint }

/** A shortcut's keys as the platform writes them ("⌘K", "Ctrl K"), quiet, for the end of a field. */
export function Kbd({ keys }: { keys: string }) {
  const hint = useShortcutHint(keys)
  return (
    <kbd
      aria-hidden="true"
      className="pointer-events-none rounded border bg-muted px-1.5 font-sans text-xs text-muted-foreground max-md:hidden"
    >
      {hint.text}
    </kbd>
  )
}
