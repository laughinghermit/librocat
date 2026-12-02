import { CONCEPT_SOFT_LIMIT } from "@librocat/core/library";
import { Fragment } from "react";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { ConceptFacts, conceptPage, WAITS } from "@/components/concept-view";
import { CopyButton } from "@/components/copy-button";
import { ButtonLink } from "@/components/nav-button-link";
import { ProposedSwitch } from "@/components/proposed-switch";
import { RequestChange } from "@/components/request-change";
import { GridLink } from "@/components/ui/grid";
import { fileHref, partHref } from "@/lib/explorer";
import { conceptHref, getTree, originOf, readSource } from "@/lib/librocat";
import { itemHref } from "@/lib/need-words";
import { siteOrigin } from "@/lib/site-origin";
import { excerptOf } from "@/lib/small";

/**
 * A concept, open in its row (explorer-list.tsx), whole: a concept has no
 * page, it is read here. What waits on it, its body at the reading measure
 * (one over the soft limit scrolls in the row, with a line saying so),
 * what it's filed as and tied to with its versions, the change that waits
 * (Current | Proposed, decided here), and its quiet actions. One counted
 * call (the concept's page read).
 */
export async function RowDocument({ id }: { id: string }) {
  const [{ data, error }, tree] = await Promise.all([conceptPage(id), getTree()]);
  const concept = data?.concept;
  if (!data || !concept) {
    return (
      <p className="text-sm text-muted-foreground">
        {error ?? "This concept isn't here any more."}
      </p>
    );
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
          <div className="max-h-128 overflow-y-auto pr-2" tabIndex={0}>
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
  return (
    <div className="flex flex-col gap-4">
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
      {change ? (
        <ProposedSwitch id={id} request={change} part={partHref(change, waits?.id ?? change)}>
          {current}
        </ProposedSwitch>
      ) : (
        current
      )}
      <div className="max-w-measure">
        <ConceptFacts id={id} page={data} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton
          value={`${await siteOrigin()}${conceptHref(id)}`}
          text="Copy link"
          label="Link copied"
        />
        {role !== undefined && role !== "reader" && <RequestChange target={{ id }} />}
      </div>
    </div>
  );
}

/**
 * A kept file, open in its row: a preview. The beginning of its text (a
 * PDF or a picture shows on its page), where it came from and its size,
 * the concepts that cite it, and "Open file", to its page. One counted
 * call (the file's first part, as its own address reads it).
 */
export async function RowFile({ id }: { id: string }) {
  const { data: src, error } = await readSource(id);
  if (!src) {
    return (
      <p className="text-sm text-muted-foreground">
        {error?.includes("no kept source")
          ? "This file isn't here any more."
          : (error ?? "This file couldn't be read.")}
      </p>
    );
  }
  const text = (src.text ?? "").trim();
  const cut = excerptOf(text);
  const cited = src.cited_concepts ?? [];
  const href = fileHref(src.id, src.kind);
  const size = src.file ? src.file.bytes : src.bytes;
  return (
    <div className="flex flex-col gap-3">
      {text ? (
        <div
          className={`max-w-reading text-sm leading-relaxed break-words whitespace-pre-wrap${
            cut.length < text.length ? " mask-b-from-60%" : ""
          }`}
        >
          {cut}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {src.status === "processing" ? "Reading it…" : "It shows on its page."}
        </p>
      )}
      <dl className="flex max-w-reading flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <div className="flex min-w-0 gap-1.5">
          <dt className="shrink-0 font-medium">From</dt>
          <dd className="min-w-0 break-words">
            {[
              ...originOf(src).split(" · "),
              `${Math.max(1, Math.round(size / 1024)).toLocaleString("en-US")} KB`,
            ].join(", ")}
          </dd>
        </div>
        {src.cited_by && (
          <div className="flex min-w-0 gap-1.5">
            <dt className="shrink-0 font-medium">Cited by</dt>
            <dd className="min-w-0 break-words">
              {cited.length === 0
                ? "Not cited yet"
                : cited.map((c, i) => (
                    <Fragment key={c.id}>
                      {i > 0 && ", "}
                      <ConceptLink id={c.id}>{c.title}</ConceptLink>
                    </Fragment>
                  ))}
            </dd>
          </div>
        )}
      </dl>
      <div className="flex flex-wrap items-center gap-2">
        <ButtonLink href={href} size="sm" prefetch={false}>
          Open file
        </ButtonLink>
        <CopyButton value={`${await siteOrigin()}${href}`} text="Copy link" label="Link copied" />
      </div>
    </div>
  );
}
