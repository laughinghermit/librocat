/** Small words the explorer's rows share: how long ago, and a kind of file (convex/explorer.ts reads the kinds too). */

/** How long ago, short: "just now", "5m ago", "2h ago", "3d ago". */
export function ago(at: number, now = Date.now()): string {
  const min = Math.floor(Math.max(0, now - at) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Files' groups: a kind of source (convex/sources.ts KINDS), as its row names it. */
const FILE_KINDS: Record<string, string> = {
  md: "Markdown",
  txt: "Text",
  html: "Web pages",
  pdf: "PDFs",
  docx: "Word documents",
  document: "Documents",
  sheet: "Spreadsheets",
  slides: "Slides",
  transcript: "Transcripts",
  image: "Pictures",
  file: "Files",
  other: "Other",
};

/** A kind of file as a group's name: "PDFs", "Pictures"; one the list doesn't know, as it is. */
export const fileKindWords = (kind: string) => FILE_KINDS[kind] ?? kind;
