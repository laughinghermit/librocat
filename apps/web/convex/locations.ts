/**
 * A place in the dashboard's explorer, as Convex checks and stores it
 * (src/lib/location-url.ts Location): what `show` leaves for the person's
 * open dashboard (convex/show.ts), and what Ask Libro's replies point at.
 */

import { v } from "convex/values";

export const needSlugV = v.union(
  v.literal("approve"),
  v.literal("merges"),
  v.literal("confirm"),
  v.literal("retire"),
  v.literal("agent"),
);

export const locationV = v.union(
  v.object({
    root: v.literal("concepts"),
    folder: v.optional(v.string()),
    file: v.optional(v.string()),
    map: v.optional(v.boolean()),
  }),
  v.object({
    root: v.literal("needs"),
    group: v.optional(needSlugV),
    item: v.optional(v.string()),
    row: v.optional(v.boolean()),
    change: v.optional(v.string()),
  }),
  v.object({
    root: v.literal("files"),
    kind: v.optional(v.string()),
    file: v.optional(v.string()),
  }),
  v.object({
    root: v.literal("history"),
    day: v.optional(v.string()),
    tz: v.optional(v.number()),
    change: v.optional(v.string()),
  }),
  v.object({ root: v.literal("search"), q: v.string(), ask: v.optional(v.boolean()) }),
);
