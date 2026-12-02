"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { edgeWidth, MAP_BOX, type MapEdge, type Placed } from "@/lib/explorer"

import { NavLink } from "@/components/ui/nav-link"

/** A folder on the map: where it is, where it opens, and how it is read aloud. */
type MapFolder = Placed & { name: string; href: string; label: string; about?: string }

/**
 * The library's map (docs/design.md, "The map"): its top folders as
 * circles, sized by what they hold, and a line between two for the links
 * between their concepts, wider for more. Laid out by lib/explorer.ts
 * mapLayout, the same every time. Each circle is a link to its folder, so
 * the keyboard and a browser agent reach it as any link; pointing at one,
 * or focusing it, brings out its lines. One drawing that scales with the
 * pane.
 */
/**
 * Where a folder's name goes: on the side of its circle away from the
 * middle, where the lines to the others don't run (the middle one's, under
 * it). Its paper-coloured outline keeps a line that does pass from
 * touching the letters.
 */
function labelAt(f: MapFolder) {
  const dx = f.x - MAP_BOX.width / 2
  const dy = f.y - MAP_BOX.height / 2
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
    return { x: f.x, y: f.y + f.r + 20, textAnchor: "middle" as const }
  }
  // Mostly above or below the middle: over or under the circle; else beside it.
  if (Math.abs(dy) * MAP_BOX.width >= Math.abs(dx) * MAP_BOX.height) {
    return { x: f.x, y: dy < 0 ? f.y - f.r - 10 : f.y + f.r + 20, textAnchor: "middle" as const }
  }
  return {
    x: dx < 0 ? f.x - f.r - 10 : f.x + f.r + 10,
    y: f.y,
    textAnchor: dx < 0 ? ("end" as const) : ("start" as const),
    dominantBaseline: "central" as const,
  }
}

function FolderMap({
  folders,
  edges,
  className,
}: {
  folders: MapFolder[]
  edges: MapEdge[]
  className?: string
}) {
  const [active, setActive] = React.useState<string | null>(null)
  const at = new Map(folders.map((f) => [f.path, f]))
  const most = Math.max(1, ...edges.map((e) => e.count))
  return (
    <svg
      role="group"
      aria-label="Map of the library's folders"
      data-slot="folder-map"
      viewBox={`0 0 ${MAP_BOX.width} ${MAP_BOX.height}`}
      className={cn("h-auto max-h-full w-full select-none", className)}
    >
      <g aria-hidden="true" fill="none" strokeLinecap="round">
        {edges.map((e) => {
          const a = at.get(e.from)
          const b = at.get(e.to)
          if (!a || !b) return null
          const on = active === e.from || active === e.to
          return (
            <line
              key={`${e.from}:${e.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              strokeWidth={edgeWidth(e.count, most)}
              className={cn(
                "transition-colors motion-reduce:transition-none",
                on ? "stroke-primary" : active ? "stroke-border/50" : "stroke-border"
              )}
            />
          )
        })}
      </g>
      {folders.map((f) => (
        <NavLink
          key={f.path}
          href={f.href}
          prefetch={false}
          aria-label={f.label}
          className="group/node outline-none"
          onMouseEnter={() => setActive(f.path)}
          onMouseLeave={() => setActive(null)}
          onFocus={() => setActive(f.path)}
          onBlur={() => setActive(null)}
        >
          <title>{f.about ? `${f.name}: ${f.about}` : f.label}</title>
          <circle
            cx={f.x}
            cy={f.y}
            r={f.r}
            strokeWidth={1.5}
            className="fill-background stroke-foreground/25 transition-colors group-hover/node:fill-accent group-hover/node:stroke-primary group-focus-visible/node:fill-accent group-focus-visible/node:stroke-primary motion-reduce:transition-none"
          />
          <text
            x={f.x}
            y={f.y}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-muted-foreground text-xs tabular-nums"
          >
            {f.total.toLocaleString("en-US")}
          </text>
          <text
            {...labelAt(f)}
            paintOrder="stroke"
            strokeWidth={8}
            strokeLinejoin="round"
            className="fill-foreground stroke-background text-sm font-medium"
          >
            {f.name}
          </text>
        </NavLink>
      ))}
    </svg>
  )
}

export { FolderMap }
export type { MapFolder }
