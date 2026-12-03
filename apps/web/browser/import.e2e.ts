/** Import, beside Export: a library takes in an export's zip. */

import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { person, seedConcepts, sessionCookies, signIn, site } from "./support.ts";

test("a library imports an export's zip: its concepts, tags, source text, and files", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "import", "individual");
  // Where people look: Add offers "Import a library…", the library's own menu "Export this library".
  await app.open("/dashboard/concepts");
  await screen.getByRole("button", "Add").tap();
  await expect(screen.getByRole("menuitem", "Import a library…")).toBeVisible();
  await browser.keyboard.press("Escape");
  await browser.locator('button[aria-label^="Library: "]').tap();
  await expect(screen.getByRole("menuitem", "Export this library")).toBeVisible();
  await browser.keyboard.press("Escape");
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("button", "Import")).toBeVisible();
  // The picker's input is hidden behind its "Import" button.
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/import.zip"]);
  await expect(screen.getByText(/Imported 2 concepts, 2 sources, 1 tag term\./)).toBeVisible({
    timeout: 60_000,
  });
  await app.open("/dashboard/folders/notes");
  await expect(screen.getByRole("link", /^Imported note/)).toBeVisible();
  await app.open("/dashboard/folders/runbooks");
  await expect(screen.getByRole("link", /^Restore a library/)).toBeVisible();
  // The attached file came back as a file, under its old id.
  await app.open("/dashboard/sources/src-checklist");
  await expect(screen.getByText("Restore checklist").first()).toBeVisible();
});

test("history travels: an export's versions come back in another library's History, marked imported", async ({
  app,
  screen,
  browser,
}) => {
  // One library writes a concept three times, and exports.
  const from = person("history-out", "individual");
  const note = (body: string) => ({
    type: "Note",
    id: "ops/freeze",
    title: "Deploy freeze",
    description: "When deploys stop.",
    tags: ["ops"],
    body,
  });
  await seedConcepts(from, [note("No deploys on Fridays.")]);
  await seedConcepts(from, [note("No deploys on Fridays after noon.")]);
  await seedConcepts(from, [note("No deploys on Fridays after noon.\nAsk the on-call first.")]);
  const cookie = (await sessionCookies(from)).map((c) => `${c.name}=${c.value}`).join("; ");
  const res = await fetch(`${site}/dashboard/export`, { headers: { cookie } });
  expect(res.status).toBe(200);
  const zip = join(mkdtempSync(join(tmpdir(), "librocat-history-")), "export.zip");
  writeFileSync(zip, Buffer.from(await res.arrayBuffer()));

  // Another library imports it: the concept, with its three versions.
  await signIn(browser, "history-in", "individual");
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("button", "Import")).toBeVisible();
  await browser.locator('input[type="file"]').setInputFiles([zip]);
  await expect(screen.getByText(/^Imported 1 concept/)).toBeVisible({ timeout: 60_000 });
  await app.open("/dashboard/concepts/ops/freeze");
  // Its versions, in the facts side bar (folded under how many), each say they were imported.
  const versions = screen.getByRole("button", /^3 versions/);
  await expect(versions).toBeVisible({ timeout: 20_000 });
  await versions.tap();
  await expect(screen.getByText(/, imported$/).first()).toBeVisible();
  await browser.locator('[data-slot="facts-side"] li[title*="created this concept."] a').tap();
  await expect(browser).toHaveURL(/\/dashboard\/history\/.+\/ops\/freeze/, { timeout: 20_000 });
  await expect(screen.getByText("The first version: it created this concept.")).toBeVisible({
    timeout: 20_000,
  });
});
