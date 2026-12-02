# Agent Skills

The librocat Agent Skills, following the [Agent Skills Standard](https://agentskills.io).
The librocat MCP server serves them itself (`skill://<name>/SKILL.md`, the
MCP Skills extension), so an agent whose host loads skills from MCP gets them
with the connection. For any other agent, `npx skills add
laughinghermit/librocat` copies this folder. `pnpm run skills` checks that the
copy bundled into the server (`packages/mcp/src/skills.generated.ts`) matches
these files; `node scripts/skills.ts` rewrites it after an edit.

- **`librocat-write`**: what belongs in the library and how to write it:
  one concept per idea, the two concept types (Note and Decision), and a complete catalog
  record (title, description, tags from the thesaurus, sources, review
  date). What "remember this" loads.
- **`ingest-document`**: attach a document, a picture, a web page, a video
  or podcast (from its transcript, with timestamps), or a code repository,
  then write the concepts that cite it. A recording is kept as its
  transcript: librocat keeps text and pictures only.
- **`knowledge-review`**: work Libro's review shelf with the person, weed,
  add the concepts a codebase lacks, and ship the library as a PR; and the
  library's settings through `manage_library`, always after a preview the
  person said yes to.
- **`drive-dashboard`**: use the dashboard for the person from a browser
  that has it open, through the page's own tools (WebMCP): what's free,
  what the person confirms in the page, what only they can do; and, with
  no browser, `show` a place on their open dashboard when they ask where
  something is.

Each is a folder with a `SKILL.md` (name + description + instructions). Agents
load the name/description first and read the full file only when a task matches.
