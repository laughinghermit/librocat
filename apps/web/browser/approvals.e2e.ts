/** Approve changes: with the switch on, an agent's write waits in Needs you (Change requests) for an admin. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { openRoot, seedConcepts, signIn } from "./support.ts";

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
  // Who approves is said under it: Admins, and Editors once the second switch is on.
  await expect(screen.getByRole("switch", "Editors can approve too")).toHaveAttribute(
    "aria-checked",
    "false",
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
  // It waits for an admin: the dashboard's own address shows Needs you, its count in the tree.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(
    screen.getByRole("navigation", "Breadcrumb").getByText("Needs you", { exact: true }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", "Needs you, 1 item")).toBeVisible();
  // Needs you is one list; the request is in it, named by its concept's title, its What
  // saying the ask, and nothing said twice (no letter, no prefix).
  const row = screen.getByRole("link", "Deploy freeze").first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByText("New concept", { exact: true }).first()).toBeVisible();
  await expect(screen.getByText(/^New concept: /)).toBeHidden();
  await expect(
    browser.locator('[data-slot="grid-row"] [role="img"][aria-label="new"]'),
  ).toHaveCount(0);
  // The owner decides it: who approves isn't said to them.
  await expect(screen.getByText("An Admin approves this")).toBeHidden();
  // The tree shows its kind under Needs you.
  await openRoot(browser, "needs");
  await expect(
    browser.locator('[role="tree"] a[href="/dashboard/needs?kind=approve"]'),
  ).toHaveCount(1);
  // Its row opens the request's one page, under the way back: a new concept reads as it will, in its own section.
  await row.tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\/approve\//, { timeout: 20_000 });
  await expect(screen.getByText("No deploys on Fridays.")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("region", "Deploy freeze, New concept")).toBeVisible();
  await expect(screen.getByRole("link", "Changes")).toBeHidden();
  await expect(
    screen.getByRole("navigation", "Breadcrumb").getByRole("link", "Needs you"),
  ).toHaveAttribute("href", "/dashboard/needs");
  // The note's field isn't on screen until Send back or Reject is chosen; Approve needs none.
  await expect(screen.getByRole("textbox")).toBeHidden();
  await screen.getByRole("button", "Send back").tap();
  await expect(screen.getByLabel(/^What should change\?/)).toBeVisible();
  await screen.getByRole("button", "Cancel").tap();
  await screen.getByRole("button", "Approve").tap();
  await expect(screen.getByText("Approved", { exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
  // Nothing waits now: the same address shows Concepts, the concept in its folder.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await expect(screen.getByRole("link", "Needs you, 0 items")).toBeVisible();
  await app.open("/dashboard/folders/ops");
  await expect(screen.getByRole("link", "Deploy freeze")).toBeVisible({ timeout: 20_000 });
  // The old addresses land on Needs you, now clear.
  await app.open("/dashboard/libro");
  await expect(browser).toHaveURL(/\/dashboard\/needs$/);
  await expect(screen.getByText(/^Nothing needs you\./)).toBeVisible({ timeout: 20_000 });
  await app.open("/dashboard/review");
  await expect(browser).toHaveURL(/\/dashboard\/needs$/);
});
