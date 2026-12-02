"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
  useTransition,
} from "react";
import { ask } from "@/app/dashboard/concepts/actions";
import { ConceptList } from "@/components/concept-list";
import { NavLink } from "@/components/ui/nav-link";
import { askedRows } from "@/lib/asking";
import { CONCEPTS, conceptHref } from "@/lib/hrefs";
import type { Asked } from "@/lib/librocat";
import { cn, entryLink, quiet } from "@/lib/utils";

/** The question Libro was last asked here, and what came back (null: it couldn't be asked). */
type Answered = { question: string; result: Asked | null };

type Asking = {
  answered: Answered | null;
  /** Libro is reading: the toolbar shows the wait. */
  pending: boolean;
  /** Ask `question`; `href` is the search's own address, which the answer then shows at. */
  run: (question: string, shelf: string | undefined, href: string) => void;
};

const AskContext = createContext<Asking>({ answered: null, pending: false, run: () => {} });

/**
 * Ask Libro, in Concepts' search (docs/design.md, "Ask Libro"): a question
 * typed there and entered goes to Libro in one counted call (one credit),
 * which brings the answer and the word matches both, so the screen asks
 * nothing else: the answer and its rows are drawn here, and the address
 * takes the search (`?q=`) with no request. Only Enter asks, never a
 * keystroke. The answer is kept here, not in the address: a refresh shows
 * the word search, and asking again is the person's choice. Libro couldn't
 * be asked at all: the word search runs instead.
 */
export function AskProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [pending, start] = useTransition();
  // The last question asked wins: an earlier one's answer, arriving late, is dropped.
  const latest = useRef(0);
  const run = useCallback(
    (question: string, shelf: string | undefined, href: string) => {
      const mine = ++latest.current;
      // The same question again, its answer still here: shown, with no call.
      if (answered?.question === question && answered.result) {
        window.history.pushState(null, "", href);
        return;
      }
      start(async () => {
        let result: Asked | null = null;
        try {
          result = await ask(question, shelf);
        } catch {
          // The word search stands in; the block says Libro couldn't be asked.
        }
        if (mine !== latest.current) return;
        setAnswered({ question, result });
        if (result) window.history.pushState(null, "", href);
        else router.push(href, { scroll: false });
      });
    },
    [answered, router],
  );
  return <AskContext.Provider value={{ answered, pending, run }}>{children}</AskContext.Provider>;
}

export const useAsk = () => useContext(AskContext);

/** What Libro brought for the search the address holds; none when it wasn't asked, or couldn't be. */
function useAsked(): Asked | null {
  const { answered } = useAsk();
  const q = useSearchParams().get("q") ?? "";
  return answered && answered.question === q ? answered.result : null;
}

/** A concept Libro names beside its answer: a quiet link that opens it. */
function Other({ id, title }: { id: string; title: string }) {
  return (
    <NavLink
      href={`${conceptHref(id)}?tab=concepts`}
      prefetch={false}
      className={cn(quiet, "underline underline-offset-4")}
    >
      {title}
    </NavLink>
  );
}

const others = (list: { id: string; title: string }[]) =>
  list.map((o, i) => (
    <span key={o.id}>
      {i > 0 && ", "}
      <Other id={o.id} title={o.title} />
    </span>
  ));

const line = "text-sm text-muted-foreground";

/**
 * Libro's answer to the question the search holds, set apart from the rows
 * under it on a quiet surface: the concept that answers (its title opens
 * it), the passage that does, quoted as the concept has it, and how sure
 * Libro is, with the next likeliest as quiet links. No answer: one line
 * says so, and that it's noted for an agent to fill. Libro not asked (no
 * credit left, or it couldn't be reached): one quiet line, and the word
 * matches stand.
 */
export function LibroAnswer() {
  const { answered } = useAsk();
  const q = useSearchParams().get("q") ?? "";
  if (!answered || answered.question !== q) return null;
  const r = answered.result;
  if (!r || r.fallback === "libro_unavailable") {
    return <p className={line}>Libro couldn't be asked just now. These are the word matches.</p>;
  }
  if (r.fallback === "no_credits") {
    return (
      <p className={line}>
        No Libro credits left this month, so these are the word matches.{" "}
        <NavLink
          href="/dashboard/billing"
          prefetch={false}
          className={cn(quiet, "underline underline-offset-4")}
        >
          Billing
        </NavLink>
      </p>
    );
  }
  if (r.fallback) {
    return <p className={line}>Libro didn't read this one. These are the word matches.</p>;
  }
  const a = r.answer;
  return (
    <section
      aria-labelledby="libro-answer"
      className="flex flex-col gap-2 rounded-lg bg-muted/40 p-4"
    >
      <h2 id="libro-answer" className="text-sm font-medium text-muted-foreground">
        Libro's answer
      </h2>
      {a ? (
        <div className="flex max-w-reading flex-col gap-2">
          <p className="type-entry">
            <NavLink
              href={`${conceptHref(a.id)}?tab=concepts`}
              prefetch={false}
              className={entryLink}
            >
              {a.title}
            </NavLink>
          </p>
          <blockquote className="line-clamp-6 border-l-2 pl-4 text-sm whitespace-pre-line">
            {a.passage}
          </blockquote>
          <p className={line}>
            {a.sure}
            {a.stale && " · past its review date"}
            {r.runners_up.length > 0 && <> · See also: {others(r.runners_up)}</>}
          </p>
        </div>
      ) : (
        <div className="flex max-w-reading flex-col gap-1">
          <p className="text-sm">Nothing answers this yet. It's noted for an agent to fill.</p>
          {r.maybe.length > 0 && <p className={line}>These may be close: {others(r.maybe)}</p>}
        </div>
      )}
    </section>
  );
}

/** What steps aside while Libro's rows show: Concepts' views, which a search has none of. */
export function UnlessAsked({ children }: { children: ReactNode }) {
  return useAsked() ? null : <>{children}</>;
}

/**
 * Concepts' rows: the screen's own (`children`), or, for a question Libro
 * was asked, the word matches its one call brought (the concept that
 * answers is in the block over them, so not a row again).
 */
export function AskedRows({ children }: { children: ReactNode }) {
  const asked = useAsked();
  const params = useSearchParams();
  if (!asked) return <>{children}</>;
  const rows = askedRows(asked.results, asked.answer?.id);
  if (rows.length === 0) return null;
  const kept = params.size > 0 ? `?${params}` : "";
  return (
    <ConceptList
      key={asked.question}
      items={rows.map((row) => ({ row, href: `${conceptHref(row.id)}${kept}` }))}
      listHref={`${CONCEPTS}${kept}`}
      more={null}
      offset={0}
    />
  );
}
