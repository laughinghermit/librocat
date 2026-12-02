/** A Team library: an invite link joined and left, a role changed, a member removed, an emailed invite revoked. Who may do what is tests/dashboard-teams.e2e.test.ts. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { person, runDev, sessionCookies, signIn } from "./support.ts";

test("a second person joins a Team library through its invite link", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "team-owner", "team");
  await app.open("/dashboard/settings/team");
  // The header row names the section; the page has no title or tabs of its own.
  await expect(screen.getByRole("heading", "Team", { level: 1 })).toBeVisible();
  await expect(screen.getByRole("link", "Team")).toHaveAttribute("aria-current", "page");
  await screen.getByRole("button", "Copy invite link").tap();
  await expect(screen.getByText(/\/invite\//).first()).toBeVisible({ timeout: 15_000 });
  // biome-ignore lint/performance/useDomNodeTextContent: what the screen shows, not the page's scripts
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
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible({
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

test("an admin makes a teammate a Reader in two clicks, then removes them", async ({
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
  // No toast: the row's own menu says the new role.
  await expect(screen.getByRole("button", /'s role$/)).toContainText("Reader", {
    timeout: 15_000,
  });
  await expect(screen.getByRole("menuitemradio", /^Reader/)).toBeHidden();
  // And removed, after a question: the row goes.
  await screen.getByRole("button", "Remove").tap();
  await screen.getByRole("alertdialog").getByRole("button", "Remove").tap();
  await expect(screen.getByRole("main").getByText(mate.email)).toBeHidden({ timeout: 15_000 });
});

test("an admin sees an emailed invite waiting and revokes it", async ({ app, screen, browser }) => {
  const owner = await signIn(browser, "invite-revoke", "team");
  const email = `browser-maya-${Date.now()}@example.com`;
  runDev("dev:addEmailInvite", { workspaceId: owner.workspaceId, userId: owner.userId, email });
  await app.open("/dashboard/settings/team");
  await expect(screen.getByRole("heading", "Invites waiting")).toBeVisible({ timeout: 15_000 });
  await expect(screen.getByText(email)).toBeVisible();
  // Its row: the role it gives, who sent it, and how long it still works.
  await expect(screen.getByText("Editor", { exact: true }).first()).toBeVisible();
  await expect(screen.getByText("6 days left")).toBeVisible();
  await screen.getByRole("button", /^Revoke$/).tap();
  await screen.getByRole("button", "Revoke the invite").tap();
  await expect(screen.getByText("Invite revoked").first()).toBeVisible({ timeout: 15_000 });
  await expect(screen.getByRole("heading", "Invites waiting")).toBeHidden();
});
