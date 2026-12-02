/**
 * The server serves the four Agent Skills itself (the MCP Skills extension):
 * a client lists them, sees each `SKILL.md` in `resources/list`, and reads
 * back the file in skills/; and the bundle matches skills/ (scripts/skills.ts).
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { expect, test } from "vitest";
import { SKILL_FILES } from "../src/skills.generated.ts";
import { librocatSkills, WRITE_SKILL_URI } from "../src/skills.ts";
import { type Backend, registerTools } from "../src/tools.ts";

const SKILLS_DIR = path.resolve(import.meta.dirname, "../../../skills");
const NAMES = ["drive-dashboard", "ingest-document", "knowledge-review", "librocat-write"];
const URIS = NAMES.map((n) => `skill://${n}/SKILL.md`);

async function connected() {
  // As the /mcp route builds it: skills attached before the tools, then connect.
  const server = new McpServer(
    { name: "librocat", version: "0.0.0" },
    { capabilities: { tools: {} } },
  );
  (await librocatSkills()).attach(server);
  registerTools(server, {} as Backend);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
}

test("the server lists the four skills through the extension", async () => {
  const client = await connected();
  const skills = new SkillsClient(client);
  expect(skills.supported).toBe(true);
  const listing = await skills.list();
  expect(listing.skills.map((s) => s.uri)).toEqual(URIS);
  expect(listing.skills.map((s) => s.frontmatter.name)).toEqual(NAMES);
  expect(URIS).toContain(WRITE_SKILL_URI);
  await client.close();
});

test("resources/list shows each SKILL.md, and a skill reads back as its file", async () => {
  const client = await connected();
  const { resources } = await client.listResources();
  expect(resources.map((r) => r.uri)).toEqual(URIS);
  const read = await client.readResource({ uri: WRITE_SKILL_URI });
  const content = read.contents[0] as { text?: string };
  expect(content.text).toBe(
    fs.readFileSync(path.join(SKILLS_DIR, "librocat-write/SKILL.md"), "utf8"),
  );
  await client.close();
});

test("the bundle matches skills/ (run node scripts/skills.ts after an edit)", () => {
  const onDisk: Record<string, string> = {};
  const walk = (rel: string) => {
    for (const e of fs.readdirSync(path.join(SKILLS_DIR, rel), { withFileTypes: true })) {
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(child);
      else if (rel) onDisk[child] = fs.readFileSync(path.join(SKILLS_DIR, child), "utf8");
    }
  };
  walk("");
  expect(SKILL_FILES).toEqual(onDisk);
});
