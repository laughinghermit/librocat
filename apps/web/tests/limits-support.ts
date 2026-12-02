/**
 * What the limits suites share (limits*.e2e.test.ts): Free libraries of their
 * own, signed in as an approved agent, and text files uploaded the way an
 * agent uploads them.
 */

import { ConvexHttpClient } from "convex/browser";
import { test } from "vitest";
import { api } from "../convex/_generated/api";
import { runDev } from "./e2e-dev";

export { runDev };

export const url = process.env.LIBROCAT_E2E_CONVEX_URL;
export const run = url && process.env.LIBROCAT_FAKE_GATEWAY === "1" ? test : test.skip;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Jev's evaluations the fake gateway was asked for that named `word`. */
export const evaluationsNaming = (word: string) =>
  fetch(
    `${process.env.LIBROCAT_FAKE_GATEWAY_URL ?? "http://127.0.0.1:8787"}/calls?mentioning=${encodeURIComponent(word)}`,
  )
    .then((r) => r.json() as Promise<{ evaluations: number }>)
    .then((c) => c.evaluations);

/**
 * A Free library of its own, signed in the way an approved agent is, or as
 * its person on the dashboard (`person`), for what only a person does.
 */
export function freeLibrary(label: string, person = false) {
  const client = new ConvexHttpClient(url as string);
  const { token, workspaceId, userId } = runDev("dev:issueTestAccessToken", {
    email: `limits-${label}-${Date.now()}@example.com`,
    ...(person ? { person } : {}),
  });
  client.setAuth(token);
  return { client, workspaceId, userId: userId as string };
}

/** Upload a text file without attaching it: its storage id. */
export async function uploadText(client: ConvexHttpClient, name: string, text: string) {
  const bytes = Buffer.from(text, "utf8");
  const up = (await client.mutation(api.mcp.addSource, {
    file: { name, type: "text/plain", size: bytes.length },
  })) as { upload_url: string };
  const res = await fetch(up.upload_url, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: new Uint8Array(bytes),
  });
  return ((await res.json()) as { storageId: string }).storageId;
}

/** Upload a file and attach it: its id. */
export async function attachText(client: ConvexHttpClient, name: string, text: string) {
  const storageId = await uploadText(client, name, text);
  const src = (await client.mutation(api.mcp.addSource, {
    storage_id: storageId,
    filename: name,
    title: name,
  })) as { id: string };
  return src.id;
}
