/** The one alphabetical order (src/order.ts): case, accents, numbers, and the stored key. */

import { expect, test } from "vitest";
import { byName, sortByName, titleKey } from "../src/order.ts";

const sorted = (names: string[]) => [...names].sort(byName);
/** As a Convex index pages them: by the stored key's code points. */
const byKey = (names: string[]) =>
  [...names].sort((a, b) => {
    const [x, y] = [titleKey(a), titleKey(b)];
    return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0;
  });

test("case doesn't matter", () => {
  expect(sorted(["beta", "Alpha", "alpha2", "Gamma", "delta"])).toEqual([
    "Alpha",
    "alpha2",
    "beta",
    "delta",
    "Gamma",
  ]);
});

test("accents fold to their letter", () => {
  expect(sorted(["Zebra", "éclair", "Eagle", "ecole", "Ötzi", "Oslo"])).toEqual([
    "Eagle",
    "éclair",
    "ecole",
    "Oslo",
    "Ötzi",
    "Zebra",
  ]);
  expect(titleKey("Café")).toBe(titleKey("cafe"));
});

test("numbers by value", () => {
  expect(sorted(["api10", "api2", "api1", "api", "Api 3"])).toEqual([
    "api",
    "Api 3",
    "api1",
    "api2",
    "api10",
  ]);
  expect(sorted(["v1.10", "v1.9", "v1.2"])).toEqual(["v1.2", "v1.9", "v1.10"]);
  expect(titleKey("n007")).toBe(titleKey("n7"));
});

test("the stored key's code-point order is the same order", () => {
  const names = [
    "runbooks",
    "Rolling back",
    "rolling-back 2",
    "Rolling back 10",
    "Ärger",
    "api10",
    "API2",
    "deploys",
    "Deploys",
    "ﬁles",
    "files",
    "n01",
    "n1",
    "Zürich",
    "zeta",
    "2026 plan",
    "10 tips",
    "",
  ];
  expect(byKey(names)).toEqual(sorted(names));
  expect(sortByName(names, (n) => n)).toEqual(sorted(names));
});

test("the order is total: names that differ only in case keep one place", () => {
  expect(byName("Deploys", "deploys")).not.toBe(0);
  expect(sorted(["deploys", "Deploys"])).toEqual(sorted(["Deploys", "deploys"]));
});
