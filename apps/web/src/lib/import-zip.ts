"use client";

/**
 * Import, read in the browser: a zip Export made (or any OKF folder zipped),
 * of any size. The zip never leaves this machine whole:
 *
 * - the concepts, the thesaurus, and the kept sources' text go up in pieces
 *   of at most PIECE_BYTES, each a small zip that convex/importZip.ts writes
 *   through the same functions an agent's `ingest`, `thesaurus`, and
 *   `add_source` use;
 * - each attached file (`_sources/files/<id>/<name>`, from Export's file
 *   parts) goes up as the
 *   dashboard attaches one, under its old id, so the concepts citing it
 *   still find it;
 * - `history.jsonl` at the zip's root (Export's audit trail,
 *   convex/portable.ts) is checked whole first, then each concept's lines
 *   go in the piece with it, so the server restores a concept's history as
 *   it creates the concept.
 *
 * Every piece and file passes the plan's limits as it arrives.
 */

import { RESERVED_NAMES } from "@librocat/core/format";
import {
  groupHistory,
  HISTORY_FILE,
  HISTORY_MAX_BYTES,
  HistoryError,
  historyLine,
  parseHistory,
} from "@librocat/core/history-file";
import { THESAURUS_ID } from "@librocat/core/library";
import { mimeOf } from "@librocat/core/sources";
import {
  BlobReader,
  BlobWriter,
  configure,
  type Entry,
  type FileEntry,
  TextReader,
  TextWriter,
  Uint8ArrayReader,
  Uint8ArrayWriter,
  ZipReader,
  ZipWriter,
} from "@zip.js/zip.js";
import { finishImport, type ImportResult, startImport } from "@/app/dashboard/library/actions";
import { finishUpload, startUpload } from "@/app/dashboard/sources/actions";

configure({ useWebWorkers: false });

/** The most text one piece holds: its zip stays under the server's 50 MB (convex/imports.ts). */
const PIECE_BYTES = 40 * 1024 * 1024;

const FILES = "_sources/files/";

export type Progress = (done: number, of: number) => void;

/** Send one piece's zip up, and write what it holds into the open library. */
async function sendPiece(zip: Blob): Promise<ImportResult> {
  const up = await startImport(zip.size);
  if (!up.url) throw new Error(up.error ?? "no upload URL");
  const res = await fetch(up.url, {
    method: "POST",
    headers: { "Content-Type": "application/zip" },
    body: zip,
  });
  if (!res.ok) throw new Error(`the upload failed (HTTP ${res.status})`);
  const { storageId } = (await res.json()) as { storageId: string };
  const done = await finishImport(storageId);
  if (!done.result) throw new Error(done.error ?? "the import failed");
  return done.result;
}

/** Attach one exported file under its old id; null when it went in. */
async function sendFile(
  entry: FileEntry,
  id: string,
  name: string,
  record: Record<string, unknown> | undefined,
): Promise<string | null> {
  const type = mimeOf(name, String((record?.file as { mime?: string })?.mime ?? ""));
  const blob = await entry.getData(new BlobWriter(type));
  const up = await startUpload({ name, type, size: blob.size });
  if (!up.url) return up.error ?? "no upload URL";
  const res = await fetch(up.url, {
    method: "POST",
    headers: { "Content-Type": up.type ?? type },
    body: blob,
  });
  if (!res.ok) return `the upload failed (HTTP ${res.status})`;
  const { storageId } = (await res.json()) as { storageId: string };
  const str = (x: unknown) => (typeof x === "string" && x ? x : undefined);
  const done = await finishUpload({
    storageId,
    name,
    id,
    title: str(record?.title),
    location: str(record?.location),
  });
  return done.error ?? null;
}

const isFile = (e: Entry): e is FileEntry => !e.directory;

/** A concept's id from its path in the bundle; null for anything else (the thesaurus too). */
export function conceptIdOf(rel: string): string | null {
  if (!rel.endsWith(".md") || rel.startsWith("_sources/")) return null;
  if (RESERVED_NAMES.has(rel.split("/").pop() ?? rel)) return null;
  const id = rel.slice(0, -".md".length);
  return id === THESAURUS_ID ? null : id;
}

/** What goes into a piece: a file of the bundle and its history's lines, or lines alone. */
export type PieceItem<E = FileEntry> = { entry?: E; lines: string[]; size: number };

const bytesOf = (lines: string[]) =>
  lines.reduce((n, l) => n + new TextEncoder().encode(l).length + 1, 0);

/** Items in pieces of at most `max` bytes, in order; an item bigger than that alone. Pure. */
export function piecesOf<T extends { size: number }>(items: T[], max: number): T[][] {
  const pieces: T[][] = [];
  let size = 0;
  for (const item of items) {
    const last = pieces.at(-1);
    if (!last || (size + item.size > max && last.length > 0)) {
      pieces.push([item]);
      size = item.size;
    } else {
      last.push(item);
      size += item.size;
    }
  }
  return pieces;
}

/**
 * history.jsonl, read and checked whole (@librocat/core/history-file), its
 * lines grouped as the pieces carry them: each concept's with it, the
 * requests about no concept here on their own.
 */
async function readHistory(entry: FileEntry, concepts: Set<string>) {
  if (entry.uncompressedSize > HISTORY_MAX_BYTES) {
    throw new Error(
      `${HISTORY_FILE} is over ${HISTORY_MAX_BYTES / 1024 / 1024} MB, librocat's most. Nothing was imported.`,
    );
  }
  const text = await entry.getData(new TextWriter());
  try {
    const parsed = parseHistory(text, { concepts });
    const { byConcept, others } = groupHistory(parsed, concepts);
    return {
      header: historyLine(parsed.header),
      byConcept: new Map(
        [...byConcept].map(([id, g]) => [id, [...g.revisions, ...g.requests].map(historyLine)]),
      ),
      others: others.map(historyLine),
    };
  } catch (err) {
    if (err instanceof HistoryError) throw new Error(`${err.message}. Nothing was imported.`);
    throw err;
  }
}

/** Import `file` into the library that's open. */
export async function importZip(file: File, progress?: Progress): Promise<ImportResult> {
  const reader = new ZipReader(new BlobReader(file));
  try {
    const entries = (await reader.getEntries())
      .filter(isFile)
      .filter((e) => !e.filename.startsWith("__MACOSX/") && !e.filename.endsWith(".DS_Store"));
    const root = entries.some((e) => e.filename.startsWith("okf/")) ? "okf/" : "";
    const inBundle = entries.filter((e) => e.filename.startsWith(root));
    const rel = (e: Entry) => e.filename.slice(root.length);
    // A file is in its own folder, `_sources/files/<id>/<name>`; beside the
    // folders, a file part's records (`part-<n>.json`) and notes.
    const files = inBundle.filter(
      (e) => rel(e).startsWith(FILES) && rel(e).slice(FILES.length).includes("/"),
    );
    const partRecords = inBundle.filter(
      (e) => rel(e).startsWith(FILES) && /^part-\d+\.json$/.test(rel(e).slice(FILES.length)),
    );
    const catalog = inBundle.find((e) => rel(e) === "_sources/sources.json");
    const historyEntry = entries.find((e) => e.filename === HISTORY_FILE);
    // The thesaurus first, so the concepts' tags meet their terms.
    const rest = inBundle
      .filter((e) => e !== catalog && e !== historyEntry && !rel(e).startsWith(FILES))
      .sort(
        (a, b) => Number(rel(b) === `${THESAURUS_ID}.md`) - Number(rel(a) === `${THESAURUS_ID}.md`),
      );
    const conceptOf = (e: Entry) => conceptIdOf(rel(e));
    // The history is checked whole before anything goes up: a file that breaks a rule
    // stops the import, so it never lands half.
    const history = historyEntry
      ? await readHistory(historyEntry, new Set(rest.map(conceptOf).filter((id) => id !== null)))
      : null;

    const catalogBytes = catalog ? await catalog.getData(new Uint8ArrayWriter()) : null;
    const records: Record<string, unknown>[] = [];
    for (const bytes of [
      catalogBytes,
      ...(await Promise.all(partRecords.map((e) => e.getData(new Uint8ArrayWriter())))),
    ]) {
      if (!bytes) continue;
      try {
        const parsed = JSON.parse(new TextDecoder().decode(bytes));
        if (Array.isArray(parsed)) records.push(...parsed);
      } catch {
        // importZip.ts reports a bad catalog; a file without its record keeps its name.
      }
    }

    // Pieces of the text, each with the catalog, so its sources keep their titles,
    // and each concept with its own history; the history's other requests last.
    const items: PieceItem[] = rest.map((e) => {
      const id = conceptOf(e);
      const lines = (id !== null && history?.byConcept.get(id)) || [];
      return { entry: e, lines, size: e.uncompressedSize + bytesOf(lines) };
    });
    for (const line of history?.others ?? []) items.push({ lines: [line], size: bytesOf([line]) });
    const pieces = piecesOf(items, PIECE_BYTES);
    const total: ImportResult = {
      concepts: 0,
      terms: 0,
      sources: 0,
      revisions: 0,
      requests: 0,
      failed: 0,
      failures: [],
    };
    const of = pieces.length + files.length;
    let done = 0;
    for (const piece of pieces) {
      const out = new ZipWriter(new BlobWriter("application/zip"));
      for (const { entry: e } of piece) {
        if (!e) continue;
        await out.add(
          `okf/${rel(e)}`,
          new Uint8ArrayReader(await e.getData(new Uint8ArrayWriter())),
        );
      }
      if (catalogBytes) {
        await out.add("okf/_sources/sources.json", new Uint8ArrayReader(catalogBytes));
      }
      if (history) {
        // The header in every piece: the first one, while the library is empty, may turn
        // on Approve changes (convex/imports.ts approvalsFromHistory).
        const lines = [history.header, ...piece.flatMap((i) => i.lines)];
        await out.add(HISTORY_FILE, new TextReader(lines.map((l) => `${l}\n`).join("")));
      }
      const r = await sendPiece(await out.close());
      total.concepts += r.concepts;
      total.terms += r.terms;
      total.sources += r.sources;
      total.revisions = (total.revisions ?? 0) + (r.revisions ?? 0);
      total.requests = (total.requests ?? 0) + (r.requests ?? 0);
      total.failed += r.failed;
      total.failures.push(...r.failures);
      progress?.(++done, of);
    }
    for (const e of files) {
      const [id = "", ...name] = rel(e).slice(FILES.length).split("/");
      const fileName = name.join("/");
      const error =
        id && fileName
          ? await sendFile(
              e,
              id,
              fileName,
              records.find((r) => r.id === id),
            ).catch((err: unknown) => (err instanceof Error ? err.message : String(err)))
          : "not a file Export made";
      if (error) {
        total.failed += 1;
        total.failures.push({ id: `source:${id}`, error });
      } else total.sources += 1;
      progress?.(++done, of);
    }
    total.failures = total.failures.slice(0, 5);
    return total;
  } finally {
    await reader.close();
  }
}
