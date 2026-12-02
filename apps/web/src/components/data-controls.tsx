"use client";

import { Download, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import { deleteIndex } from "@/app/dashboard/actions";
import { exportParts } from "@/app/dashboard/library/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilePicker, useFilePicker } from "@/components/ui/file-input";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { count } from "@/lib/analytics";
import { type FilePart, partHref } from "@/lib/export-parts";
import { importZip } from "@/lib/import-zip";
import { toast } from "@/lib/toast";
import { formatBytes } from "@/lib/utils";

const size = formatBytes;

/** The two entry points' words, the same wherever they show (the Add menu, the library's menu, Settings). */
export const IMPORT_LIBRARY = "Import a library…";
export const EXPORT_LIBRARY = "Export this library";

/**
 * What an export offers, in parts: the library itself, then its attached
 * files about a gigabyte at a time (lib/export-parts.ts), so each
 * download finishes. The files' parts are read when the menu opens
 * (`load`), once.
 */
function useExport() {
  const [parts, setParts] = useState<FilePart[] | null>(null);
  const load = (open: boolean) => {
    if (!open || parts) return;
    void exportParts().then((r) => {
      if (r.error) toast.error(r.error);
      setParts(r.parts ?? []);
    });
  };
  const download = (href: string) => {
    count("index_exported");
    window.location.assign(href);
  };
  const items: ReactNode = (
    <>
      <DropdownMenuItem onClick={() => download(partHref())}>
        Library: concepts and text
      </DropdownMenuItem>
      {parts === null ? (
        <DropdownMenuItem disabled>
          <Spinner /> Finding files
        </DropdownMenuItem>
      ) : (
        parts.map((p, i) => (
          <DropdownMenuItem
            key={p.from}
            onClick={() => download(partHref({ ...p, n: i + 1, of: parts.length }))}
          >
            Files {i + 1} of {parts.length} ({plural(p.files, "file")}, {size(p.bytes)})
          </DropdownMenuItem>
        ))
      )}
    </>
  );
  return { load, items };
}

/**
 * Download the library as plain Markdown files (OKF zips), in parts
 * (useExport): Settings › Library › Your data.
 */
export function ExportButton() {
  const { load, items } = useExport();
  return (
    <DropdownMenu onOpenChange={load}>
      <DropdownMenuTrigger
        render={<Button variant="outline" size="sm" {...agentMark("data.export")} />}
      >
        <Download /> Export
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {items}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The same export from the library's own menu (library-switcher.tsx):
 * "Export this library", its parts beside it. Everyone who can open the
 * library can export it, as in Settings.
 */
export function ExportSubmenu() {
  const { load, items } = useExport();
  return (
    <DropdownMenuSub onOpenChange={load}>
      <DropdownMenuSubTrigger {...agentMark("library.export")}>
        <Download />
        {EXPORT_LIBRARY}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-56">{items}</DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Bring a library in from the zips Export made, its parts all at once (or
 * any OKF folder zipped): its concepts, tags, kept source text, attached
 * files, and the history of the concepts it adds. The browser reads each zip and sends it up a piece and a file at a
 * time (lib/import-zip.ts), into the library that's open. One
 * implementation for its two places: Settings › Library's Import
 * (ImportButton) and the Add menu's "Import a library…" (library-add.tsx).
 * `input` is the hidden picker to render; `open` opens it; `busy` says how
 * far the import is.
 */
export function useImport() {
  const router = useRouter();
  const picker = useFilePicker();
  const [busy, setBusy] = useState<string | null>(null);

  async function bringIn(files: File[]) {
    setBusy("Importing");
    const total = { concepts: 0, terms: 0, sources: 0, revisions: 0, requests: 0, failed: 0 };
    let firstFailure: { id: string; error: string } | undefined;
    for (const [i, file] of files.entries()) {
      const zip = files.length > 1 ? `zip ${i + 1} of ${files.length}, ` : "";
      try {
        const r = await importZip(file, (done, of) => setBusy(`Importing ${zip}${done} of ${of}`));
        total.concepts += r.concepts;
        total.terms += r.terms;
        total.sources += r.sources;
        total.revisions += r.revisions ?? 0;
        total.requests += r.requests ?? 0;
        total.failed += r.failed;
        firstFailure ??= r.failures[0];
      } catch (exc) {
        toast.error(`${file.name}: ${exc instanceof Error ? exc.message : String(exc)}`);
      }
    }
    const parts = [plural(total.concepts, "concept")];
    if (total.sources > 0) parts.push(plural(total.sources, "source"));
    if (total.terms > 0) parts.push(plural(total.terms, "tag term"));
    if (total.revisions > 0) parts.push(plural(total.revisions, "past version"));
    if (total.requests > 0) parts.push(plural(total.requests, "change request"));
    toast.success(`Imported ${parts.join(", ")}.`);
    if (firstFailure) {
      toast.error(
        `${plural(total.failed, "item")} weren't imported. ${firstFailure.id}: ${firstFailure.error}`,
      );
    }
    router.refresh();
    setBusy(null);
  }

  const input = (
    <FilePicker
      controller={picker}
      accept=".zip,application/zip"
      multiple
      onFiles={(files) => void bringIn(files)}
    />
  );
  return { input, open: () => picker.open(), busy };
}

/** Settings › Library › Your data's Import (useImport). */
export function ImportButton() {
  const { input, open, busy } = useImport();
  return (
    <>
      {input}
      <Button
        variant="outline"
        size="sm"
        disabled={!!busy}
        onClick={open}
        {...agentMark("data.import")}
      >
        {busy && <Spinner />}
        <Upload /> {busy ?? "Import"}
      </Button>
    </>
  );
}

/** Empty the library: every concept, link, and kept source, after asking. */
export function DeleteIndexButton() {
  return (
    <ConfirmButton
      control="library.empty"
      label="Empty library"
      title="Empty this library?"
      description="Every concept, link, and file in it goes, with no undo. The library and its plan stay. Export first to keep a copy."
      confirm="Empty the library"
      danger
      action={deleteIndex}
    />
  );
}
