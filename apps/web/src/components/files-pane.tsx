import { displayable, isUrl, previewKind } from "@librocat/core/sources";
import { Download, ExternalLink, Paperclip } from "lucide-react";
import { ConceptLink } from "@/components/concept-link";
import { CopyButton } from "@/components/copy-button";
import { CountOnce } from "@/components/counted";
import { DeleteSource } from "@/components/delete-source";
import { DoneToast } from "@/components/done-toast";
import { DownloadParts } from "@/components/download-parts";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, FileHead, Pane, PaneLine } from "@/components/explorer-pane";
import { byOf } from "@/components/folder-pane";
import { LocalDate, Stamp } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { RefreshWhile } from "@/components/refresh-while";
import { RowFile } from "@/components/row-document";
import { Fact, Facts } from "@/components/section";
import { SourcePreview } from "@/components/source-preview";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Details } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FILES, fileHref, filesHref, folderLabel, openHref } from "@/lib/explorer";
import { fileKindWords } from "@/lib/groups";
import { getFiles, getMe, type IndexCredits, originOf, readSource } from "@/lib/librocat";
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
  params: { after?: string; from?: string; error?: string; open?: string };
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
  const files: ListRow[] = (root ? [] : data.files).map((f) => ({
    expands: {
      open: openHref(base, f.id),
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
    cells: ["", size(f.bytes), <Stamp key="at" at={f.updatedAt} />, byOf(f)],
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
            params.open && files.some((f) => f.key === params.open)
              ? { key: params.open, content: <RowFile id={params.open} /> }
              : undefined
          }
        />
      )}
    </Pane>
  );
}

/**
 * Why Libro stopped reading a file (convex/model.ts spendFileCredit): with
 * pay-as-you-go on, only its cap or a missed payment stops it; otherwise the
 * file has reached half of the month's credits.
 */
function waitingWhy(credits: IndexCredits | null | undefined): string {
  if (credits?.pay_as_you_go_paused) {
    return "Pay-as-you-go waits for the last payment to go through (Billing): then Libro reads the rest.";
  }
  if (credits?.pay_as_you_go_capped) {
    return "Pay-as-you-go reached this month's cap: Libro reads the rest next month, or sooner if the cap is raised on Billing.";
  }
  return "Files can use half of this month's credits: Libro reads the rest when credits renew, or sooner with pay-as-you-go.";
}

/** What to tell an agent to draw concepts from a source. */
const derivePrompt = (title: string) =>
  `Read the source '${title}' in librocat and save what matters as concepts.`;

/**
 * A kept file alone in the pane, as a concept is: its title, one meta
 * line, what Libro has read of it, its preview or its text, and one quiet
 * "Details": where it came from and the concepts that cite it. Its
 * actions (open the page, download, delete) are on the pane's bar. One
 * counted call (convex/sources.ts read).
 */
export async function FileView({ id, part, done }: { id: string; part?: string; done?: string }) {
  const n = Number.parseInt(part ?? "1", 10) || 1;
  // The library's pay-as-you-go, for why a file waits (read once a request, with the session's).
  const [{ data, error }, { data: me }] = await Promise.all([
    readSource(id, n > 1 ? n : undefined),
    getMe(),
  ]);
  const top: Crumb = { label: "Files", href: FILES };
  if (!data) {
    return (
      <Pane crumbs={[top, { label: "File" }]}>
        {error?.includes("no kept source") ? (
          <PaneLine>This file isn't here any more.</PaneLine>
        ) : (
          <div className="pt-4">
            <ErrorAlert>{error ?? "This file couldn't be read."}</ErrorAlert>
          </div>
        )}
      </Pane>
    );
  }
  const src = data;
  const current = src.part;
  const cited = src.cited_concepts ?? [];
  const prompt = derivePrompt(src.title);
  // A connected agent draws the concepts unasked; the prompt is for when none is.
  const waiting = src.agent_connected === true;
  const fileSize = src.file ? size(src.file.bytes) : `${size(src.bytes)} of text`;

  const kind = previewKind(src.kind);
  // A PDF or a picture over one link's 16 MB only downloads, in parts.
  const tooBig = (kind === "pdf" || kind === "image") && Boolean(src.download_parts);
  const page = src.kind === "html" && src.location && isUrl(src.location) ? src.location : null;
  // Text in one part is the page's own, as a concept's body is: no box around it. A box
  // holds what is paged or pictured.
  const text =
    src.parts <= 1 && !src.media?.length && src.text ? (
      <div className="text-sm leading-relaxed break-words whitespace-pre-wrap">{src.text}</div>
    ) : (
      <Card>
        {src.parts > 1 && (
          <CardHeader>
            <CardTitle>{`Part ${current} of ${src.parts}`}</CardTitle>
            <CardAction>
              <div className="flex gap-2">
                {current > 1 && (
                  <ButtonLink
                    variant="outline"
                    size="sm"
                    href={fileHref(src.id, src.kind, current - 1)}
                    prefetch={false}
                  >
                    Previous
                  </ButtonLink>
                )}
                {current < src.parts && (
                  <ButtonLink
                    variant="outline"
                    size="sm"
                    href={fileHref(src.id, src.kind, current + 1)}
                    prefetch={false}
                  >
                    Next
                  </ButtonLink>
                )}
              </div>
            </CardAction>
          </CardHeader>
        )}
        <CardContent className="flex flex-col gap-4">
          {src.media?.map((m) =>
            m.download_url && displayable(m.mime) ? (
              // A picture by its file link (convex/files.ts), on another origin: shown, never run.
              // biome-ignore lint/performance/noImgElement: a stored file, not a site asset
              <img
                key={m.part}
                src={m.download_url}
                alt={src.title}
                className="max-h-128 rounded-lg border"
              />
            ) : (
              <p key={m.part} className="text-muted-foreground">
                {m.pages ? `Pages ${m.pages[0]} to ${m.pages[1]} of the PDF.` : `A ${m.mime} file.`}
              </p>
            ),
          )}
          {src.text ? (
            <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
              {src.text}
            </div>
          ) : (
            !src.media?.length && (
              <p className="text-muted-foreground">
                {src.status === "processing" ? "Reading it…" : "No text to show."}
              </p>
            )
          )}
        </CardContent>
      </Card>
    );

  // What it is and where it's cited: beside the text on a wide screen, under it otherwise.
  const facts = (stacked: boolean) => (
    <Facts stacked={stacked}>
      <Fact name="Kind">{fileKindWords(src.kind)}</Fact>
      <Fact name="Size">{fileSize}</Fact>
      <Fact name="From">{originOf(src).split(" · ").join(", ")}</Fact>
      {src.cited_by && (
        <Fact name="Cited by">
          {cited.length === 0 ? (
            waiting ? (
              "No concept yet. It's waiting for your agent, which saves what matters from it as concepts."
            ) : (
              <span className="flex flex-col items-start gap-2">
                <span>No concept yet. Tell your agent: “{prompt}”</span>
                <CopyButton value={prompt} text="Copy prompt" />
              </span>
            )
          ) : (
            cited.map((c, i) => (
              <span key={c.id}>
                {i > 0 && ", "}
                <ConceptLink id={c.id}>{c.title}</ConceptLink>
              </span>
            ))
          )}
        </Fact>
      )}
    </Facts>
  );

  // Formatted text is one view: its preview, or its paged text past one part.
  // A file the browser draws (a PDF, a picture, a sheet) also has its text.
  const view: "tabs" | "preview" | "text" = !src.previewable
    ? "text"
    : kind === "pdf" || kind === "image" || kind === "sheet"
      ? "tabs"
      : src.parts > 1
        ? "text"
        : "preview";
  const actions = (
    <>
      {page && (
        <ButtonLink href={page} variant="outline" size="sm" target="_blank" rel="noreferrer">
          <ExternalLink /> Open the page
        </ButtonLink>
      )}
      {src.download_url && (
        <ButtonLink href={src.download_url} variant="outline" size="sm" download>
          <Download /> Download
        </ButtonLink>
      )}
      {src.download_parts && (
        <DownloadParts
          parts={src.download_parts}
          name={src.file?.name ?? src.title}
          mime={src.file?.mime ?? "application/octet-stream"}
        />
      )}
      <DeleteSource id={src.id} />
    </>
  );
  // Prose (Markdown, a transcript) is the page's own text, as a concept's is; a box is
  // only for a preview of something that isn't prose (a PDF's pages, a picture, a sheet).
  const prose = kind === "markdown" || kind === "transcript";
  const preview = prose ? (
    <SourcePreview src={src} />
  ) : (
    <Card>
      <CardContent>
        <SourcePreview src={src} />
      </CardContent>
    </Card>
  );

  return (
    <Pane
      file
      crumbs={[
        top,
        { label: fileKindWords(src.kind), href: filesHref(src.kind) },
        { label: src.title },
      ]}
      actions={actions}
      aside={facts(true)}
      here={{ value: `file:${src.id}`, parent: `files/${src.kind}` }}
    >
      {/* Saved from Add's Save a link: said once, and counted. */}
      {done === "saved" && <CountOnce event="link_saved" />}
      <DoneToast messages={DONE} />
      {/* A file just attached is still being read: the page fills in when it's done. */}
      <RefreshWhile active={stillReading(src)} />
      <FileHead
        title={src.title}
        meta={
          <>
            {[...originOf(src).split(" · "), fileSize].join(", ")}. Added{" "}
            <LocalDate at={src.updated_at} />.
          </>
        }
      />
      <div className="flex min-w-0 flex-col gap-6 pb-6">
        {(src.note || "file_transfer" in src) && (
          <p className="max-w-reading text-sm text-muted-foreground">
            {src.note}
            {"file_transfer" in src && ` ${src.file_transfer}`}
          </p>
        )}
        {/* How far Libro has read a file you added (convex/fileCatalog.ts). */}
        {"libro" in src && src.libro && (
          <p className="max-w-reading text-sm text-muted-foreground">
            {src.libro.done
              ? "Libro read all of it. Concepts it likely changes are in Needs you."
              : src.libro.waiting
                ? `Libro has read ${src.libro.read} of its ${src.libro.total} parts. ${waitingWhy(me?.workspace?.indexCredits)}`
                : `Libro is reading it: ${src.libro.read} of ${src.libro.total} parts so far.`}
          </p>
        )}
        {view === "tabs" ? (
          // After Previous or Next, the part's text is what was asked for.
          <Tabs defaultValue={current > 1 ? "text" : "preview"} className="min-w-0">
            <TabsList variant="line">
              <TabsTrigger value="preview" variant="line">
                Preview
              </TabsTrigger>
              <TabsTrigger value="text" variant="line">
                Text
              </TabsTrigger>
            </TabsList>
            <TabsContent value="preview">{preview}</TabsContent>
            <TabsContent value="text">{text}</TabsContent>
          </Tabs>
        ) : (
          <div className="flex min-w-0 flex-col gap-2">
            {tooBig && (
              <p className="text-sm text-muted-foreground">
                Too big to preview here: download its parts.
              </p>
            )}
            {view === "preview" ? preview : text}
          </div>
        )}
        {/* Beside the text from `xl` up (the pane's aside); under it, closed, below that. */}
        <div className="xl:hidden print:hidden">
          <Details>{facts(false)}</Details>
        </div>
      </div>
    </Pane>
  );
}
