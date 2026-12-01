/** A Team library: its invite link brings a second person in, and Team lists both. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { person, runDev, seedConcepts, sessionCookies, signIn } from "./support.ts";

test("a second person joins a Team library through its invite link", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "team-owner", "team");
  await app.open("/dashboard/settings/team");
  await expect(screen.getByRole("heading", "Settings")).toBeVisible();
  await expect(screen.getByRole("link", "Team")).toHaveAttribute("aria-current", "page");
  await screen.getByRole("button", "Copy invite link").tap();
  await expect(screen.getByText(/\/invite\//).first()).toBeVisible({ timeout: 15_000 });
  const text = await browser.evaluate(() => document.body.innerText);
  const url = /https?:\/\/\S+\/invite\/[\w-]+/.exec(text)?.[0];
  expect(url, "an invite link on the Team page").toBeTruthy();

  // Opened signed out, the link asks for an account to join the library, not for Free.
  await app.clearState();
  await app.open(url as string);
  await expect(screen.getByRole("heading", /^Join /)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByText(/invited you as an Editor/)).toBeVisible();

  const guest = person("team-guest", "free");
  await browser.setCookies(await sessionCookies(guest));
  await app.open(url as string);
  await expect(screen.getByText(/invited you as an Editor/)).toBeVisible({ timeout: 20_000 });
  await screen.getByRole("button", "Join").tap();
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await app.open("/dashboard/settings/team");
  await expect(screen.getByRole("main").getByText(guest.email)).toBeVisible();
  // A member can't delete the team's library, but can leave it.
  await app.open("/dashboard/settings");
  await expect(screen.getByText("Leave this library")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByText("Delete this library")).toBeHidden();
  await screen.getByRole("button", "Leave library").tap();
  await screen.getByRole("button", "Leave the library").tap();
  await expect(screen.getByText("You left the library").first()).toBeVisible({
    timeout: 20_000,
  });
});

test("an invite link for Readers: who joins reads the library, with nothing to add or decide", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "readers-owner", "team");
  await app.open("/dashboard/settings/team");
  await screen.getByRole("button", /^Readers/).tap();
  await screen.getByRole("button", "Copy invite link").tap();
  await expect(screen.getByText(/\/invite\//).first()).toBeVisible({ timeout: 15_000 });
  const text = await browser.evaluate(() => document.body.innerText);
  const url = /https?:\/\/\S+\/invite\/[\w-]+/.exec(text)?.[0];
  expect(url, "an invite link on the Team page").toBeTruthy();

  const guest = person("readers-guest", "free");
  await app.clearState();
  await browser.setCookies(await sessionCookies(guest));
  await app.open(url as string);
  await expect(screen.getByText(/invited you as a Reader/)).toBeVisible({ timeout: 20_000 });
  await screen.getByRole("button", "Join").tap();
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await app.open("/dashboard/concepts");
  await expect(screen.getByText(/You can read this library/)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("button", "Add")).toBeHidden();
  // An empty Library with no agent yet: its one step is to connect one.
  await expect(screen.getByText(/^Connect your first agent\./)).toBeVisible();
  await expect(screen.getByRole("navigation", "Library")).toBeHidden();
  // The old Team address lands on Settings' Team tab.
  await app.open("/dashboard/team");
  await expect(browser).toHaveURL(/\/dashboard\/settings\/team/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Team")).toHaveAttribute("aria-current", "page");
});

test("an admin makes a teammate a Reader in two clicks, and the menu closes", async ({
  app,
  screen,
  browser,
}) => {
  const owner = await signIn(browser, "roles-owner", "team");
  const mate = person("roles-mate", "free");
  runDev("dev:addMember", { workspaceId: owner.workspaceId, userId: mate.userId });
  await app.open("/dashboard/settings/team");
  await screen.getByRole("button", /'s role$/).tap();
  await screen.getByRole("menuitemradio", /^Reader/).tap();
  await expect(screen.getByText(/is now Reader/).first()).toBeVisible({ timeout: 15_000 });
  await expect(screen.getByRole("menuitemradio", /^Reader/)).toBeHidden();
});

test("a full Team says so on its invite card, with one click to add a seat", async ({
  app,
  screen,
  browser,
}) => {
  const owner = await signIn(browser, "team-full", "team");
  // A Team has at least 3 seats: the owner and two teammates take them all.
  for (const label of ["team-full-mate", "team-full-mate-2"]) {
    const mate = person(label, "free");
    runDev("dev:addMember", { workspaceId: owner.workspaceId, userId: mate.userId });
  }
  await app.open("/dashboard/settings/team");
  await expect(screen.getByText(/All 3 seats are taken/)).toBeVisible({ timeout: 15_000 });
  // No Stripe subscription here to read the seat's price from: Billing adds it.
  await expect(screen.getByRole("link", "Add a seat in Billing")).toBeVisible();
  // The owner's row says Owner: why it has no role menu and no Remove.
  await expect(screen.getByText("Owner", { exact: true })).toBeVisible();
});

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
  // Its Review opens the request's own page, with its diff, and a way back to Needs you.
  await screen.getByRole("link", "Review").tap();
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
