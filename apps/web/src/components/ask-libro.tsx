"use client";

import { useSearchParams } from "next/navigation";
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
import { NavLink } from "@/components/ui/nav-link";
import { conceptHref } from "@/lib/hrefs";
import type { Asked } from "@/lib/librocat";
import { cn, entryLink, quiet } from "@/lib/utils";

/** The question Libro was last asked here, and what came back (null: it couldn't be asked). */
type Answered = { question: string; result: Asked | null };

type Asking = {
  answered: Answered | null;
  /** Libro is reading: the toolbar shows the wait. */
  pending: boolean;
  run: (question: string, shelf?: string) => void;
};

const AskContext = createContext<Asking>({ answered: null, pending: false, run: () => {} });

/**
 * Ask Libro, in Concepts' search (docs/design.md, "Ask Libro"): a question
 * typed there and entered goes to Libro (one counted call, one credit),
 * and its answer shows over the search's own results. Only Enter asks,
 * never a keystroke. The answer is kept here, not in the address: a
 * refresh shows the word results, and asking again is the person's choice.
 */
export function AskProvider({ children }: { children: ReactNode }) {
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [pending, start] = useTransition();
  // The last question asked wins: an earlier one's answer, arriving late, is dropped.
  const latest = useRef(0);
  const run = useCallback((question: string, shelf?: string) => {
    const mine = ++latest.current;
    start(async () => {
      let result: Asked | null = null;
      try {
        result = await ask(question, shelf);
      } catch {
        // The word results stand; the block says Libro couldn't be asked.
      }
      if (mine === latest.current) setAnswered({ question, result });
    });
  }, []);
  return <AskContext.Provider value={{ answered, pending, run }}>{children}</AskContext.Provider>;
}

export const useAsk = () => useContext(AskContext);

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

/**
 * Libro's answer to the question the search holds, over the word results:
 * the concept that answers (its title opens it), the passage that does,
 * quoted as the concept has it, and how sure Libro is, with the next
 * likeliest as quiet links. No answer: one line says so, and that it's
 * noted for an agent to fill. Libro not asked (no credit left, or it
 * couldn't be reached): one quiet line, and the word results stand.
 */
export function LibroAnswer() {
  const { answered } = useAsk();
  const q = useSearchParams().get("q") ?? "";
  if (!answered || answered.question !== q) return null;
  const r = answered.result;
  const line = "text-sm text-muted-foreground";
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
  if (!a) {
    return (
      <section aria-label="Libro's answer" className="flex max-w-reading flex-col gap-1">
        <p className="text-sm">Nothing answers this yet. It's noted for an agent to fill.</p>
        {r.maybe.length > 0 && <p className={line}>These may be close: {others(r.maybe)}</p>}
      </section>
    );
  }
  return (
    <section aria-label="Libro's answer" className="flex max-w-reading flex-col gap-2">
      <p className="type-entry">
        <NavLink href={`${conceptHref(a.id)}?tab=concepts`} prefetch={false} className={entryLink}>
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
    </section>
  );
}
