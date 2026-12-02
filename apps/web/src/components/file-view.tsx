import { isUrl } from "@librocat/core/sources";
import { notFound } from "next/navigation";
import { ConceptLink } from "@/components/concept-link";
import { CopyButton } from "@/components/copy-button";
import { CountOnce } from "@/components/counted";
import { DeleteSource } from "@/components/delete-source";
import { DoneToast } from "@/components/done-toast";
import { DownloadParts } from "@/components/download-parts";
import { ErrorAlert } from "@/components/error-alert";
import { type Crumb, FileHead, Pane } from "@/components/explorer-pane";
import { LocalDate } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { RefreshWhile } from "@/components/refresh-while";
import { Fact, Facts } from "@/components/section";
import { agentMark } from "@/lib/agent-policy";
import { counted, FILES, fileHref, filesHref } from "@/lib/explorer";
import { fileKindWords } from "@/lib/groups";
import { getMe, type IndexCredits, originOf, readSource } from "@/lib/librocat";
import { siteOrigin } from "@/lib/site-origin";
import { formatBytes, stillReading } from "@/lib/utils";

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

/** What a file's address did, from `?done=`. */
const DONE = { saved: "Link saved. Libro is reading it." };

/**
 * A kept file, the document in the explorer's pane (`/dashboard/files/<kind>/<id>`):
 * none of its text shows here, the browser shows it. In the reading column:
 * its name, one quiet line, how far Libro has read it, its ways out (Open
 * in browser: a saved page's own address, else the file in a tab of its
 * own by a file link with `?inline=1`, which convex/files.ts shows only
 * when it can't script, or the text held as plain text; Download; Copy
 * link), and the concepts that cite it. Its facts in the right side bar;
 * Delete in the header row. One counted call (convex/sources.ts read).
 */
export async function FileView({ id, done }: { id: string; done?: string }) {
  const [{ data: src, error }, { data: me }] = await Promise.all([readSource(id), getMe()]);
  const top: Crumb = { label: "Files", href: FILES };
  if (!src) {
    // No such file (an old link, a deleted one): the dashboard says so.
    if (!error || error.includes("no kept source")) notFound();
    return (
      <Pane file crumbs={[top, { label: "File" }]}>
        <div className="pt-4">
          <ErrorAlert>{error}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const cited = src.cited_concepts ?? [];
  const size = formatBytes(src.file ? src.file.bytes : src.bytes);
  const [kind, ...origin] = originOf(src).split(" · ");
  const from = origin.join(", ");
  const prompt = derivePrompt(src.title);
  const page = src.kind === "html" && src.location && isUrl(src.location) ? src.location : null;
  // The stored file in a tab of its own, else the text held. An office file only downloads.
  const mime = src.file?.mime ?? "";
  const shows =
    mime === "application/pdf" ||
    ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(mime) ||
    (mime.startsWith("text/") && !/html|xml|javascript|css/.test(mime));
  const browser =
    page ?? (src.download_url && shows ? `${src.download_url}?inline=1` : (src.text_url ?? null));
  const reading = stillReading(src);
  return (
    <Pane
      file
      crumbs={[
        top,
        { label: fileKindWords(src.kind), href: filesHref(src.kind) },
        { label: src.title },
      ]}
      // Its kind and name, which its address may not say: the tree lists it under its kind.
      here={{ value: `file:${src.id}`, parent: `files/${src.kind}`, name: src.title }}
      actions={<DeleteSource id={src.id} />}
      facts={
        <Facts stacked>
          <Fact name="Kind">{kind}</Fact>
          <Fact name="Size">{size}</Fact>
          {from && <Fact name="From">{from}</Fact>}
          <Fact name="Added">
            <LocalDate at={src.updated_at} />
          </Fact>
          {src.cited_by && (
            <Fact name="Cited by">
              {cited.length > 0 ? counted(cited.length, "concept") : "No concept yet"}
            </Fact>
          )}
        </Facts>
      }
    >
      {/* Saved from Add's Save a link: said once, and counted. */}
      {done === "saved" && <CountOnce event="link_saved" />}
      <DoneToast messages={DONE} />
      {/* A file just attached is still being read: the page fills in when it's done. */}
      <RefreshWhile active={reading} />
      <FileHead
        title={src.title}
        meta={
          <>
            {kind}, {size}. Added <LocalDate at={src.updated_at} />.
          </>
        }
      />
      <div className="flex flex-col gap-6 pb-6 text-sm">
        {(src.note || "file_transfer" in src) && (
          <p className="text-muted-foreground">
            {src.note}
            {"file_transfer" in src && ` ${src.file_transfer}`}
          </p>
        )}
        {/* How far Libro has read a file you added (convex/fileCatalog.ts). */}
        {reading ? (
          <p className="text-muted-foreground">Reading it…</p>
        ) : (
          "libro" in src &&
          src.libro && (
            <p className="text-muted-foreground">
              {src.libro.done
                ? "Libro read all of it. Concepts it likely changes are in Needs you."
                : src.libro.waiting
                  ? `Libro has read ${src.libro.read} of its ${src.libro.total} parts. ${waitingWhy(me?.workspace?.indexCredits)}`
                  : `Libro is reading it: ${src.libro.read} of ${src.libro.total} parts so far.`}
            </p>
          )
        )}
        <div className="flex flex-wrap items-center gap-2">
          {browser && (
            <ButtonLink
              href={browser}
              size="sm"
              target="_blank"
              rel="noopener noreferrer"
              prefetch={false}
              {...agentMark("file.download")}
            >
              Open in browser
            </ButtonLink>
          )}
          {src.download_url && (
            <ButtonLink
              href={src.download_url}
              variant="outline"
              size="sm"
              download
              prefetch={false}
              {...agentMark("file.download")}
            >
              Download
            </ButtonLink>
          )}
          {src.download_parts && (
            <DownloadParts
              parts={src.download_parts}
              name={src.file?.name ?? src.title}
              mime={src.file?.mime ?? "application/octet-stream"}
            />
          )}
          <CopyButton
            value={`${await siteOrigin()}${fileHref(src.id, src.kind)}`}
            text="Copy link"
            label="Link copied"
          />
        </div>
        {src.cited_by && (
          <section className="flex flex-col gap-2 border-t pt-6">
            <h2 className="type-heading">Cited by</h2>
            {cited.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {cited.map((c) => (
                  <li key={c.id}>
                    <ConceptLink id={c.id}>{c.title}</ConceptLink>
                  </li>
                ))}
              </ul>
            ) : src.agent_connected ? (
              <p className="text-muted-foreground">
                No concept yet. It's waiting for your agent, which saves what matters from it as
                concepts.
              </p>
            ) : (
              <div className="flex flex-col items-start gap-2 text-muted-foreground">
                <p>No concept yet. Tell your agent: “{prompt}”</p>
                <CopyButton value={prompt} text="Copy prompt" />
              </div>
            )}
          </section>
        )}
      </div>
    </Pane>
  );
}
