/** A concept's address: one place, for server and browser alike (the rest: lib/explorer.ts). */

// Encode each path segment so ids containing %, #, ? round-trip through the
// catch-all route (which decodes each segment).
const encodeId = (id: string) => id.split("/").map(encodeURIComponent).join("/");

export const conceptHref = (id: string) => `/dashboard/concepts/${encodeId(id)}`;

/** The dashboard's first screen: the Library. */
export const LIBRARY = "/dashboard";
