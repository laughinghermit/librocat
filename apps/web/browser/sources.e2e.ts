/** The Library's files: saving a link, attaching a file and a PDF, each opening alone, refusing a recording, and Files in the explorer: its kinds as folders. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fitted, seedSources, signIn, site } from "./support.ts";

test("a paid library saves a link, and lands on its page", async ({ app, screen, browser }) => {
  await signIn(browser, "sources-link", "individual");
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible();
  await screen.getByRole("button", "Add").tap();
  await screen.getByRole("menuitem", "Save a link").tap();
  // A page of this site, not the internet's: the test deployment fetches
  // local addresses (LIBROCAT_FETCH_PRIVATE), and nothing outside can fail it.
  await screen.getByLabel("A page's URL").fill(`${site}/about`);
  await screen.getByRole("button", "Save link").tap();
  await expect(browser).toHaveURL(/\/dashboard\/files\/[^/]+\/./, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "About | librocat").first()).toBeVisible();
});

test("a library attaches a PDF and sees its pages; a recording is refused, with what to keep instead", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "sources-pdf", "individual");
  await app.open("/dashboard/concepts");
  // The picker's input is hidden behind Add › Attach files.
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/one-page.pdf"]);
  await expect(browser).toHaveURL(/\/dashboard\/files\/[^/]+\/./, { timeout: 30_000 });
  await expect(screen.getByRole("tab", "Preview")).toHaveAttribute("aria-selected", "true", {
    timeout: 30_000,
  });
  await expect(screen.getByText("1 page")).toBeVisible({ timeout: 30_000 });

  await app.open("/dashboard/concepts");
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/memo.mp3"]);
  await expect(screen.getByText(/for a recording, its transcript/)).toBeVisible({
    timeout: 20_000,
  });
});

test("Files is a folder of kinds: a kind lists its files, and one opens alone under its way back", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "files-kinds", "individual");
  // A text an agent added, then a Markdown file and a PDF, attached.
  await seedSources(who, ["Seeded by an agent"]);
  for (const file of ["browser/fixtures/notes.md", "browser/fixtures/one-page.pdf"]) {
    await app.open("/dashboard/files");
    await expect(browser.locator('input[type="file"]')).toHaveCount(1);
    await browser.locator('input[type="file"]').setInputFiles([file]);
    await expect(browser).toHaveURL(/\/dashboard\/files\/[^/]+\/./, { timeout: 30_000 });
  }
  // A Markdown file has one view: its text, formatted, once it's read.
  await app.open("/dashboard/files");
  await expect(screen.getByRole("link", "Files, 3 files")).toBeVisible({ timeout: 20_000 });
  // Files lists its kinds, as folders with how many each holds; the files are inside them.
  await expect(screen.getByRole("link", "PDFs, folder, 1 file").first()).toBeVisible();
  await expect(screen.getByRole("link", "Seeded by an agent")).toBeHidden();
  await expect(screen.getByRole("button", "Filter")).toBeHidden();
  await screen.getByRole("link", "PDFs, folder, 1 file").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/files\/pdf$/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Seeded by an agent")).toBeHidden();
  await screen
    .getByRole("link", /one-page/)
    .first()
    .tap();
  await expect(browser).toHaveURL(/\/dashboard\/files\/pdf\/./, { timeout: 20_000 });
  await expect(screen.getByRole("tab", "Preview")).toBeVisible({ timeout: 30_000 });
  // No concept cites it yet, and an agent is connected (it seeded the
  // library): its facts, beside the text on a wide screen, say it waits for the
  // agent, with no prompt to carry.
  await browser.setViewport({ width: 1440, height: 900 });
  await expect(
    screen
      .getByRole("complementary", "Details")
      .getByText(/^No concept yet\. It's waiting for your agent/),
  ).toBeVisible();
  await expect(screen.getByRole("button", "Copy prompt")).toBeHidden();
  // The breadcrumb leads back to its kind.
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "PDFs").tap();
  await expect(browser).toHaveURL(/\/dashboard\/files\/pdf/, { timeout: 20_000 });
  // Addresses from before the explorer still land.
  await app.open("/dashboard?tab=files");
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
  await app.open("/dashboard/sources");
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
});

test("Files pages to fit the window, newest first", async ({ app, screen, browser }) => {
  const who = await signIn(browser, "files-pages", "individual");
  // Twenty-one files, added in turn: more than a window holds.
  await seedSources(
    who,
    Array.from({ length: 21 }, (_, i) => `File ${String(i + 1).padStart(2, "0")}`),
  );
  // They are one kind: its folder holds them all.
  await app.open("/dashboard/files");
  await screen
    .getByRole("link", /, folder, 21 files$/)
    .first()
    .tap();
  await expect(browser).toHaveURL(/\/dashboard\/files\/./, { timeout: 20_000 });
  await expect(screen.getByRole("link", "File 21").first()).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", "File 01")).toBeHidden();
  const { rows, over } = await browser.evaluate(fitted);
  expect(over).toBe(0);
  await screen.getByRole("link", String(Math.ceil(21 / rows))).tap();
  await expect(screen.getByRole("link", "File 01")).toBeVisible();
});
