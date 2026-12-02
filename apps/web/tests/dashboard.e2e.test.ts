/**
 * Hosted librocat: the dashboard's data functions against a running Convex
 * deployment, as a fixture user whose OAuth access token comes from
 * dev:issueTestAccessToken (the deployment needs LIBROCAT_E2E=1).
 *
 * The teams and libraries are in dashboard-teams.e2e.test.ts, a paid plan's
 * end in dashboard-grace.e2e.test.ts: three files, run side by side.
 *
 * Opt-in — it needs `pnpm exec convex dev` running (docs/cloud.md §Local development):
 *   LIBROCAT_E2E_CONVEX_URL=http://127.0.0.1:3210 pnpm test
 */

import { ConvexHttpClient } from "convex/browser";
import { expect } from "vitest";
import { api } from "../convex/_generated/api";
import {
  historyOf,
  person,
  run,
  runDev,
  runDevJson,
  signIn,
  sleep,
  url,
} from "./dashboard-support";

run(
  "sign-up, workspace creation, credits, and the pay-as-you-go rule",
  async () => {
    const client = new ConvexHttpClient(url as string);
    const { userId } = signIn(client, "dash");

    const wsId = await client.mutation(api.workspaces.ensure, {});
    expect(wsId).toBeTruthy();
    const me = await client.query(api.workspaces.me, {});
    expect(me?.workspace?.plan).toBe("free");
    // The free hosted plan: 1,000 concepts, cataloged by Jev.
    expect(me?.workspace?.usage.maxConcepts).toBe(1000);
    expect(me?.workspace?.indexCredits.included).toBe(200);
    // The free plan stores concepts.
    const free = await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "notes/free",
      title: "On the free plan",
    });
    expect(free.id).toBe("notes/free");
    await client.mutation(api.mcp.remove, { id: "notes/free" });
    // Free gets the review shelf too (here, without Jev: the mechanical review).
    for (const id of ["notes/free-double", "archive/free-double"]) {
      await client.mutation(api.mcp.ingest, { type: "Note", id, title: "Free double" });
    }
    expect(await client.mutation(api.libro.runNow, {})).toEqual({ proposals: 1 });
    // The weekly pass skips a free library nobody wrote to since its last review.
    expect(runDevJson("libro:reviewOne", { workspaceId: wsId })).toEqual({
      proposals: 0,
      skipped: true,
    });
    const freeShelf = await client.mutation(api.dashboard.overview, {}).then((o) => o.shelf);
    expect(freeShelf.map((p) => [p.kind, p.subject])).toEqual([["supersede", "notes/free-double"]]);
    await client.mutation(api.libro.decide, { id: freeShelf[0]?.id as never, decision: "dismiss" });
    for (const id of ["notes/free-double", "archive/free-double"]) {
      await client.mutation(api.mcp.remove, { id });
    }
    runDev("dev:clearLibroCooldown", { workspaceId: wsId });
    // Pay-as-you-go needs a paid plan.
    await expect(
      person(client).mutation(api.workspaces.setPayAsYouGo, { enabled: true }),
    ).rejects.toThrow(/paid plan/);
    // Put the workspace on a plan the way the Stripe webhook would (internal
    // mutation, so through the CLI against the local deployment).
    runDev("dev:setPlan", { workspaceId: wsId, plan: "individual" });

    const status = await client.mutation(api.dashboard.overview, {}).then((o) => o.status);
    expect(status.backend).toBe("convex");
    expect(status.index_credits?.period).toMatch(/^\d{4}-\d{2}$/);
    expect((await client.mutation(api.concepts.exportPage, { cursor: null })).concepts).toEqual([]);

    // Write through the MCP functions as the approved agent, then the
    // control plane sees it: finding aids for the export, the weeding report.
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "notes/hello",
      title: "Hello",
      description: "First note.",
      body: "hi",
    });
    // Libro, the library cat: plant a duplicate title and a plural tag, run the
    // review, approve both, and see the changes land as revisions by "libro".
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "archive/hello",
      title: "Hello",
      description: "Same title on another shelf.",
      tags: ["notes"],
      body: "dup",
    });
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "notes/tags",
      title: "Tag spelling",
      description: "Carries the plural tag.",
      tags: ["note"],
      body: "x",
    });
    const run = await client.mutation(api.libro.runNow, {});
    expect(run.proposals).toBeGreaterThanOrEqual(2);
    const shelf = await client.mutation(api.dashboard.overview, {}).then((o) => o.shelf);
    const sup = shelf.find((p) => p.kind === "supersede");
    const syn = shelf.find((p) => p.kind === "synonym");
    expect(sup?.subject).toBe("notes/hello");
    expect(sup?.target).toBe("archive/hello");
    expect(syn).toBeTruthy();
    await client.mutation(api.libro.decide, { id: sup?.id as never, decision: "approve" });
    await client.mutation(api.libro.decide, { id: syn?.id as never, decision: "dismiss" });
    expect((await client.mutation(api.dashboard.overview, {}).then((o) => o.shelf)).length).toBe(0);
    const retired = await client.mutation(api.mcp.get, { id: "notes/hello" });
    expect(retired?.status).toBe("deprecated");
    expect(retired?.superseded_by).toBe("archive/hello");
    // One revision per approval, attributed to Libro (not a phantom agent write).
    const hist = await historyOf(client, { id: "notes/hello" });
    expect(hist.revisions.map((r) => r.by)).toEqual(["libro", "agent"]);
    // Running again does not re-propose what was decided — clear the
    // just-set cooldown first (convex/libro.ts RUN_COOLDOWN_MS) so this
    // second call exercises that logic instead of the cooldown.
    runDev("dev:clearLibroCooldown", { workspaceId: wsId });
    expect((await client.mutation(api.libro.runNow, {})).proposals).toBe(0);

    // Libro keeps the library current: a concept past its review date goes
    // on the shelf. "Still true" records the person's check (OKF verified)
    // and moves the date a cycle ahead; "Retire" deprecates it.
    for (const id of ["plans/launch", "plans/pricing"]) {
      await client.mutation(api.mcp.ingest, {
        type: "Plan",
        id,
        title: id,
        description: "Time-bound.",
        tags: ["plan"],
        body: "Until spring.",
        stale_after: "2020-01-01",
      });
    }
    runDev("dev:clearLibroCooldown", { workspaceId: wsId });
    await client.mutation(api.libro.runNow, {});
    const due = (await client.mutation(api.dashboard.overview, {}).then((o) => o.shelf)).filter(
      (p) => p.kind === "stale",
    );
    expect(due.map((p) => p.subject).sort()).toEqual(["plans/launch", "plans/pricing"]);
    const byId = Object.fromEntries(due.map((p) => [p.subject, p.id]));
    expect(
      (
        await client.mutation(api.libro.decide, {
          id: byId["plans/launch"] as never,
          decision: "verify",
        })
      ).status,
    ).toBe("verified");
    await client.mutation(api.libro.decide, {
      id: byId["plans/pricing"] as never,
      decision: "approve",
    });
    const checked = await client.mutation(api.mcp.get, { id: "plans/launch" });
    const fm = checked?.frontmatter as { verified?: { by: string }[]; stale_after?: string };
    expect(fm.verified?.[0]?.by).toMatch(/^human:/);
    expect(Date.parse(String(fm.stale_after))).toBeGreaterThan(Date.now());
    expect(checked?.stale).toBe(false);
    expect((await client.mutation(api.mcp.get, { id: "plans/pricing" }))?.status).toBe(
      "deprecated",
    );
    // Verified is not re-proposed until its new date passes.
    runDev("dev:clearLibroCooldown", { workspaceId: wsId });
    await client.mutation(api.libro.runNow, {});
    expect(
      (await client.mutation(api.dashboard.overview, {}).then((o) => o.shelf)).filter(
        (p) => p.kind === "stale",
      ),
    ).toEqual([]);
    for (const id of ["plans/launch", "plans/pricing"]) {
      await client.mutation(api.mcp.remove, { id });
    }

    const aids = await client.mutation(api.mcp.findingAid, {}).then((r) => r.aids);
    expect(aids.map((a) => a.dir)).toEqual(["", "archive", "notes"]);
    // The front page opens with the list of additions: all of these are new.
    expect(aids[0]?.markdown).toMatch(/## New in the last 7 days[\s\S]*\(\/notes\/hello\.md\)/);
    expect(aids[2]?.markdown).toContain("[Hello](/notes/hello.md)");
    const weed = await client.mutation(api.mcp.weedReport, {});
    expect(weed.no_tags).toEqual(["notes/hello"]);
    expect(weed.deprecated).toEqual(["notes/hello"]);

    // The export walks pages and carries bodies; delete-all empties the workspace.
    const page = await client.mutation(api.concepts.exportPage, { cursor: null });
    expect(page.cursor).toBeNull();
    expect(page.concepts.find((c) => c.cid === "notes/hello")?.body).toBe("hi");
    await person(client).mutation(api.concepts.deleteAll, {});
    expect((await client.mutation(api.dashboard.overview, {}).then((o) => o.status)).concepts).toBe(
      0,
    );
    expect((await client.query(api.workspaces.me, {}))?.workspace?.conceptCount).toBe(0);

    // Disconnecting the agent cuts it off on its next call, token or not.
    // Connect lists it: its app, its person, its library, and its use just now.
    const [agent, ...others] = await client.query(api.agents.list, {});
    expect(others).toEqual([]);
    expect(agent).toMatchObject({ app: "librocat", you: true, library: expect.any(String) });
    expect(agent?.usedAt).toBeGreaterThan(Date.now() - 60 * 60_000);
    // Its use is written at most hourly: another call leaves it as it was.
    await client.mutation(api.mcp.status, {});
    expect((await client.query(api.agents.list, {}))[0]?.usedAt).toBe(agent?.usedAt);
    // Its person disconnects it: an agent can't, nor do any of its person's own
    // dashboard changes (identity.ts personId).
    await expect(client.mutation(api.agents.revoke, { clientId: "librocat-e2e" })).rejects.toThrow(
      /Only you can do this/,
    );
    await expect(client.mutation(api.concepts.deleteAll, {})).rejects.toThrow(
      /Only you can do this/,
    );
    await expect(
      client.mutation(api.workspaces.createLibrary, { name: "By an agent" }),
    ).rejects.toThrow(/Only you can do this/);
    await expect(client.mutation(api.workspaces.setPayAsYouGo, { enabled: true })).rejects.toThrow(
      /Only you can do this/,
    );
    await expect(client.mutation(api.account.deleteAccount, {})).rejects.toThrow(
      /Only you can do this/,
    );
    await person(client).mutation(api.agents.revoke, { clientId: "librocat-e2e" });
    await expect(client.mutation(api.mcp.status, {})).rejects.toThrow(/disconnected/);
    expect(await client.query(api.agents.list, {})).toEqual([]);
    // Approving it again (what /consent records) lets it back in.
    runDev("dev:grantTestClient", { userId });
    expect((await client.mutation(api.mcp.status, {})).plan).toBe("individual");
  },
  60_000,
);

run("search matches a word's other forms, and a catalog match comes first", async () => {
  const client = new ConvexHttpClient(url as string);
  signIn(client, "stems");
  await client.mutation(api.workspaces.ensure, {});
  const shelf = `stems-${Date.now().toString(36)}`;
  // The title says "rotation"; the body of the other one mentions "rotating" in passing.
  await client.mutation(api.mcp.ingest, {
    type: "Runbook",
    id: `${shelf}/keys`,
    title: "Signing key rotation",
    description: "How the signing keys are replaced every quarter.",
    body: "Create the new key, deploy, then retire the old one.",
  });
  await client.mutation(api.mcp.ingest, {
    type: "Note",
    id: `${shelf}/standup`,
    title: "Standup notes",
    description: "What the team said on Monday.",
    body: "Someone asked about rotating the on-call schedule and the signing key.",
  });
  // Words only here (no model): "rotated" and "keys" find "rotation" and "key".
  const hits = await client.mutation(api.concepts.search, { query: "rotated signing keys", shelf });
  expect(hits.map((h) => h.id)).toEqual([`${shelf}/keys`, `${shelf}/standup`]);
});

run("an id is never reused by default: deleted and renamed ids are retired", async () => {
  const client = new ConvexHttpClient(url as string);
  signIn(client, "accession");
  await client.mutation(api.workspaces.ensure, {});
  await client.mutation(api.mcp.ingest, { type: "Note", title: "Gone" });
  expect(await client.mutation(api.mcp.remove, { id: "gone" })).toEqual({ deleted: "gone" });
  // Reading it says what became of it.
  await expect(client.mutation(api.mcp.get, { id: "gone" })).rejects.toThrow(
    /concept not found: gone \(deleted on \d{4}-\d{2}-\d{2} \("Gone"\)\)/,
  );
  // A derived id passes over it; an explicit one may take it, and says so.
  expect((await client.mutation(api.mcp.ingest, { type: "Note", title: "Gone" })).id).toBe(
    "gone-2",
  );
  const back = await client.mutation(api.mcp.ingest, { type: "Note", id: "gone", title: "Back" });
  expect((back as { reused?: string }).reused).toMatch(/^this id was deleted on /);
  expect((await client.mutation(api.mcp.get, { id: "gone" }))?.title).toBe("Back");
  // A rename leaves a pointer behind.
  await client.mutation(api.mcp.ingest, { type: "Note", id: "n/a", title: "A" });
  await client.mutation(api.mcp.update, { id: "n/a", new_id: "n/b" });
  await expect(client.mutation(api.mcp.update, { id: "n/a", body: "x" })).rejects.toThrow(
    /concept not found: n\/a \(renamed to n\/b on /,
  );
  // The export's update log lists both; emptying the library clears them.
  const retired = await client.mutation(api.concepts.tombstones, {});
  expect(retired.map((t) => [t.id, t.moved_to ?? null]).sort()).toEqual([
    ["gone", null],
    ["n/a", "n/b"],
  ]);
  await person(client).mutation(api.concepts.deleteAll, {});
  expect(await client.mutation(api.concepts.tombstones, {})).toEqual([]);
});

run(
  "code links: a concept about changed code comes up for review, once, with the file and commit",
  async () => {
    const client = new ConvexHttpClient(url as string);
    signIn(client, "changed");
    await client.mutation(api.workspaces.ensure, {});
    for (const id of ["api/sessions", "web/sessions"]) {
      await client.mutation(api.mcp.ingest, {
        type: "Decision",
        id,
        title: `Sessions (${id})`,
        description: "How long a session lasts.",
        tags: ["auth"],
        body: "Thirty days, set in the auth module.",
        sources: ["src/auth/"],
      });
    }
    // The shelf scopes it to one project's concepts.
    const res = await client.mutation(api.mcp.changed, {
      paths: ["src/auth/login.ts", "README.md"],
      commit: "abc1234",
      shelf: "api",
    });
    expect(res.marked).toEqual([{ id: "api/sessions", sources: ["src/auth/"] }]);
    expect((await client.mutation(api.mcp.get, { id: "api/sessions" }))?.stale).toBe(true);
    expect((await client.mutation(api.mcp.get, { id: "web/sessions" }))?.stale).toBe(false);
    const onShelf = async () =>
      (await client.mutation(api.dashboard.overview, {}).then((o) => o.shelf)).filter(
        (p) => p.kind === "stale",
      );
    expect((await onShelf()).map((p) => [p.subject, p.reason])).toEqual([
      ["api/sessions", "src/auth/ changed in abc1234. Still true? Verify it, or retire it."],
    ]);
    // Reported again: still one proposal. The revision names who reported it.
    await client.mutation(api.mcp.changed, { paths: ["src/auth/login.ts"], shelf: "api" });
    const stale = await onShelf();
    expect(stale).toHaveLength(1);
    const hist = await historyOf(client, { id: "api/sessions" });
    expect(hist.revisions[0]?.client).toBe("librocat e2e");
    // "Still true" moves the review date on.
    await client.mutation(api.libro.decide, { id: stale[0]?.id as never, decision: "verify" });
    expect((await client.mutation(api.mcp.get, { id: "api/sessions" }))?.stale).toBe(false);
  },
);

run("signing works with more than one key (two first sign-ins at once each make one)", async () => {
  const client = new ConvexHttpClient(url as string);
  signIn(client, "keys");
  expect(runDevJson("dev:addSigningKey", {})).toBeGreaterThanOrEqual(2);
  // The next token is signed with the newest key, and Convex still verifies it.
  signIn(client, "keys-again");
  expect(await client.query(api.mcp.whoami, {})).not.toBeNull();
});

run("the dashboard attaches a file: an upload URL, the bytes, then the source", async () => {
  const client = new ConvexHttpClient(url as string);
  signIn(client, "attach");
  await client.mutation(api.workspaces.ensure, {});
  const writesLeft = async () => (await client.mutation(api.mcp.status, {})).monthly?.writes.left;
  const before = await writesLeft();
  const bytes = Buffer.from("Notes on the deploy runbook: push to main, then watch CI.\n", "utf8");
  const up = await client.mutation(api.sources.uploadUrl, {
    name: "notes.txt",
    type: "text/plain",
    size: bytes.length,
  });
  if ("error" in up) throw new Error(up.error);
  const res = await fetch(up.upload_url, {
    method: "POST",
    headers: { "Content-Type": up.content_type },
    body: new Uint8Array(bytes),
  });
  const { storageId } = (await res.json()) as { storageId: string };
  const src = await client.mutation(api.sources.attach, { storageId, name: "notes.txt" });
  expect(src).toMatchObject({
    kind: "txt",
    status: "processing",
    file: { name: "notes.txt", mime: "text/plain", bytes: bytes.length },
  });
  let listed: { id: string; status?: string } | undefined;
  for (let i = 0; i < 40 && listed?.status !== "ready"; i++) {
    listed = (await client.mutation(api.sources.list, {})).sources.find((s) => s.id === src.id);
    if (listed?.status !== "ready") await sleep(250);
  }
  // Read, and ready: a file spends no index credits, so nothing waits for them.
  expect(listed).toMatchObject({ status: "ready" });
  expect(listed).not.toHaveProperty("waiting");
  const read = await client.mutation(api.sources.read, { id: src.id });
  expect(read.text).toContain("deploy runbook");
  expect(read.download_url).toMatch(/^https?:\/\/.*\/files\//);
  // A concept drawn from it: the source's page names it with its description, and
  // the concept's page links the file to download again.
  expect(read.cited_concepts).toEqual([]);
  const drawn = (await writesLeft()) as number;
  await client.mutation(api.mcp.ingest, {
    type: "Note",
    id: "notes/from-the-file",
    title: "From the file",
    description: "What the deploy notes say.",
    sources: [`source:${src.id}`],
  });
  const cited = await client.mutation(api.sources.read, { id: src.id });
  expect(cited.cited_concepts).toEqual([
    {
      id: "notes/from-the-file",
      title: "From the file",
      description: "What the deploy notes say.",
    },
  ]);
  const concept = await client.mutation(api.dashboard.concept, { id: "notes/from-the-file" });
  expect(concept.downloads[src.id]).toMatch(/^https?:\/\/.*\/files\//);
  await client.mutation(api.mcp.remove, { id: "notes/from-the-file" });
  const spent = drawn - ((await writesLeft()) as number);
  // Free attaches files of up to 50 MB: a bigger one is refused before it uploads.
  await expect(
    client.mutation(api.sources.uploadUrl, { name: "manual.pdf", size: 60_000_000 }),
  ).rejects.toThrow(/attaches files of up to 50\.0 MB/);
  // Text and pictures only: a recording is refused before it uploads, whatever its size,
  // with why (returned, so the refusal is counted by its kind).
  expect(await client.mutation(api.sources.uploadUrl, { name: "talk.mov", size: 1_000 })).toEqual({
    error: expect.stringMatching(/for a recording, its transcript/),
  });
  await client.mutation(api.sources.remove, { id: src.id });
  // The upload URL, the attach, and the delete each count a write, as an agent's do;
  // a refused file counts none.
  expect(await writesLeft()).toBe((before as number) - 3 - spent);
});

run(
  "Export's file part links a file's bytes, and Import attaches it again under its old id",
  async () => {
    const from = new ConvexHttpClient(url as string);
    signIn(from, "export-files");
    await from.mutation(api.workspaces.ensure, {});
    const bytes = new TextEncoder().encode("# Checklist\n\nExport, then Import.\n");
    const attach = async (client: ConvexHttpClient, extra: { id?: string; location?: string }) => {
      const up = await client.mutation(api.sources.uploadUrl, {
        name: "checklist.md",
        type: "text/markdown",
        size: bytes.length,
      });
      if ("error" in up) throw new Error(up.error);
      const res = await fetch(up.upload_url, {
        method: "POST",
        headers: { "Content-Type": up.content_type },
        body: bytes,
      });
      const { storageId } = (await res.json()) as { storageId: string };
      return await client.mutation(api.sources.attach, {
        storageId,
        name: "checklist.md",
        ...extra,
      });
    };
    const src = await attach(from, { location: "docs/checklist.md" });
    // The export's parts: the file's size, then its part with a link to its bytes.
    const sizes = await from.mutation(api.sources.exportFileSizes, { cursor: null });
    expect(sizes.files).toEqual([{ id: src.id, bytes: bytes.length }]);
    const part = await from.mutation(api.sources.exportFiles, {
      from: src.id,
      to: src.id,
      cursor: null,
    });
    const exported = part.sources.find((s) => s.id === src.id);
    expect(exported?.file).toMatchObject({ name: "checklist.md", bytes: bytes.length });
    const link = (exported as { download_url?: string } | undefined)?.download_url;
    expect(link).toMatch(/\/files\//);
    expect(new Uint8Array(await (await fetch(link as string)).arrayBuffer())).toEqual(bytes);
    // Another library takes the same file under the same id, so the concepts citing it still find it.
    const to = new ConvexHttpClient(url as string);
    signIn(to, "import-files");
    await to.mutation(api.workspaces.ensure, {});
    const again = await attach(to, { id: src.id, location: "docs/checklist.md" });
    expect(again).toMatchObject({ id: src.id, location: "docs/checklist.md" });
  },
);

run(
  "the Library in one call: its list, its filters, and its files",
  async () => {
    const client = new ConvexHttpClient(url as string);
    signIn(client, "library");
    await client.mutation(api.workspaces.ensure, {});
    const kept = (await client.mutation(api.mcp.addSource, {
      title: "Runbook notes",
      text: "Deploys go out from main after review.",
    })) as { id: string; cite: string };
    await client.mutation(api.mcp.ingest, {
      type: "Decision",
      id: "ops/deploy",
      title: "Deploying",
      tags: ["deploys"],
      sources: [kept.cite],
    });
    // Two types: whatever an agent calls it, a concept that isn't a Decision is a Note.
    await client.mutation(api.mcp.ingest, { type: "Runbook", id: "ops/oncall", title: "On call" });

    const all = await client.mutation(api.dashboard.library, { cursor: null });
    expect(all.concepts.map((c) => c.id)).toEqual(["ops/deploy", "ops/oncall"]);
    expect(all.types).toEqual({ Decision: 1, Note: 1 });
    // Needs you is read only when asked; the counts always.
    expect(all.review).toBeNull();
    expect(all.status.concepts).toBe(2);
    const first = await client.mutation(api.dashboard.library, { cursor: null, review: true });
    expect(first.review?.shelf).toEqual([]);
    // A search past its 50 best says so; this one is far below.
    expect(all.capped).toBe(false);
    const found = await client.mutation(api.dashboard.library, { query: "call", cursor: null });
    expect(found.capped).toBe(false);
    expect(all.sources.map((s) => s.id)).toEqual([kept.id]);
    const ids = (r: { concepts: { id: string }[] }) => r.concepts.map((c) => c.id);
    expect(
      ids(await client.mutation(api.dashboard.library, { type: "Note", cursor: null })),
    ).toEqual(["ops/oncall"]);
  },
  60_000,
);

run(
  "the Library sorts newest or oldest first, by last change, a page at a time",
  async () => {
    const client = new ConvexHttpClient(url as string);
    signIn(client, "sort");
    const wsId = await client.mutation(api.workspaces.ensure, {});
    // Written in turn, s/n1 first; the even ones are Decisions; n1 and n4 carry a rare tag.
    const written = ["s/n1", "s/n2", "s/n3", "s/n4", "s/n5"];
    for (const [i, id] of written.entries()) {
      await client.mutation(api.mcp.ingest, {
        type: i % 2 ? "Decision" : "Note",
        id,
        title: `Sorted ${i + 1}`,
        tags: i === 0 || i === 3 ? ["rare-sort"] : [],
      });
    }
    const first = await client.mutation(api.mcp.addSource, { title: "First file", text: "One." });
    const second = await client.mutation(api.mcp.addSource, { title: "Second file", text: "Two." });
    const ids = (r: { concepts: { id: string }[] }) =>
      r.concepts.map((c) => c.id).filter((id) => id.startsWith("s/"));
    const newest = await client.mutation(api.dashboard.library, { cursor: null, order: "newest" });
    expect(ids(newest)).toEqual([...written].reverse());
    const oldest = await client.mutation(api.dashboard.library, { cursor: null, order: "oldest" });
    expect(ids(oldest)).toEqual(written);
    // Files the same way: by when each came in.
    const fileIds = [(first as { id: string }).id, (second as { id: string }).id];
    expect(newest.sources.map((s) => s.id)).toEqual([...fileIds].reverse());
    expect(oldest.sources.map((s) => s.id)).toEqual(fileIds);
    // Two a page, through a filter: no gaps, no repeats. A tag or a shelf is
    // read whole and sorted; all of them, or a type, by a walk in date order.
    const walk = (
      order: "newest" | "oldest",
      filters: { type?: string; tag?: string; shelf?: string } = {},
    ) => {
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const page = runDevJson("dev:recentPage", {
          workspaceId: wsId,
          order,
          cursor,
          limit: 2,
          ...filters,
        }) as { ids: string[]; cursor: string | null };
        seen.push(...page.ids);
        cursor = page.cursor;
      } while (cursor);
      return seen.filter((id) => id.startsWith("s/"));
    };
    expect(walk("newest")).toEqual([...written].reverse());
    expect(walk("oldest")).toEqual(written);
    expect(walk("oldest", { type: "Decision" })).toEqual(["s/n2", "s/n4"]);
    expect(walk("newest", { shelf: "s" })).toEqual([...written].reverse());
    expect(walk("oldest", { shelf: "s", type: "Decision" })).toEqual(["s/n2", "s/n4"]);
    expect(walk("newest", { tag: "rare-sort" })).toEqual(["s/n4", "s/n1"]);
  },
  60_000,
);
