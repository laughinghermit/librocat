/** Approve changes: with the switch on, an agent's write waits in Needs you for an admin. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { seedConcepts, signIn } from "./support.ts";

test("Approve changes: an agent's new concept waits in Needs you until an admin approves it", async ({
  app,
  screen,
  browser,
}) => {
  const owner = await signIn(browser, "approve-owner", "team");
  await app.open("/dashboard/settings");
  await expect(screen.getByText("Approve changes")).toBeVisible({ timeout: 20_000 });
  await screen.getByRole("switch", "Approve changes").tap();
  await expect(screen.getByRole("switch", "Approve changes")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  // The owner's own agent writes: held for an admin, as everyone's is.
  await seedConcepts(owner, [
    {
      type: "Note",
      id: "ops/deploy-freeze",
      title: "Deploy freeze",
      body: "No deploys on Fridays.",
    },
  ]);
  // It waits for an admin: the Library opens on Needs you, its count in green.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/review/, { timeout: 20_000 });
  await expect(screen.getByRole("link", /^Needs you 1/)).toHaveAttribute("aria-current", "page");
  await expect(screen.getByText("New concept: ops/deploy-freeze")).toBeVisible({ timeout: 20_000 });
  // Its title opens the request's own page, with its diff, and a way back to Needs you.
  await screen.getByRole("link", "New concept: ops/deploy-freeze").tap();
  await expect(browser).toHaveURL(/\/dashboard\/libro\//, { timeout: 20_000 });
  await expect(screen.getByText("+ No deploys on Fridays.")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", "Needs you")).toHaveAttribute("href", "/dashboard/review");
  await screen.getByRole("button", "Approve").tap();
  await expect(screen.getByText("Approved", { exact: true })).toBeVisible({ timeout: 20_000 });
  // Nothing waits now: the Library opens on Concepts, the concept on it.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/concepts/, { timeout: 20_000 });
  await expect(screen.getByRole("button", /^Deploy freeze/)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", /^Needs you 0/)).toBeVisible();
  // The old list's address lands on Needs you, now clear.
  await app.open("/dashboard/libro");
  await expect(browser).toHaveURL(/\/dashboard\/review/);
  await expect(screen.getByText("Nothing needs you.")).toBeVisible({ timeout: 20_000 });
});
