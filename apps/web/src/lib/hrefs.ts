/** The dashboard's addresses for a concept and a source: one place, for server and browser alike. */

// Encode each path segment so ids containing %, #, ? round-trip through the
// [...id] catch-all route (which decodes each segment).
const encodeId = (id: string) => id.split("/").map(encodeURIComponent).join("/");

export const conceptHref = (id: string) => `/dashboard/concepts/${encodeId(id)}`;

export const sourceHref = (id: string, part?: number) =>
  `/dashboard/sources/${encodeURIComponent(id)}${part && part > 1 ? `?part=${part}` : ""}`;

/**
 * The Library's four tabs (library-tabs.tsx). `/dashboard` opens on Needs
 * you while something waits for the person, else on Concepts; each tab's
 * own address always opens that tab.
 */
export const LIBRARY = "/dashboard";
/** Needs you: change requests and Libro's review shelf. Decisions made there come back to it. */
export const REVIEW = "/dashboard/review";
/** Concepts: the timeline, its search and filters. */
export const CONCEPTS = "/dashboard/concepts";
/** Files: the library's documents and pictures. */
export const FILES = "/dashboard?tab=files";
/** History: the library's changes, newest first, who changed what. */
export const HISTORY = "/dashboard?tab=history";
