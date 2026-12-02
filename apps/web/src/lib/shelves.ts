/**
 * The Library's shelves, as the dashboard names and addresses them. A shelf
 * is a concept id's part before its first `/` (core's `shelfOf`); ids with
 * no `/` share one unshelved bucket, which people see as "General".
 */

/** The shelf a concept id sits on, as core's `shelfOf` (library.ts): "deploys/blue-green" is on "deploys", "notes" on "". */
export const shelfOf = (id: string) => {
  const slash = id.indexOf("/");
  return slash === -1 ? "" : id.slice(0, slash);
};

/** The unshelved bucket's `shelf` in an address and to the server (convex/model.ts UNSHELVED). */
export const UNSHELVED = "/";

/** A shelf's value for `?shelf=`: its name, or the unshelved bucket's. */
export const shelfParam = (shelf: string) => shelf || UNSHELVED;

/** A shelf's own address: Concepts, scoped to it. */
export const shelfHref = (shelf: string) =>
  `/dashboard/concepts?shelf=${encodeURIComponent(shelfParam(shelf))}`;

/** A shelf as people read it: its name, "General" for the unshelved. */
export const shelfName = (shelf: string) => (shelf && shelf !== UNSHELVED ? shelf : "General");

/** "1 concept", "212 concepts". */
export const conceptCount = (n: number) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? "concept" : "concepts"}`;

/** Needs you, filtered to a shelf's items (`?shelf=`; "/" for General). */
export const needsHref = (shelf: string) =>
  `/dashboard/review?shelf=${encodeURIComponent(shelfParam(shelf))}`;
