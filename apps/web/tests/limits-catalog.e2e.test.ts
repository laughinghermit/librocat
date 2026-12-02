/**
 * librocat.com's limits on what a library keeps, as tests/limits.e2e.test.ts:
 * the catalog index exact through writes, a body's 16 KB, a concept's last
 * 100 revisions, paging by cursor, unattached files pruned, and a concept
 * Libro couldn't catalog cataloged later.
 *   LIBROCAT_E2E_CONVEX_URL=http://127.0.0.1:3210 LIBROCAT_FAKE_GATEWAY=1 pnpm test limits-catalog
 */

import { ConvexHttpClient } from "convex/browser";
import { expect } from "vitest";
import { api } from "../convex/_generated/api";
import { freeLibrary, run, runDev, sleep, uploadText, url } from "./limits-support";

run(
  "the catalog index keeps status, lists, and citations exact through writes, renames, and deletes",
  async () => {
    const { client } = freeLibrary("catalog");
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
    const status = () => client.mutation(api.mcp.status, {});
    const citedBy = async (ref: string) =>
      ((await client.mutation(api.mcp.getSource, { ref })) as { cited_by: string[] }).cited_by;
    const src = (await client.mutation(api.mcp.addSource, {
      title: "Runbook",
      text: "Restart the queue, then drain it.",
    })) as { id: string; cite: string };
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "ops/restart",
      title: "Restart",
      tags: ["ops", "queue"],
      body: "After a [deploy](deploy.md), restart the queue.",
      sources: [src.cite],
    });
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "ops/deploy",
      title: "Deploy",
      tags: ["ops"],
    });
    await client.mutation(api.mcp.ingest, {
      type: "Decision",
      id: "arch/queue",
      title: "Queue",
      tags: ["queue"],
    });

    let st = await status();
    expect(st.by_type).toMatchObject({ Note: 2, Decision: 1 });
    expect(st.by_tag).toMatchObject({ ops: 2, queue: 2 });
    expect(st.links).toBe(1);
    expect(ids(await client.mutation(api.mcp.list, { tag: "queue" }))).toEqual([
      "arch/queue",
      "ops/restart",
    ]);
    expect(ids(await client.mutation(api.mcp.list, { type: "Note" }))).toEqual([
      "ops/deploy",
      "ops/restart",
    ]);
    expect(ids(await client.mutation(api.mcp.list, { shelf: "ops" }))).toEqual([
      "ops/deploy",
      "ops/restart",
    ]);
    expect(ids(await client.mutation(api.mcp.list, { type: "Note", tag: "queue" }))).toEqual([
      "ops/restart",
    ]);
    expect(ids(await client.mutation(api.mcp.list, { tag: "queue", offset: 1, limit: 1 }))).toEqual(
      ["ops/restart"],
    );
    expect(await citedBy(src.cite)).toEqual(["ops/restart"]);
    // An offset past the first 500 is refused, and says to page by cursor.
    await expect(client.mutation(api.mcp.list, { offset: 5_000, limit: 1 })).rejects.toThrow(
      /page with `cursor`/,
    );

    // A rename moves what the concept is filed under; the counts hold.
    await client.mutation(api.mcp.update, { id: "ops/restart", new_id: "ops/restart-queue" });
    expect(ids(await client.mutation(api.mcp.list, { tag: "queue" }))).toEqual([
      "arch/queue",
      "ops/restart-queue",
    ]);
    expect(await citedBy(src.cite)).toEqual(["ops/restart-queue"]);
    st = await status();
    expect(st.by_tag).toMatchObject({ ops: 2, queue: 2 });

    // A retired citer no longer counts: the source is unread again.
    await client.mutation(api.mcp.update, { id: "ops/restart-queue", status: "deprecated" });
    const listed = (await client.mutation(api.mcp.getSource, {})) as {
      sources: { id: string; unread: boolean }[];
    };
    expect(listed.sources.find((s) => s.id === src.id)?.unread).toBe(true);
    expect(await citedBy(src.cite)).toEqual([]);

    // A delete takes its counts with it.
    await client.mutation(api.mcp.remove, { id: "arch/queue" });
    st = await status();
    expect(st.by_type.Decision).toBeUndefined();
    expect(st.by_tag).toMatchObject({ queue: 1 });
  },
  60_000,
);

run("a concept body holds 16 KB", async () => {
  const { client } = freeLibrary("body");
  await expect(
    client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "b/long",
      title: "Long",
      body: "w".repeat(16_500),
    }),
  ).rejects.toThrow(/concept body is over 16 KB/);
});

run(
  "history keeps a concept's last 100 revisions, and a write that changes nothing keeps none",
  async () => {
    const client = new ConvexHttpClient(url as string);
    const { token } = runDev("dev:issueTestAccessToken", {
      email: `limits-revisions-${Date.now()}@example.com`,
      plan: "individual",
    });
    client.setAuth(token);
    // A full catalog record, so no cataloging revision comes between the writes.
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "r/one",
      title: "One",
      description: "A concept rewritten many times.",
      tags: ["history"],
      body: "version 0",
    });
    for (let i = 1; i <= 104; i++) {
      await client.mutation(api.mcp.update, { id: "r/one", body: `version ${i}` });
    }
    const revisions = async () =>
      (await client.mutation(api.mcp.history, { id: "r/one", limit: 100 })).revisions as {
        revision: string;
      }[];
    let revs = await revisions();
    expect(revs).toHaveLength(100);
    expect(revs[0]?.revision).toBe("105");
    expect(revs.at(-1)?.revision).toBe("6");
    await expect(client.mutation(api.mcp.history, { id: "r/one", revision: "5" })).rejects.toThrow(
      /revision not found/,
    );

    // The same body again: nothing changed, so no revision.
    await client.mutation(api.mcp.update, { id: "r/one", body: "version 104" });
    revs = await revisions();
    expect(revs[0]?.revision).toBe("105");
  },
  120_000,
);

run(
  "a file nothing holds is deleted after a day, an attached one stays, and no library attaches another's",
  async () => {
    const a = freeLibrary("prune-a");
    const b = freeLibrary("prune-b");
    // The window holds this test's two uploads and little else: the other suites
    // upload meanwhile, and attach within milliseconds.
    const from = Date.now() - 5;
    const kept = await uploadText(a.client, "kept.txt", "Kept: attached to a source.");
    const dropped = await uploadText(a.client, "dropped.txt", "Dropped: never attached.");
    const to = Date.now() + 5;
    const src = (await a.client.mutation(api.mcp.addSource, {
      storage_id: kept,
      filename: "kept.txt",
      title: "kept.txt",
    })) as { id: string };
    // Another library's file is no upload of this one's, even by its storage id.
    await expect(
      b.client.mutation(api.mcp.addSource, { storage_id: kept, filename: "kept.txt" }),
    ).rejects.toThrow(/no uploaded file/);
    // A day on (the window is the uploads'): the file nothing holds goes, the attached one stays.
    runDev("sources:pruneUnattached", { from, to });
    await expect(
      a.client.mutation(api.mcp.addSource, { storage_id: dropped, filename: "dropped.txt" }),
    ).rejects.toThrow(/no uploaded file/);
    const read = (await a.client.mutation(api.mcp.getSource, { ref: `source:${src.id}` })) as {
      download_url?: string;
    };
    expect(read.download_url).toMatch(/\/files\//);
    expect((await fetch(read.download_url as string)).status).toBe(200);
  },
  60_000,
);

run(
  "list pages by cursor through a whole library, filtered or not; get_concept reads 20 at once",
  async () => {
    const { client, workspaceId } = freeLibrary("pages");
    // Individual writes 300 a minute: 130 concepts in a few seconds fit.
    runDev("dev:setPlan", { workspaceId, plan: "individual" });
    const ids: string[] = [];
    for (let i = 0; i < 130; i++) {
      const id = `page/c-${String(i).padStart(3, "0")}`;
      ids.push(id);
      await client.mutation(api.mcp.ingest, {
        type: i % 2 ? "Note" : "Decision",
        id,
        title: `Concept ${i}`,
        description: "One of many.",
        tags: ["paged"],
        body: `Concept ${i}.`,
      });
    }
    const walk = async (filters: { type?: string; shelf?: string }) => {
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const page: { concepts: { id: string }[]; cursor: string | null } = await client.mutation(
          api.mcp.listPage,
          { ...filters, limit: 50, cursor },
        );
        seen.push(...page.concepts.map((c) => c.id));
        cursor = page.cursor;
      } while (cursor);
      return seen;
    };
    // By id, and led by the type's facet: every concept once, in id order.
    expect(await walk({ shelf: "page" })).toEqual(ids);
    expect(await walk({ type: "Note" })).toEqual(ids.filter((_, i) => i % 2));
    // The first page by offset matches the first page by cursor.
    const byOffset = await client.mutation(api.mcp.list, { shelf: "page", limit: 50 });
    expect(byOffset.map((c) => c.id)).toEqual(ids.slice(0, 50));
    // Offsets stop at 500: past them, the error names the cursor.
    await expect(client.mutation(api.mcp.list, { offset: 480, limit: 50 })).rejects.toThrow(
      /cursor/,
    );
    // Twenty at once, as they are; one that isn't there says so.
    const many = await client.mutation(api.mcp.getMany, {
      ids: [...ids.slice(0, 19), "page/none"],
    });
    expect(many.concepts.map((c) => c.id)).toEqual(ids.slice(0, 19));
    expect(many.missing).toEqual(["page/none"]);
    await expect(client.mutation(api.mcp.getMany, { ids: ids.slice(0, 21) })).rejects.toThrow(
      /at most 20/,
    );
    // The migrations for this change run, and run again, cleanly.
    runDev("migrations:indexPaths", {});
    runDev("migrations:dropSearchText", {});
  },
  180_000,
);

run(
  "a concept Libro couldn't catalog waits, and the daily job catalogs it once Jev answers and credits allow",
  async () => {
    const { client, workspaceId } = freeLibrary("retry");
    const state = (cid: string) => runDev("dev:catalogState", { workspaceId, cid });
    /** Its cataloging once no job is in flight. */
    const settled = async (cid: string) => {
      for (let i = 0; i < 40; i++) {
        const s = state(cid);
        if (s && !s.inFlight) return s;
        await sleep(500);
      }
      return state(cid);
    };
    const used = async () => (await client.mutation(api.mcp.status, {})).index_credits?.used;
    const body = "Jev picks this sentence as the summary. The rest is detail.";

    // Jev is down for it (the fake gateway fails "jev-flaky" once): it waits,
    // and its credit comes back.
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "retry/outage",
      title: "Jev jev-flaky outage",
      body,
    });
    expect(await settled("retry/outage")).toMatchObject({ waiting: true, cataloged: false });
    expect(await used()).toBe(0);
    // The daily job: Jev answers, and it's cataloged for one credit.
    runDev("indexation:resumeWaiting", {});
    expect(await settled("retry/outage")).toMatchObject({ waiting: false, cataloged: true });
    expect(await used()).toBe(1);

    // Out of credits: the next waits, and the daily job passes it over for free.
    runDev("dev:setIndexUsage", { workspaceId, used: 200 });
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "retry/credits",
      title: "Jev waits for credits",
      body,
    });
    expect(await settled("retry/credits")).toMatchObject({ waiting: true, cataloged: false });
    runDev("indexation:resumeWaiting", {});
    expect(await settled("retry/credits")).toMatchObject({ waiting: true, cataloged: false });
    expect(await used()).toBe(200);
    // Credits renew: the daily job catalogs it.
    runDev("dev:setIndexUsage", { workspaceId, used: 0 });
    runDev("indexation:resumeWaiting", {});
    expect(await settled("retry/credits")).toMatchObject({ waiting: false, cataloged: true });

    // Jev answered but found nothing to pick: not asked again, which would
    // pay for the same answer twice.
    await client.mutation(api.mcp.ingest, {
      type: "Note",
      id: "retry/none",
      title: "A plain note",
      body,
    });
    expect(await settled("retry/none")).toMatchObject({ waiting: false, cataloged: false });
  },
  90_000,
);
