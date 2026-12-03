/**
 * The one alphabetical order of names, everywhere a list of names is shown
 * (the explorer's tree and pane, a concept's facts, Settings): A to Z, case
 * ignored, accents folded ("é" is "e"), numbers by value ("api2" before
 * "api10"). Pure; the server (convex/) and the site (src/) both use it.
 *
 * Convex indexes sort by code point, so a list paged from an index sorts
 * by `titleKey`, stored on the row: code-point order of keys is this order
 * (tests/order.test.ts checks it).
 */

/** How many digits a number is padded to in a key: longer numbers keep their own length. */
const DIGITS = 12;

/**
 * A name's sort key: compatibility-decomposed (NFKD), accents and other
 * marks dropped, lower case, each run of digits written without leading
 * zeros and padded to 12 places, so code-point order of keys is A-to-Z
 * order with numbers by value. Pure.
 */
export function titleKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\d+/g, (run) => {
      const n = run.replace(/^0+(?=\d)/, "");
      return n.length >= DIGITS ? n : n.padStart(DIGITS, "0");
    });
}

const cp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Two names in the one order: by their keys, then (names that only differ
 * in case, accents or leading zeros) by the names themselves, so the
 * order is total and stable. Pure.
 */
export function byName(a: string, b: string): number {
  return cp(titleKey(a), titleKey(b)) || cp(a, b);
}

/** `items` in the one order of `name` (a copy). Pure. */
export function sortByName<T>(items: readonly T[], name: (item: T) => string): T[] {
  return items
    .map((item) => ({ item, key: titleKey(name(item)), raw: name(item) }))
    .sort((a, b) => cp(a.key, b.key) || cp(a.raw, b.raw))
    .map((x) => x.item);
}
