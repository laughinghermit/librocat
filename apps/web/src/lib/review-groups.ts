/**
 * The groups Needs you shows a person (each row's badge, and the filter's
 * chips): agents' changes waiting for an Admin's approval, what the library
 * is missing, what may be out of date, and what's said twice. Plain data,
 * for the server rows and the client filter alike.
 */
export const GROUPS = ["Changes", "Missing", "Outdated", "Duplicates"] as const;
export type Group = (typeof GROUPS)[number];

/** A kind named in the address (`?kind=missing`), in any case; else none. Pure. */
export function kindOf(value: string | null | undefined): Group | undefined {
  const named = value?.trim().toLowerCase();
  return GROUPS.find((g) => g.toLowerCase() === named);
}
