/**
 * Change requests on screen: with Approve changes on, an agent's writes wait
 * in Needs you, and an admin approves one, sends one back, and rejects one.
 * Who may decide what is the API suites' (tests/approvals.e2e.test.ts).
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { seedConcepts, signIn } from "./support.ts";

const note = (id: string, title: string) => ({ type: "Note", id, title, body: `${title}.` });

test("an agent's writes wait in Needs you; an admin approves one, sends one back, rejects one", async ({
  app,
  screen,
  browser,
}) => {
  const owner = await signIn(browser, "approve-owner", "team");
  await app.open("/dashboard/settings");
  await screen.getByRole("switch", "Approve changes").tap();
  await expect(screen.getByRole("switch", "Approve changes")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  // The owner's own agent writes three concepts: each held for an admin.
  await seedConcepts(owner, [
    note("ops/deploy-freeze", "Deploy freeze"),
    note("ops/on-call", "On-call rota"),
    note("ops/pager", "Pager rules"),
  ]);
  // The dashboard's address opens on Needs you while something waits.
  await app.open("/dashboard");
  await expect(screen.getByRole("link", "Needs you, 3 items")).toBeVisible({ timeout: 20_000 });

  // Approve: the request's page shows the concept as it will read.
  await screen.getByRole("link", "Deploy freeze").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\/approve\//, { timeout: 20_000 });
  await expect(screen.getByText("Deploy freeze.")).toBeVisible({ timeout: 20_000 });
  await screen.getByRole("button", "Approve").tap();
  await expect(screen.getByRole("link", "Needs you, 2 items")).toBeVisible({ timeout: 20_000 });

  // Send back: a note says what should change.
  await app.open("/dashboard/needs");
  await screen.getByRole("link", "On-call rota").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\/approve\//, { timeout: 20_000 });
  await screen.getByRole("button", "Send back").tap();
  await screen.getByLabel(/^What should change\?/).fill("Name the second on-call.");
  await screen.getByRole("button", "Send back").last().tap();
  await expect(screen.getByRole("link", "Needs you, 1 item")).toBeVisible({ timeout: 20_000 });

  // Reject.
  await app.open("/dashboard/needs");
  await screen.getByRole("link", "Pager rules").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\/approve\//, { timeout: 20_000 });
  await screen.getByRole("button", "Reject").tap();
  await screen.getByLabel(/^Why\?/).fill("We page through the rota instead.");
  await screen.getByRole("button", "Reject").last().tap();
  await expect(screen.getByRole("link", "Needs you, 0 items")).toBeVisible({ timeout: 20_000 });

  // Only the approved one is in the library.
  await app.open("/dashboard/folders/ops");
  await expect(screen.getByRole("link", "Deploy freeze").first()).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", "On-call rota")).toBeHidden();
  await expect(screen.getByRole("link", "Pager rules")).toBeHidden();
});
