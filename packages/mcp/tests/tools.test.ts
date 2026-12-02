/**
 * The tools that do more than one job (get_concept's links and history,
 * update's move, list's index, review_shelf's weeding, set_term,
 * files_changed) reach the backend with the right request: a client calls
 * each one over an in-memory transport, and a fake backend records the call.
 */

import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { expect, test } from "vitest";
import { type Backend, registerTools } from "../src/tools.ts";

async function connected() {
  const calls: [string, unknown[]][] = [];
  // Every method records its name and arguments, and answers with its name.
  const backend = new Proxy({} as Backend, {
    get:
      (_, name: string) =>
      (...args: unknown[]) => {
        calls.push([name, args]);
        return { called: name };
      },
  });
  const server = new McpServer({ name: "librocat", version: "0.0.0" });
  registerTools(server, backend);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  const call = async (name: string, args: Record<string, unknown>) => {
    calls.length = 0;
    const res = await client.callTool({ name, arguments: args });
    const text = (res.content as { type: string; text: string }[])[0]?.text ?? "null";
    return { result: JSON.parse(text), calls: [...calls] };
  };
  return { client, call };
}

test("get_concept asks for the history, or one revision", async () => {
  const { client, call } = await connected();
  expect((await call("get_concept", { id: "a" })).calls).toEqual([
    ["getConcept", ["a", { history: undefined, revision: undefined }]],
  ]);
  expect((await call("get_concept", { id: "a", history: true })).calls).toEqual([
    ["getConcept", ["a", { history: true, revision: undefined }]],
  ]);
  expect((await call("get_concept", { id: "a", revision: "3" })).calls).toEqual([
    ["getConcept", ["a", { history: undefined, revision: "3" }]],
  ]);
  await client.close();
});

test("update carries new_id with the other fields", async () => {
  const { client, call } = await connected();
  expect((await call("update", { id: "a", new_id: "b", title: "B" })).calls).toEqual([
    ["update", ["a", { new_id: "b", title: "B" }]],
  ]);
  await client.close();
});

test("list in markdown returns the finding aids", async () => {
  const { client, call } = await connected();
  expect((await call("list", { format: "markdown", dir: "ops" })).calls).toEqual([
    ["findingAid", [{ dir: "ops" }]],
  ]);
  expect((await call("list", { format: "shelves" })).calls).toEqual([["shelves", []]]);
  expect((await call("list", { format: "shelves", dir: "api" })).calls).toEqual([
    ["shelves", [{ dir: "api" }]],
  ]);
  expect((await call("list", { tag: "x" })).calls[0]?.[0]).toBe("list");
  await client.close();
});

test("review_shelf passes the weeding window", async () => {
  const { client, call } = await connected();
  expect((await call("review_shelf", {})).calls).toEqual([
    [
      "reviewShelf",
      [{ kind: undefined, route: undefined, take: undefined, limit: 50, days: 90, kinds: "all" }],
    ],
  ]);
  expect((await call("review_shelf", { route: "agent", take: true })).calls).toEqual([
    [
      "reviewShelf",
      [{ kind: undefined, route: "agent", take: true, limit: 50, days: 90, kinds: "all" }],
    ],
  ]);
  await client.close();
});

test("ask passes the question and the shelf; show, the one place", async () => {
  const { client, call } = await connected();
  expect((await call("ask", { question: "How do we rotate the Stripe keys?" })).calls).toEqual([
    ["ask", ["How do we rotate the Stripe keys?", { shelf: undefined }]],
  ]);
  // Show: the one place given, nothing else.
  expect((await call("show", { dir: "platform/runbooks" })).calls).toEqual([
    ["show", [{ dir: "platform/runbooks" }]],
  ]);
  expect((await call("show", { needs: "merges" })).calls).toEqual([
    ["show", [{ needs: "merges" }]],
  ]);
  await client.close();
});

test("thesaurus only reads; set_term sets or removes one entry", async () => {
  const { client, call } = await connected();
  expect((await call("thesaurus", {})).calls).toEqual([["thesaurus", []]]);
  const set = await call("set_term", { tag: "k8s", use_for: ["kubernetes"] });
  expect(set.calls).toEqual([
    [
      "setTerm",
      [
        "k8s",
        {
          broader: undefined,
          narrower: undefined,
          related: undefined,
          use_for: ["kubernetes"],
          scope_note: undefined,
        },
      ],
    ],
  ]);
  expect((await call("set_term", { tag: "k8s", remove: true })).calls).toEqual([
    ["setTerm", ["k8s", null]],
  ]);
  await client.close();
});

test("files_changed reports the paths and the commit", async () => {
  const { client, call } = await connected();
  const res = await call("files_changed", { paths: ["src/a.ts"], commit: "abc" });
  expect(res.calls).toEqual([
    ["filesChanged", [["src/a.ts"], { commit: "abc", shelf: undefined }]],
  ]);
  expect(res.result).toEqual({ called: "filesChanged" });
  await client.close();
});

test("manage_library passes the action, its fields, and confirm only when given", async () => {
  const { client, call } = await connected();
  expect(
    (await call("manage_library", { action: "invite", email: "maya@example.com", role: "reader" }))
      .calls,
  ).toEqual([["manage", [{ action: "invite", email: "maya@example.com", role: "reader" }]]]);
  expect(
    (await call("manage_library", { action: "set_approvals", on: true, confirm: true })).calls,
  ).toEqual([["manage", [{ action: "set_approvals", on: true, confirm: true }]]]);
  expect(
    (await call("manage_library", { action: "revoke_invite", email: "maya@example.com" })).calls,
  ).toEqual([["manage", [{ action: "revoke_invite", email: "maya@example.com" }]]]);
  await client.close();
});

test("held writes: update and delete pass `request`, `request_id`, and `base`; decide withdraws", async () => {
  const { client, call } = await connected();
  const request = { title: "Document the cache", message: "From the incident review." };
  expect((await call("update", { id: "a", title: "A", base: 17, request })).calls).toEqual([
    ["update", ["a", { title: "A", base: 17, request }]],
  ]);
  expect((await call("delete", { id: "a", request_id: "r1" })).calls).toEqual([
    ["deleteConcept", ["a", { request_id: "r1" }]],
  ]);
  expect((await call("delete", { id: "a" })).calls).toEqual([["deleteConcept", ["a"]]]);
  expect((await call("decide", { id: "r1", decision: "withdraw" })).calls).toEqual([
    ["decide", ["r1", "withdraw", undefined]],
  ]);
  expect((await call("review_shelf", { kind: "edit" })).calls[0]?.[1]).toEqual([
    { kind: "edit", route: undefined, take: undefined, limit: 50, days: 90, kinds: "all" },
  ]);
  await client.close();
});

test("a held batch of ingest is one request: the first opens it, the rest join by its id", async () => {
  const seen: unknown[] = [];
  const backend = {
    ingestText: (o: { id?: string }) => {
      seen.push(o);
      return { id: o.id, proposed: true, request_id: "batch1" };
    },
  } as unknown as Backend;
  const server = new McpServer({ name: "librocat", version: "0.0.0" });
  registerTools(server, backend);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  await client.callTool({
    name: "ingest",
    arguments: {
      request: { title: "Three notes" },
      concepts: [
        { type: "Note", id: "a" },
        { type: "Note", id: "b" },
        { type: "Note", id: "c" },
      ],
    },
  });
  expect(
    seen.map((o) => [
      (o as { id: string }).id,
      (o as { request?: unknown }).request,
      (o as { request_id?: unknown }).request_id,
    ]),
  ).toEqual([
    ["a", { title: "Three notes" }, undefined],
    ["b", undefined, "batch1"],
    ["c", undefined, "batch1"],
  ]);
  await client.close();
});

test("a failure carries isError and the same error text; a held write doesn't", async () => {
  const backend = {
    getConcept: () => null,
    status: () => {
      throw new Error("not signed in");
    },
    addSource: () => ({ error: "pictures and text only" }),
    ingestText: () => ({ id: "a", proposed: true, url: "https://x/a" }),
    search: () => [],
  } as unknown as Backend;
  const server = new McpServer({ name: "librocat", version: "0.0.0" });
  registerTools(server, backend);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  const call = async (name: string, args: Record<string, unknown>) => {
    const res = await client.callTool({ name, arguments: args });
    const text = (res.content as { text: string }[])[0]?.text ?? "null";
    return { isError: res.isError ?? false, result: JSON.parse(text) };
  };
  expect(await call("status", {})).toEqual({
    isError: true,
    result: { error: "not signed in" },
  });
  expect(await call("get_concept", { id: "x" })).toEqual({
    isError: true,
    result: { error: "concept not found: x" },
  });
  expect(await call("get_concept", {})).toMatchObject({ isError: true });
  expect(await call("ingest", { body: "b" })).toMatchObject({ isError: true });
  expect(await call("add_source", { file: { name: "a.mp4", type: "video/mp4", size: 1 } })).toEqual(
    { isError: true, result: { error: "pictures and text only" } },
  );
  expect(await call("ingest", { type: "Note", id: "a" })).toMatchObject({
    isError: false,
    result: { proposed: true },
  });
  expect(await call("search", { query: "nothing" })).toEqual({ isError: false, result: [] });
  await client.close();
});
