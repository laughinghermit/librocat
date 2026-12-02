"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useTransition } from "react";
import { useAsk } from "@/components/ask-libro";
import { DateFields, DateMenu } from "@/components/date-filter";
import { useTyped } from "@/components/library-tabs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { isQuestion } from "@/lib/asking";
import { type DatePick, dateQuery, dateWords, parseDate } from "@/lib/dates";
import {
  conceptKinds,
  type Facet,
  type Option,
  parseSelection,
  shownOptions,
  toggle,
  withSelection,
} from "@/lib/filters";
import { CONCEPTS } from "@/lib/hrefs";
import { shelfName } from "@/lib/shelves";

export type { Option } from "@/lib/filters";

/** Concepts' address: its search, its filters, the shelf open, the view and the order. */
const KEYS = ["q", "kind", "tag", "who", "shelf", "view", "sort"] as const;
type Key = (typeof KEYS)[number];

/** The pages and reads a list keeps in the address; a new order starts each on its first. */
const PAGES = ["page", "fpage", "rpage", "hpage", "spage", "after", "from", "hafter", "hfrom"];

/**
 * The order, newest or oldest first, for every list on the screen (one
 * read sorts them all): the address keeps it (`?sort=oldest`), and a new
 * order starts each list on its first page, one request.
 */
function useOrder() {
  const router = useRouter();
  const oldest = useSearchParams().get("sort") === "oldest";
  const [pending, start] = useTransition();
  const setOldest = (next: boolean) => {
    if (next === oldest) return;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("sort", "oldest");
    else url.searchParams.delete("sort");
    for (const p of PAGES) url.searchParams.delete(p);
    start(() => router.push(`${url.pathname}${url.search}`, { scroll: false }));
  };
  return { oldest, setOldest, pending };
}

/**
 * A tab's Kind, Who and Date as the address names them
 * (`?kind=a,b&who=x&when=week`), for a list whose rows are on the page
 * (Files, Needs you, History): a change rewrites the address in place,
 * asking nothing, and starts the list on its first page. The way back
 * (return-to.ts) keeps the address, so the filters too.
 */
export function useSelection() {
  const sel = parseSelection(useSearchParams());
  const set = (next: Partial<typeof sel>) => {
    const here = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, "", withSelection(here, { ...sel, ...next }));
  };
  return {
    sel,
    toggle: (facet: Facet, value: string) => set({ [facet]: toggle(sel[facet], value) }),
    setDate: (date: DatePick | null) => set({ date }),
    clear: () => set({ kind: [], who: [], shelf: [], date: null }),
  };
}

/**
 * Concepts' search, and its Filter. Typing narrows the rows already on the
 * screen at once, asking nothing; Enter searches the whole library, or the
 * shelf that's open (one request and one counted call), the list staying
 * on screen until the results arrive. What reads as a question
 * (lib/asking.ts) is asked of Libro instead, whose answer shows over the
 * word matches the same call brings (ask-libro.tsx): one field, no switch. The Filter holds the Type (Notes,
 * Decisions: the server filters by one type, so both are all), the Subject
 * (the library's most used tags; one), Who wrote it (one), the Date and
 * the order, each a request. A search inside a shelf says so on a chip
 * ("in deploys"), which widens it to the library.
 */
export function ConceptsToolbar({
  types,
  tags,
  people,
  shelved = false,
}: {
  types: Record<string, number>;
  /** The library's tags, each with how many concepts carry it. */
  tags: Record<string, number>;
  /** Who writes here, for Who: `author` is what the address and the server take. */
  people: { author: string; name: string }[];
  /** Whether Concepts has its two views: a filter then lists Recent's rows, and says so. */
  shelved?: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { typed, setTyped } = useTyped();
  const asking = useAsk();
  const [pending, start] = useTransition();
  const current = (key: Key) =>
    key === "kind" ? conceptKinds(params).join(",") || undefined : (params.get(key) ?? undefined);
  const q = current("q") ?? "";
  const date = parseDate((key) => params.get(key));
  // A search set elsewhere (Clear all, a link) is what the box shows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new search only
  useEffect(() => setTyped(q), [q]);

  type Changes = Partial<Record<Key, string | undefined>> & { date?: DatePick | null };
  /** The list's address with `changes` made, from its first page, with no concept open. */
  const hrefOf = (changes: Changes) => {
    const next = new URLSearchParams();
    for (const key of KEYS) {
      const value = key in changes ? changes[key] : current(key);
      if (value) next.set(key, value);
    }
    const when = dateQuery("date" in changes ? (changes.date ?? null) : date);
    // A filter narrows concepts, not shelves: from the shelves it lists Recent's.
    if (
      shelved &&
      !next.get("shelf") &&
      (when || next.get("kind") || next.get("tag") || next.get("who"))
    ) {
      next.set("view", "recent");
    }
    // Commas plain, as every tab's address has them (`kind=note,decision`).
    const query = [next.toString().replace(/%2C/g, ","), when].filter(Boolean).join("&");
    return `${CONCEPTS}${query ? `?${query}` : ""}`;
  };
  const go = (changes: Changes) => start(() => router.push(hrefOf(changes), { scroll: false }));

  const kinds = conceptKinds(params);
  const tag = current("tag");
  const who = current("who");
  const shelf = current("shelf");
  // Two types; a concept filed before there were two counts as a Note.
  const decisions = types.Decision ?? 0;
  const notes = Object.entries(types)
    .filter(([t]) => t !== "Decision" && t !== "Thesaurus")
    .reduce((n, [, c]) => n + c, 0);
  // The dozen most used tags, and the one a link elsewhere picked.
  const subjects = Object.entries(tags)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, SUBJECTS)
    .map(([value, count]) => ({ value, label: value, count }));
  if (tag && !subjects.some((s) => s.value === tag)) {
    subjects.push({ value: tag, label: tag, count: tags[tag] ?? 0 });
  }
  const authors = people.map((p) => ({ value: p.author, label: p.name }));
  if (who && !authors.some((a) => a.value === who)) authors.push({ value: who, label: who });

  return (
    <LibraryToolbar
      search={
        <SearchBox
          value={typed}
          onChange={setTyped}
          onEnter={() => {
            const text = typed.trim();
            // A question goes to Libro (a credit), on Enter only: its one
            // call brings the word matches too, so no search runs beside it.
            if (isQuestion(text)) {
              if (text !== q || asking.answered?.question !== text) {
                asking.run(text, shelf, hrefOf({ q: text }));
              }
              return;
            }
            if (text !== q) go({ q: text || undefined });
          }}
          onClear={() => q && go({ q: undefined })}
          placeholder="Search or ask Libro"
          size="lg"
        />
      }
      facets={[
        {
          key: "kind",
          label: "Type",
          options: [
            { value: "note", label: "Notes", count: notes },
            { value: "decision", label: "Decisions", count: decisions },
          ],
          picked: kinds,
          onToggle: (v) => go({ kind: toggle(kinds, v).join(",") || undefined }),
        },
        {
          key: "tag",
          label: "Subject",
          options: subjects,
          picked: tag ? [tag] : [],
          onToggle: (v) => go({ tag: v === tag ? undefined : v }),
        },
        {
          key: "who",
          label: "Who",
          options: authors,
          picked: who ? [who] : [],
          onToggle: (v) => go({ who: v === who ? undefined : v }),
        },
      ]}
      date={date}
      onDate={(next) => go({ date: next })}
      scope={
        shelf && q
          ? [
              {
                key: "shelf",
                label: `in ${shelfName(shelf)}`,
                remove: () => go({ shelf: undefined }),
              },
            ]
          : []
      }
      onClear={() => go({ kind: undefined, tag: undefined, who: undefined, date: null })}
      // A search's results are by best match.
      order={!q}
      pending={pending || asking.pending}
    />
  );
}

/** The tags Subject offers: the library's most used. */
const SUBJECTS = 12;

/** One section of the Filter: its word, what it offers, what's ticked. */
export type FacetMenu = {
  key: string;
  /** "Type", "Kind", "Subject", "Who", "Action". */
  label: string;
  options: Option[];
  picked: string[];
  onToggle: (value: string) => void;
};

/** A choice in force, beside the Filter button: its words, and how it's taken off. */
export type Chip = { key: string; label: string; remove: () => void };

/**
 * Every Library tab's toolbar, one shape: the search, the choices in force
 * as small chips (press one to take it off), and one Filter. The Filter is
 * a short menu of the tab's sections, each opening its choices beside it:
 * what the rows are (Type, Kind or Action), Subject, Who, Date, Order.
 * Ticks are OR within a section and AND across; none ticked is all; a
 * section with one choice or none is left out. Ticking applies at once and
 * keeps the menu open. Clear, at the menu's foot, takes every chip off (the
 * order stays: it isn't a filter). On a phone the chips take the line
 * under the search.
 */
export function LibraryToolbar({
  search,
  facets,
  date,
  onDate,
  onClear,
  scope = [],
  order = true,
  pending = false,
}: {
  search: ReactNode;
  facets: FacetMenu[];
  date: DatePick | null;
  onDate: (pick: DatePick | null) => void;
  onClear: () => void;
  /** What narrows the search itself (a shelf): a chip, not a section. */
  scope?: Chip[];
  /** Whether the order applies (not to a search's best matches). */
  order?: boolean;
  pending?: boolean;
}) {
  const sorting = useOrder();
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const chips: Chip[] = [
    ...scope,
    ...facets.flatMap((f) =>
      f.picked.map((p) => ({
        key: `${f.key}:${p}`,
        label: f.options.find((o) => same(o.value, p))?.label ?? p,
        remove: () => f.onToggle(p),
      })),
    ),
    ...(date && date.when !== "custom"
      ? [{ key: "date", label: dateWords(date), remove: () => onDate(null) }]
      : []),
  ];
  const filtered = chips.length - scope.length + (date?.when === "custom" ? 1 : 0);
  // A section is worth a line when it offers a choice, or holds a tick to take off.
  const sections = facets
    .map((f) => ({ ...f, shown: shownOptions(f.options, f.picked) }))
    .filter((f) => f.shown.length > 1 || f.picked.length > 0);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {search}
      {(chips.length > 0 || date?.when === "custom") && (
        <div className="flex flex-wrap items-center gap-2 max-sm:order-last max-sm:basis-full">
          {chips.map((c) => (
            <Button
              key={c.key}
              variant="secondary"
              size="sm"
              aria-label={`${c.label}, remove`}
              onClick={c.remove}
              {...agentMark("library.chip")}
            >
              {c.label}
              <X data-icon="inline-end" />
            </Button>
          ))}
          {date?.when === "custom" && <DateFields pick={date} onPick={onDate} />}
        </div>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="lg"
              aria-label="Filter"
              {...agentMark("library.filter")}
            />
          }
        >
          {pending || sorting.pending ? <Spinner /> : <SlidersHorizontal />}
          <span className="hidden sm:inline">Filter</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" collisionPadding={16} className="w-auto min-w-40">
          {sections.map((f) => (
            <DropdownMenuSub key={f.key}>
              <DropdownMenuSubTrigger {...agentMark("library.filter")}>
                {f.label}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="min-w-44">
                {f.shown.map((o) => (
                  <DropdownMenuCheckboxItem
                    key={o.value}
                    value={o.value}
                    label={o.label}
                    checked={f.picked.some((p) => same(p, o.value))}
                    onCheckedChange={() => f.onToggle(o.value)}
                  >
                    {o.label}
                    {o.count !== undefined && <Count n={o.count} />}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ))}
          <DateMenu pick={date} onPick={onDate} />
          {order && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger {...agentMark("library.filter")}>
                Order
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={sorting.oldest ? "oldest" : "newest"}
                  onValueChange={(v: unknown) => sorting.setOldest(v === "oldest")}
                >
                  <DropdownMenuRadioItem value="newest">Newest first</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="oldest">Oldest first</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {filtered > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onClear}>Clear</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** An option's count, beside its word: seen, not part of its name. */
function Count({ n }: { n: number }) {
  return (
    <span aria-hidden className="ml-auto pl-4 text-muted-foreground tabular-nums">
      {n.toLocaleString("en-US")}
    </span>
  );
}

/**
 * A list's search box: it filters as you type a list already on the page,
 * or, with `onEnter`, runs a search that asks the server.
 */
export function SearchBox({
  value,
  onChange,
  onEnter,
  onClear,
  placeholder,
  size,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Enter (a phone keyboard's Search key): run the search. */
  onEnter?: () => void;
  /** The X: after the box is emptied, for a search that has run. */
  onClear?: () => void;
  placeholder: string;
  /** `lg`: a Library tab's, the first thing under the tabs. */
  size?: "lg";
}) {
  return (
    <InputGroup className={size === "lg" ? "h-9 min-w-40 flex-1" : "min-w-48 flex-1"}>
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onEnter?.();
        }}
        enterKeyHint={onEnter ? "search" : undefined}
        placeholder={placeholder}
        aria-label={placeholder}
        {...agentMark("library.search")}
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label="Clear the search"
            {...agentMark("library.search")}
            onClick={() => {
              onChange("");
              onClear?.();
            }}
          >
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

/** Whether every word of `query` is in `text`, ignoring case. */
export const matchesWords = (text: string, query: string) => {
  const hay = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
};
