import { Paperclip } from "lucide-react";
import { CountOnce } from "@/components/counted";
import { DoneToast } from "@/components/done-toast";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { byOf } from "@/components/folder-pane";
import { Stamp } from "@/components/local-date";
import { RefreshWhile } from "@/components/refresh-while";
import { fileDetails } from "@/components/row-document";
import { Badge } from "@/components/ui/badge";
import { FILES, fileHref, filesHref, folderLabel } from "@/lib/explorer";
import { fileKindWords } from "@/lib/groups";
import { getFiles } from "@/lib/librocat";
import { fileKids } from "@/lib/tree-nodes";
import { formatBytes, stillReading } from "@/lib/utils";

const size = formatBytes;

/** What each kind of file is for, a kind folder's one line. */
const KIND_LINE: Record<string, string> = {
  md: "Markdown your agents can cite",
  txt: "Plain text your agents can cite",
  html: "Web pages saved to read later",
  pdf: "PDFs your agents can cite",
  docx: "Word documents, read as text",
  document: "Documents, read as text",
  sheet: "Spreadsheets, read as tables",
  slides: "Slides, read as text",
  transcript: "Transcripts of calls and meetings",
  image: "Pictures Libro has described",
  file: "Files kept as they are",
  other: "Files kept as they are",
};

/** One plain word or two for where a file stands, when it isn't simply ready. */
const STANDING: Record<string, string> = { processing: "Reading…", failed: "Couldn't read it" };

/** What a file's address did, from `?done=`. */
const DONE = { deleted: "File deleted", saved: "Link saved. Libro is reading it." };

/**
 * Files, a folder: its kinds first (PDFs, Pictures, …, when it has more
 * than one), then the files, newest first; a kind narrows to its own. One
 * counted call (convex/explorer.ts files).
 */
/** A kept file's origin in a few words: a web address's site, else the name as given. */
function fromOf(from: string): string {
  try {
    if (/^https?:\/\//.test(from)) return new URL(from).hostname;
  } catch {
    // Not an address after all.
  }
  return from;
}

export async function FilesPane({
  kind,
  params,
}: {
  kind?: string;
  params: { after?: string; from?: string; error?: string; open?: string; done?: string };
}) {
  const top: Crumb = { label: "Files", href: kind ? FILES : undefined };
  const { data, error } = await getFiles(kind, params.after);
  const crumbs: Crumb[] = kind ? [top, { label: fileKindWords(kind) }] : [top];
  if (!data) {
    return (
      <Pane crumbs={crumbs}>
        <div className="pt-4">
          <ErrorAlert>{error ?? "The files couldn't be read."}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const base = filesHref(kind);
  // The root is its kinds, as folders; a kind lists its files. Nothing is listed twice.
  const root = !kind && data.kinds.length > 0;
  const folders: ListRow[] = !root
    ? []
    : data.kinds.map((k) => ({
        key: `kind:${k.kind}`,
        href: filesHref(k.kind),
        id: k.kind,
        icon: "folder",
        name: k.label,
        label: folderLabel(k.label, k.count, "file"),
        line: KIND_LINE[k.kind] ?? "Files kept as they are",
        cells: [String(k.count), "", "", ""],
      }));
  // The file the address has open (`?open=`): read with the page. One past the list's
  // first screen (an old link, a citation) leads it, so its panel has a row.
  const open = kind && params.open ? await fileDetails(params.open) : null;
  const lead =
    open?.src && open.src.kind === kind && !data.files.some((f) => f.id === open.src?.id)
      ? [
          {
            id: open.src.id,
            kind: open.src.kind,
            title: open.src.title,
            from: open.src.file?.name ?? open.src.location,
            status: open.src.status ?? "ready",
            cited: open.src.cited_by?.length ?? 0,
            bytes: open.src.file?.bytes ?? open.src.bytes,
            updatedAt: open.src.updated_at,
          },
        ]
      : [];
  const files: ListRow[] = (root ? [] : [...lead, ...data.files]).map((f) => ({
    expands: {
      open: fileHref(f.id, f.kind),
      file: true,
      spot: { value: `file:${f.id}`, parent: `files/${f.kind}` },
    },
    key: f.id,
    href: fileHref(f.id, f.kind),
    id: f.id,
    icon: "file",
    name: f.title,
    // Where it came from under its title: a site's name, or its file's.
    ...(f.from ? { line: fromOf(f.from) } : {}),
    badge: STANDING[f.status] ? (
      <Badge variant="outline">{STANDING[f.status]}</Badge>
    ) : f.cited === 0 ? (
      <Badge variant="outline">Not cited yet</Badge>
    ) : undefined,
    cells: ["", size(f.bytes), <Stamp key="at" at={f.updatedAt} />, "by" in f ? byOf(f) : ""],
  }));
  const rows = [...folders, ...files];
  return (
    <Pane
      crumbs={crumbs}
      here={
        kind
          ? {
              // A row open by the address is the tree's selected file.
              ...(params.open ? { value: `file:${params.open}`, parent: `files/${kind}` } : {}),
              ...(params.after ? {} : { kids: fileKids(kind, data) }),
            }
          : undefined
      }
    >
      {/* Saved from Add's Save a link: said once, and counted. */}
      {params.done === "saved" && <CountOnce event="link_saved" />}
      <DoneToast messages={DONE} />
      {/* A file just attached is still being read: the list fills in when it's done. */}
      <RefreshWhile
        active={data.files.some((f) => stillReading({ status: f.status, updated_at: f.updatedAt }))}
      />
      {params.error && (
        <div className="pt-4">
          <ErrorAlert>{params.error}</ErrorAlert>
        </div>
      )}
      {rows.length === 0 ? (
        <PaneLine icon={<Paperclip />}>
          No files yet. Add one with Add, or drop it on your agent: what's kept here, your agents
          can cite.
        </PaneLine>
      ) : (
        <ExplorerList
          head={[
            { label: "Name" },
            // A kind's own columns: how many it holds (the root lists kinds alone).
            { label: "Items", kind: "count", phone: true },
            { label: "Size", kind: "size" },
            { label: "Added", kind: "date" },
            { label: "By", kind: "who" },
          ]}
          rows={rows}
          base={base}
          more={!root && data.cursor ? `${base}?after=${encodeURIComponent(data.cursor)}` : null}
          moreFrom="from"
          offset={params.after ? Math.max(0, Number(params.from) - 1 || 0) : 0}
          first={base}
          opened={
            params.open && open && files.some((f) => f.key === params.open)
              ? { key: params.open, panel: open.panel }
              : undefined
          }
        />
      )}
    </Pane>
  );
}
