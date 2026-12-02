/**
 * A person's own picture (convex/avatars.ts) over a small in-memory stand-in
 * for Convex's ctx and its file storage: what's refused before and after
 * it's stored, one picture each (replacing deletes the old file), removing,
 * who may see it, a few changes a minute, and that it goes with the account.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { MutationCtx } from "../convex/_generated/server";

type Row = Record<string, unknown> & { _id: string; _creationTime: number };

const tables: Record<string, Row[]> = {};
const blobs = new Map<string, Blob>();
let next = 0;
const rows = (t: string) => {
  tables[t] ??= [];
  return tables[t] as Row[];
};
const find = (id: string) =>
  Object.values(tables)
    .flat()
    .find((r) => r._id === id);

// The rate limiter's component, as a count per key that never refills (a test is under a minute).
const limits = vi.hoisted(() => new Map<string, number>());
vi.mock("@convex-dev/rate-limiter", () => ({
  MINUTE: 60_000,
  DAY: 86_400_000,
  RateLimiter: class {
    constructor(
      _component: unknown,
      private config: Record<string, { rate: number }>,
    ) {}
    async limit(_ctx: unknown, name: string, opts: { key?: string; config?: { rate: number } }) {
      const rate = opts.config?.rate ?? this.config[name]?.rate ?? Infinity;
      const key = `${name}/${opts.key ?? ""}`;
      const used = limits.get(key) ?? 0;
      if (used >= rate) return { ok: false, retryAfter: 30_000 };
      limits.set(key, used + 1);
      return { ok: true, retryAfter: undefined };
    }
  },
}));

const avatars = await import("../convex/avatars");
const { removeIdentity } = await import("../convex/account");
const {
  PICTURE_CHANGES_PER_MINUTE,
  PICTURE_MAX_BYTES,
  pictureProblem,
  pictureSize,
  pictureOf,
  maySee,
} = avatars;

type Handler<A, R> = { _handler: (ctx: unknown, args: A) => Promise<R> };
const upload = avatars.upload as unknown as Handler<
  { bytes: ArrayBuffer; contentType: string },
  null
>;
const remove = avatars.remove as unknown as Handler<Record<string, never>, null>;
const picture = avatars.picture as unknown as Handler<
  { userId: string },
  { bytes: ArrayBuffer; contentType: string } | null
>;
const save = avatars.save as unknown as Handler<{ userId: string; storageId: string }, null>;
const visible = avatars.visible as unknown as Handler<{ viewer: string; userId: string }, unknown>;

/** The ctx of one signed-in person (`as`), or an agent's token for them (`agent`). */
function makeCtx(as: string | null, agent = false) {
  const query = (table: string) => {
    const eqs: [string, unknown][] = [];
    type Eq = { eq(field: string, value: unknown): Eq };
    const q: Eq = {
      eq(field, value) {
        eqs.push([field, value]);
        return q;
      },
    };
    const hits = () => rows(table).filter((r) => eqs.every(([f, v]) => r[f] === v));
    const chain = {
      collect: async () => hits(),
      take: async (n: number) => hits().slice(0, n),
      first: async () => hits()[0] ?? null,
      unique: async () => hits()[0] ?? null,
    };
    return {
      withIndex(_name: string, by?: (q: Eq) => unknown) {
        by?.(q);
        return chain;
      },
    };
  };
  const ctx = {
    auth: {
      getUserIdentity: async () =>
        as ? { subject: as, ...(agent ? { azp: "claude-code" } : {}) } : null,
    },
    db: {
      query,
      get: async (id: string) => find(id) ?? null,
      system: { get: async (id: string) => rows("_storage").find((r) => r._id === id) ?? null },
      insert: async (table: string, doc: Record<string, unknown>) => {
        const _id = `${table}:${next++}`;
        rows(table).push({ _id, _creationTime: next, ...doc });
        return _id;
      },
      patch: async (id: string, fields: Record<string, unknown>) => {
        Object.assign(find(id) as Row, fields);
      },
      delete: async (id: string) => {
        for (const t of Object.keys(tables)) tables[t] = rows(t).filter((r) => r._id !== id);
      },
    },
    storage: {
      store: async (blob: Blob) => storeBlob(blob),
      get: async (id: string) => blobs.get(id) ?? null,
      delete: async (id: string) => {
        blobs.delete(id);
        tables._storage = rows("_storage").filter((r) => r._id !== id);
      },
    },
    // What avatars.ts runs (save, visible), and the Better Auth component's
    // calls account deletion makes, which find nothing here.
    runMutation: async (_fn: unknown, args: Record<string, unknown>) =>
      "storageId" in args
        ? save._handler(ctx, args as never)
        : { isDone: true, continueCursor: "" },
    runQuery: async (_fn: unknown, args: Record<string, unknown>) =>
      "viewer" in args ? visible._handler(ctx, args as never) : null,
  };
  return ctx;
}

function storeBlob(blob: Blob): string {
  const _id = `_storage:${next++}`;
  rows("_storage").push({ _id, _creationTime: next, size: blob.size, contentType: blob.type });
  blobs.set(_id, blob);
  return _id;
}

/** A WebP's first bytes, then `size` in all. */
/** A WebP's first bytes: a lossy (VP8) frame of `side` by `side`. */
function webp(size = 2000, side = 256): ArrayBuffer {
  const b = new Uint8Array(size);
  if (size < 30) return b.buffer;
  const put = (text: string, at: number) =>
    b.set(
      [...text].map((c) => c.charCodeAt(0)),
      at,
    );
  put("RIFF", 0);
  put("WEBP", 8);
  put("VP8 ", 12);
  b.set([0x9d, 0x01, 0x2a, side & 0xff, side >> 8, side & 0xff, side >> 8], 23);
  return b.buffer;
}
/** A JPEG's first bytes: its start, then a baseline frame of `side` by `side`. */
function jpeg(size = 2000, side = 256): ArrayBuffer {
  const b = new Uint8Array(size);
  b.set(
    [0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, side >> 8, side & 0xff, side >> 8, side & 0xff],
    0,
  );
  return b.buffer;
}

const member = (userId: string, workspaceId: string) =>
  rows("members").push({ _id: `members:${next++}`, _creationTime: 0, userId, workspaceId });
const pictureRow = (userId: string) => rows("avatars").find((r) => r.userId === userId);

beforeEach(() => {
  for (const k of Object.keys(tables)) delete tables[k];
  blobs.clear();
  limits.clear();
  // Ada and Maya share Acme; Sam is in another library.
  member("ada", "workspaces:acme");
  member("maya", "workspaces:acme");
  member("sam", "workspaces:other");
});

describe("what's refused", () => {
  test("only WebP or JPEG, 100 KB at most, that is what it says it is", () => {
    expect(pictureProblem(webp(), "image/webp")).toBeNull();
    expect(pictureProblem(jpeg(), "image/jpeg")).toBeNull();
    expect(pictureProblem(webp(), "image/png")).toMatch(/WebP or JPEG/);
    expect(pictureProblem(webp(), "image/svg+xml")).toMatch(/WebP or JPEG/);
    expect(pictureProblem(webp(PICTURE_MAX_BYTES + 1), "image/webp")).toMatch(/100 KB/);
    expect(pictureProblem(webp(PICTURE_MAX_BYTES), "image/webp")).toBeNull();
    expect(pictureProblem(new ArrayBuffer(0), "image/webp")).toMatch(/empty/);
    // HTML calling itself a JPEG.
    const html = new TextEncoder().encode("<html><script>alert(1)</script>").buffer;
    expect(pictureProblem(html as ArrayBuffer, "image/jpeg")).toMatch(/isn't the picture/);
    expect(pictureProblem(jpeg(), "image/webp")).toMatch(/isn't the picture/);
  });

  test("256 by 256 pixels at most, read from the picture's own header", () => {
    expect(pictureSize(new Uint8Array(webp(2000, 200)), "image/webp")).toEqual({
      width: 200,
      height: 200,
    });
    expect(pictureSize(new Uint8Array(jpeg(2000, 64)), "image/jpeg")).toEqual({
      width: 64,
      height: 64,
    });
    expect(pictureProblem(webp(2000, 257), "image/webp")).toMatch(/256 by 256/);
    expect(pictureProblem(jpeg(2000, 1024), "image/jpeg")).toMatch(/256 by 256/);
    // A header with no frame in it.
    const bare = new Uint8Array(2000);
    bare.set([0xff, 0xd8, 0xff, 0xd9], 0);
    expect(pictureProblem(bare.buffer, "image/jpeg")).toMatch(/can't be read/);
  });

  test("an upload of another type or over 100 KB is refused before anything is stored", async () => {
    const ctx = makeCtx("ada");
    await expect(upload._handler(ctx, { bytes: webp(), contentType: "image/gif" })).rejects.toThrow(
      /WebP or JPEG/,
    );
    await expect(
      upload._handler(ctx, { bytes: webp(PICTURE_MAX_BYTES + 1), contentType: "image/webp" }),
    ).rejects.toThrow(/100 KB/);
    expect(rows("_storage")).toHaveLength(0);
    expect(pictureRow("ada")).toBeUndefined();
  });

  test("a stored file of another type or size never becomes a picture", async () => {
    const ctx = makeCtx("ada");
    const png = storeBlob(new Blob([new Uint8Array(10)], { type: "image/png" }));
    await expect(save._handler(ctx, { userId: "ada", storageId: png })).rejects.toThrow(
      /WebP or JPEG/,
    );
    const big = storeBlob(
      new Blob([new Uint8Array(PICTURE_MAX_BYTES + 1)], { type: "image/webp" }),
    );
    await expect(save._handler(ctx, { userId: "ada", storageId: big })).rejects.toThrow(/100 KB/);
    expect(pictureRow("ada")).toBeUndefined();
  });

  test("an agent's token can't change it, nor can someone signed out", async () => {
    await expect(
      upload._handler(makeCtx("ada", true), { bytes: webp(), contentType: "image/webp" }),
    ).rejects.toThrow(/agent can't/);
    await expect(
      upload._handler(makeCtx(null), { bytes: webp(), contentType: "image/webp" }),
    ).rejects.toThrow(/Sign in/);
    expect(rows("_storage")).toHaveLength(0);
  });
});

describe("one picture each", () => {
  test("uploading stores it, and its address carries a new version", async () => {
    const ctx = makeCtx("ada");
    await upload._handler(ctx, { bytes: webp(), contentType: "image/webp" });
    expect(rows("_storage")).toHaveLength(1);
    const first = await pictureOf(ctx as unknown as MutationCtx, "ada");
    expect(first).toMatch(/^\/api\/picture\/ada\?v=\d+$/);
    await upload._handler(ctx, { bytes: jpeg(), contentType: "image/jpeg" });
    expect(await pictureOf(ctx as unknown as MutationCtx, "ada")).not.toBe(first);
  });

  test("replacing it deletes the old file", async () => {
    const ctx = makeCtx("ada");
    await upload._handler(ctx, { bytes: webp(), contentType: "image/webp" });
    const old = pictureRow("ada")?.storageId as string;
    await upload._handler(ctx, { bytes: jpeg(), contentType: "image/jpeg" });
    expect(rows("avatars")).toHaveLength(1);
    expect(rows("_storage").map((r) => r._id)).toEqual([pictureRow("ada")?.storageId]);
    expect(blobs.has(old)).toBe(false);
  });

  test("removing deletes the file and the row: the initials show again", async () => {
    const ctx = makeCtx("ada");
    await upload._handler(ctx, { bytes: webp(), contentType: "image/webp" });
    await remove._handler(ctx, {});
    expect(rows("avatars")).toHaveLength(0);
    expect(rows("_storage")).toHaveLength(0);
    expect(await pictureOf(ctx as unknown as MutationCtx, "ada")).toBeNull();
    // Nothing to remove is no error.
    await remove._handler(ctx, {});
  });

  test(`${PICTURE_CHANGES_PER_MINUTE} changes a minute, uploads and removals together`, async () => {
    const ctx = makeCtx("ada");
    for (let i = 0; i < PICTURE_CHANGES_PER_MINUTE - 1; i++) {
      await upload._handler(ctx, { bytes: webp(), contentType: "image/webp" });
    }
    await remove._handler(ctx, {});
    await expect(
      upload._handler(ctx, { bytes: webp(), contentType: "image/webp" }),
    ).rejects.toThrow(/times in a minute/);
    await expect(remove._handler(ctx, {})).rejects.toThrow(/times in a minute/);
    // The refused upload stored nothing.
    expect(rows("_storage")).toHaveLength(0);
    // Someone else's minute is their own.
    await upload._handler(makeCtx("maya"), { bytes: webp(), contentType: "image/webp" });
  });
});

describe("who sees it", () => {
  beforeEach(async () => {
    await upload._handler(makeCtx("maya"), { bytes: webp(), contentType: "image/webp" });
  });

  test("the person themself and those they share a library with; no one else", async () => {
    const as = (who: string) => makeCtx(who) as unknown as MutationCtx;
    expect(await maySee(as("maya"), "maya", "maya")).toBe(true);
    expect(await maySee(as("ada"), "ada", "maya")).toBe(true);
    expect(await maySee(as("sam"), "sam", "maya")).toBe(false);
    // Someone in no library shares nothing with anyone.
    expect(await maySee(as("nobody"), "nobody", "maya")).toBe(false);
  });

  test("the bytes go to a teammate, never to a stranger or someone signed out", async () => {
    const mine = await picture._handler(makeCtx("maya"), { userId: "maya" });
    expect(mine?.contentType).toBe("image/webp");
    expect(mine?.bytes.byteLength).toBe(2000);
    expect(await picture._handler(makeCtx("ada"), { userId: "maya" })).not.toBeNull();
    expect(await picture._handler(makeCtx("sam"), { userId: "maya" })).toBeNull();
    expect(await picture._handler(makeCtx(null), { userId: "maya" })).toBeNull();
    // Someone without a picture: nothing, for anyone.
    expect(await picture._handler(makeCtx("maya"), { userId: "ada" })).toBeNull();
  });
});

describe("with the account", () => {
  test("deleting the account deletes the picture, file and row", async () => {
    const ctx = makeCtx("maya");
    await upload._handler(ctx, { bytes: webp(), contentType: "image/webp" });
    await upload._handler(makeCtx("ada"), { bytes: jpeg(), contentType: "image/jpeg" });
    await removeIdentity(ctx as unknown as MutationCtx, "maya");
    expect(pictureRow("maya")).toBeUndefined();
    expect(rows("_storage").map((r) => r._id)).toEqual([pictureRow("ada")?.storageId]);
  });
});
