/**
 * The Agent Skills the MCP server serves itself, through the MCP Skills
 * extension (SEP-2640): `skills/list` and `skills/get` for hosts that load
 * skills from a server, and each `SKILL.md` as a `skill://` resource for
 * every other client. The files are `skills/` at the repository root,
 * bundled at build time into `skills.generated.ts` (scripts/skills.ts).
 *
 * The catalog is built once per process; attach it to each server before it
 * connects: `(await librocatSkills()).attach(server)`.
 */

import {
  memorySkillFiles,
  type SkillCatalog,
  SkillsExtension,
} from "@modelcontextprotocol/server/ext/skills";
import { SKILL_FILES } from "./skills.generated.ts";

/** The `SKILL.md` an agent reads before it writes, for hosts without the extension. */
export const WRITE_SKILL_URI = "skill://librocat-write/SKILL.md";

let catalog: Promise<SkillCatalog> | undefined;

/** The skills extension, loaded from the bundled files (once). */
export function librocatSkills(): Promise<SkillCatalog> {
  catalog ??= SkillsExtension.load(memorySkillFiles(SKILL_FILES), { strict: true });
  return catalog;
}
