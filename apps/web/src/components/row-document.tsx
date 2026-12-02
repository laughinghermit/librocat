import { CONCEPT_SOFT_LIMIT } from "@librocat/core/library";
import { isUrl } from "@librocat/core/sources";
import { Fragment } from "react";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { ConceptFacts, ConceptMeta, conceptPage, WAITS } from "@/components/concept-view";
import { CopyButton } from "@/components/copy-button";
import { DeleteSource } from "@/components/delete-source";
import type { Panel } from "@/components/detail-panel";
import { DownloadParts } from "@/components/download-parts";
import { LocalDate } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { ProposedSwitch } from "@/components/proposed-switch";
import { RequestChange } from "@/components/request-change";
import { Fact, Facts } from "@/components/section";
import { GridLink } from "@/components/ui/grid";
import { Separator } from "@/components/ui/separator";
import { agentMark } from "@/lib/agent-policy";
import { dirOf, fileHref, partHref } from "@/lib/explorer";
import {
  conceptHref,
  getMe,
  getTree,
  type IndexCredits,
  originOf,
  readSource,
} from "@/lib/librocat";
import { itemHref } from "@/lib/need-words";
import { siteOrigin } from "@/lib/site-origin";
import { formatBytes, stillReading } from "@/lib/utils";

/**
 * A concept, in the panel beside its list (detail-panel.tsx), whole: a concept has no
 * page, it is read here. What waits on it, its body at the reading measure
 * (one over the soft limit scrolls in the row, with a line saying so),
 * what it's filed as and tied to with its versions, the change that waits
 * (Current | Proposed, decided here), and its quiet actions. One counted
 * call (the concept's page read).
 */
export async function conceptPanel(id: string): Promise<Panel> {
  const [{ data, error }, tree] = await Promise.all([conceptPage(id), getTree()]);
  const concept = data?.concept;
  if (!data || !concept) {
    return {
      body: (
        <p className="text-sm text-muted-foreground">
          {error ?? "This concept isn't here any more."}
        </p>
      ),
    };
  }
  const role = tree.data?.role;
  const waits = data.proposals.find(
    (p) => p.route === "person" && (p.kind === "edit" || p.kind === "delete"),
  );
  const change = waits && "request" in waits && waits.request ? waits.request : null;
  const other = data.proposals.filter(
    (p) => p.route === "person" && p.kind !== "edit" && p.kind !== "delete",
  );
  const body = (concept.body ?? "").trim();
  const long = body.length > CONCEPT_SOFT_LIMIT;
  const current = (
    <div className="flex flex-col gap-3">
      {body ? (
        long ? (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region is reached by keyboard
          <div className="scroll-quiet max-h-128 overflow-y-auto pr-2" tabIndex={0}>
            <ConceptBody id={id} body={body} />
          </div>
        ) : (
          <ConceptBody id={id} body={body} />
        )
      ) : (
        <p className="text-sm text-muted-foreground">This concept is empty.</p>
      )}
      {long && (
        <p className="text-xs text-muted-foreground">
          Long concept: {body.length.toLocaleString("en-US")} characters. Ask your agent to split
          it.
        </p>
      )}
    </div>
  );
  const dir = dirOf(id);
  return {
    // Its gist, else where it is and who changed it last.
    description: concept.description || <ConceptMeta concept={concept} />,
    body: (
      <>
        {other.length > 0 && (
          <p className="text-sm">
            Needs you:{" "}
            {other.map((p, i) => (
              <Fragment key={p.id}>
                {i > 0 && ", "}
                <GridLink href={itemHref(p)}>{WAITS[p.kind] ?? "a decision"}</GridLink>
              </Fragment>
            ))}
            .
          </p>
        )}
        {concept.description && (
          <p className="text-xs text-muted-foreground">
            {dir || "Concepts"} · <ConceptMeta concept={concept} />
          </p>
        )}
        {change ? (
          <ProposedSwitch id={id} request={change} part={partHref(change, waits?.id ?? change)}>
            {current}
          </ProposedSwitch>
        ) : (
          current
        )}
        <Separator />
        <ConceptFacts id={id} page={data} />
      </>
    ),
    footer: (
      <>
        {role !== undefined && role !== "reader" && <RequestChange target={{ id }} />}
        <CopyButton
          value={`${await siteOrigin()}${conceptHref(id)}`}
          text="Copy link"
          label="Link copied"
        />
      </>
    ),
  };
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
 * A kept file, in the panel beside its list: a file has no page and none
 * of its text shows here, the browser shows it. What it is in one line,
 * how far Libro has read it, where it came from and the concepts that
 * cite it. Its footer: Open in browser (a saved page's own address; else
 * the file in a tab of its own, by a file link with `?inline=1`, which
 * convex/files.ts shows only when it can't script, or the text held as
 * plain text), Download, Copy link, Delete. One counted call
 * (convex/sources.ts read): the links and who cites it.
 */
export async function fileDetails(id: string) {
  const [{ data: src, error }, { data: me }] = await Promise.all([readSource(id), getMe()]);
  if (!src) {
    return {
      src: null,
      panel: {
        body: (
          <p className="text-sm text-muted-foreground">
            {error?.includes("no kept source")
              ? "This file isn't here any more."
              : (error ?? "This file couldn't be read.")}
          </p>
        ),
      } satisfies Panel,
    };
  }
  const cited = src.cited_concepts ?? [];
  const size = formatBytes(src.file ? src.file.bytes : src.bytes);
  const origin = originOf(src).split(" · ");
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
  const panel: Panel = {
    settling: reading,
    description: (
      <>
        {origin[0]}, {size}. Added <LocalDate at={src.updated_at} />.
      </>
    ),
    body: (
      <>
        {(src.note || "file_transfer" in src) && (
          <p className="text-sm text-muted-foreground">
            {src.note}
            {"file_transfer" in src && ` ${src.file_transfer}`}
          </p>
        )}
        {/* How far Libro has read a file you added (convex/fileCatalog.ts). */}
        {reading ? (
          <p className="text-sm text-muted-foreground">Reading it…</p>
        ) : (
          "libro" in src &&
          src.libro && (
            <p className="text-sm text-muted-foreground">
              {src.libro.done
                ? "Libro read all of it. Concepts it likely changes are in Needs you."
                : src.libro.waiting
                  ? `Libro has read ${src.libro.read} of its ${src.libro.total} parts. ${waitingWhy(me?.workspace?.indexCredits)}`
                  : `Libro is reading it: ${src.libro.read} of ${src.libro.total} parts so far.`}
            </p>
          )
        )}
        <Facts>
          {origin[1] && <Fact name="From">{origin.slice(1).join(", ")}</Fact>}
          {src.cited_by && (
            <Fact name="Cited by">
              {cited.length > 0 ? (
                cited.map((c, i) => (
                  <Fragment key={c.id}>
                    {i > 0 && ", "}
                    <ConceptLink id={c.id}>{c.title}</ConceptLink>
                  </Fragment>
                ))
              ) : src.agent_connected ? (
                "No concept yet. It's waiting for your agent, which saves what matters from it as concepts."
              ) : (
                <span className="flex flex-col items-start gap-2">
                  <span>No concept yet. Tell your agent: “{prompt}”</span>
                  <CopyButton value={prompt} text="Copy prompt" />
                </span>
              )}
            </Fact>
          )}
        </Facts>
      </>
    ),
    footer: (
      <>
        <span className="mr-auto flex">
          <DeleteSource id={src.id} />
        </span>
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
      </>
    ),
  };
  return { src, panel };
}

/** A kept file's panel alone (the row's press: open-actions.tsx). */
export const filePanel = async (id: string): Promise<Panel> => (await fileDetails(id)).panel;
