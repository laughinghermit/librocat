/**
 * Regenerate convex/betterAuth/schema.ts from the Better Auth options in
 * convex/auth.ts — the tables of every plugin in use (users, sessions,
 * accounts, verifications, JWKS, OAuth clients/tokens/consents).
 * Run after adding or removing a Better Auth plugin:
 *
 *   pnpm run auth:schema
 */

import * as fs from "node:fs";
import { getAuthTables } from "better-auth/db";
import { createAuthOptions } from "../convex/auth";

const options = createAuthOptions({} as never);
const adapter = options.database(options as never);
const out = "convex/betterAuth/schema.ts";
const { code } = await (
  adapter as unknown as {
    createSchema: (o: { tables: unknown; file: string }) => Promise<{ code: string }>;
  }
).createSchema({ tables: getAuthTables(options), file: out });

/**
 * Fields Better Auth no longer declares that rows written before still carry.
 * Convex refuses a schema its rows don't match, so each stays declared,
 * optional, until a migration has cleared it everywhere.
 *
 * - oauthClient.public, oauthClient.type: written by oauth-provider 1.6's
 *   client registration, gone in 1.7 (which reads tokenEndpointAuthMethod and
 *   applicationType instead). Kept since 2026-12-02 (Better Auth 1.7).
 */
const LEGACY_FIELDS: Record<string, string[]> = {
  oauthClient: [
    "public: v.optional(v.union(v.null(), v.boolean())),",
    "type: v.optional(v.union(v.null(), v.string())),",
  ],
};

let schema = code.replace("npx auth generate", "pnpm run auth:schema   (in apps/web)");
for (const [table, fields] of Object.entries(LEGACY_FIELDS)) {
  const head = `  ${table}: defineTable({\n`;
  if (!schema.includes(head)) throw new Error(`no ${table} table in the generated schema`);
  const legacy = fields.map((field) => `    ${field}\n`).join("");
  schema = schema.replace(
    head,
    `${head}    // Legacy: rows from before Better Auth 1.7 (scripts/auth-schema.ts).\n${legacy}`,
  );
}

/**
 * Indexes Better Auth's own queries need that its schema doesn't declare.
 * oauth-provider 1.7 deletes a client's tokens for a user by [clientId,
 * userId] (refresh-token reuse, which ends the whole family): without the
 * index the adapter scans the table.
 */
const EXTRA_INDEXES: Record<string, string[]> = {
  oauthAccessToken: ['.index("clientId_userId", ["clientId", "userId"])'],
  oauthRefreshToken: ['.index("clientId_userId", ["clientId", "userId"])'],
};
for (const [table, indexes] of Object.entries(EXTRA_INDEXES)) {
  const start = schema.indexOf(`  ${table}: defineTable({\n`);
  const end = start < 0 ? -1 : schema.indexOf("\n  })", start);
  if (end < 0) throw new Error(`no ${table} table in the generated schema`);
  const at = end + "\n  })".length;
  schema = `${schema.slice(0, at)}${indexes.join("")}${schema.slice(at)}`;
}

// The generator names the Better Auth CLI; this repo regenerates with the script.
fs.writeFileSync(out, schema);
console.log(`wrote ${out}`);
