/**
 * ./librocat           run librocat on this machine (SELF_HOSTING.md)
 * ./librocat pull      download your library from librocat.com, for Import here
 */

import { pull } from "./pull.ts";
import { startLocal } from "./start.ts";

const command = process.argv[2];
if (command === "pull") {
  pull().catch((err: unknown) => {
    console.error(`\n${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
} else if (command === undefined) {
  await startLocal();
} else {
  console.error(
    "Usage: ./librocat        run librocat here\n       ./librocat pull   download your library from librocat.com",
  );
  process.exit(1);
}
