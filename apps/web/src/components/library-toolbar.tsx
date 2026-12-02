"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useTransition } from "react";
import { useTyped } from "@/components/library-tabs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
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

export type { Option } from "@/lib/filters";

/** Concepts' filters, as its URL carries them (an old `type=` is read as a kind). */
const KEYS = ["q", "kind", "tag", "shelf", "sort"] as const;
type Key = (typeof KEYS)[number];

/** The pages and reads a list keeps in the address; a new order starts each on its first. */
const PAGES = ["page", "fpage", "rpage", "hpage", "after", "from", "hafter", "hfrom"];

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
 * A tab's Kind and Who as the address names them (`?kind=a,b&who=x`), for a
 * list whose rows are on the page (Files, Needs you, History): a change
 * rewrites the address in place, asking nothing, and starts the list on its
 * first page. The way back (return-to.ts) keeps the address, so the filters too.
 */
export function useSelection() {
  const sel = parseSelection(useSearchParams());
  const set = (next: Partial<Record<Facet, string[]>>) => {
    const here = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, "", withSelection(here, { ...sel, ...next }));
  };
  return {
    sel,
    toggle: (facet: Facet, value: string) => set({ [facet]: toggle(sel[facet], value) }),
    clear: () => set({ kind: [], who: [] }),
  };
}

/**
 * Concepts' search, and its Filter. Typing narrows the rows already on the
 * screen at once, asking nothing; Enter searches the whole library (one
 * request and one counted call), the list staying on screen until the
 * results arrive. The Filter holds the kind (Notes, Decisions: the server
 * filters by one type, so both are all) and the order; a tag or a shelf
 * from a link elsewhere shows in it, ticked, to untick.
 */
export function ConceptsToolbar({ types }: { types: Record<string, number> }) {
  const router = useRouter();
  const params = useSearchParams();
  const { typed, setTyped } = useTyped();
  const [pending, start] = useTransition();
  const current = (key: Key) =>
    key === "kind" ? conceptKinds(params).join(",") || undefined : (params.get(key) ?? undefined);
  const q = current("q") ?? "";
  // A search set elsewhere (Clear all, a link) is what the box shows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new search only
  useEffect(() => setTyped(q), [q]);

  /** The list with `changes` made, from its first page, with no concept open. */
  const go = (changes: Partial<Record<Key, string | undefined>>) => {
    const next = new URLSearchParams();
    for (const key of KEYS) {
      const value = key in changes ? changes[key] : current(key);
      if (value) next.set(key, value);
    }
    // Commas plain, as every tab's address has them (`kind=note,decision`).
    const query = next.toString().replace(/%2C/g, ",");
    start(() => router.push(`${CONCEPTS}${query ? `?${query}` : ""}`, { scroll: false }));
  };

  const kinds = conceptKinds(params);
  const tag = current("tag");
  const shelf = current("shelf");
  // Two types; a concept filed before there were two counts as a Note.
  const decisions = types.Decision ?? 0;
  const notes = Object.entries(types)
    .filter(([t]) => t !== "Decision" && t !== "Thesaurus")
    .reduce((n, [, c]) => n + c, 0);

  return (
    <LibraryToolbar
      search={
        <SearchBox
          value={typed}
          onChange={setTyped}
          onEnter={() => {
            if (typed.trim() !== q) go({ q: typed.trim() || undefined });
          }}
          onClear={() => q && go({ q: undefined })}
          placeholder="Search concepts"
          size="lg"
        />
      }
      kind={[
        { value: "note", label: "Notes", count: notes },
        { value: "decision", label: "Decisions", count: decisions },
      ]}
      picked={{ kind: kinds, who: [] }}
      onToggle={(_, v) => go({ kind: toggle(kinds, v).join(",") || undefined })}
      linked={[
        ...(tag ? [{ label: `Tag ${tag}`, clear: () => go({ tag: undefined }) }] : []),
        ...(shelf ? [{ label: `Shelf ${shelf}`, clear: () => go({ shelf: undefined }) }] : []),
      ]}
      onClear={() => go({ kind: undefined, tag: undefined, shelf: undefined })}
      // A search's results are by best match.
      order={!q}
      pending={pending}
    />
  );
}

/**
 * Every Library tab's toolbar, one shape: the search, and one Filter beside
 * it. The Filter's sections, in this order, each only where it applies:
 * Kind and Who (tick any: OR within a section, AND across, none ticked is
 * all), then the order; a section's option with nothing to show is left out
 * unless ticked. Ticking keeps the menu open and applies at once. The Filter
 * button carries how many are ticked, and Clear, at the menu's foot, unticks
 * them all (the order stays: it isn't a filter).
 */
export function LibraryToolbar({
  search,
  kind,
  who,
  picked,
  onToggle,
  onClear,
  linked = [],
  order = true,
  pending = false,
}: {
  search: ReactNode;
  /** The Kind section's options; none: no Kind on this tab. */
  kind?: Option[];
  /** The Who section's options; none: no Who on this tab. */
  who?: Option[];
  picked: Record<Facet, string[]>;
  onToggle: (facet: Facet, value: string) => void;
  onClear: () => void;
  /** Filters a link elsewhere set (Concepts' tag, shelf): ticked, unticking clears one. */
  linked?: { label: string; clear: () => void }[];
  /** Whether the order applies (not to a search's best matches). */
  order?: boolean;
  pending?: boolean;
}) {
  const sorting = useOrder();
  const count = picked.kind.length + picked.who.length + linked.length;
  // The sections present, a rule between each.
  const sections: ReactNode[] = [];
  const add = (key: string, section: ReactNode) => {
    if (sections.length > 0) sections.push(<DropdownMenuSeparator key={`${key}-rule`} />);
    sections.push(section);
  };
  if (linked.length > 0) {
    add(
      "linked",
      <DropdownMenuGroup key="linked">
        {linked.map((l) => (
          <DropdownMenuCheckboxItem
            key={l.label}
            value={l.label}
            label={l.label}
            checked
            onCheckedChange={() => l.clear()}
          >
            {l.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuGroup>,
    );
  }
  for (const [facet, label, options] of [
    ["kind", "Kind", kind],
    ["who", "Who", who],
  ] as const) {
    const shown = options ? shownOptions(options, picked[facet]) : [];
    if (shown.length === 0) continue;
    add(
      facet,
      <DropdownMenuGroup key={facet}>
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        {shown.map((o) => (
          <DropdownMenuCheckboxItem
            key={o.value}
            value={o.value}
            label={o.label}
            checked={picked[facet].some((p) => p.toLowerCase() === o.value.toLowerCase())}
            onCheckedChange={() => onToggle(facet, o.value)}
          >
            {o.label} <Count n={o.count} />
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuGroup>,
    );
  }
  if (order) {
    add(
      "order",
      <DropdownMenuGroup key="order">
        <DropdownMenuLabel>Order</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sorting.oldest ? "oldest" : "newest"}
          onValueChange={(v: unknown) => sorting.setOldest(v === "oldest")}
        >
          <DropdownMenuRadioItem value="newest">Newest first</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="oldest">Oldest first</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>,
    );
  }

  return (
    <div className="flex items-center gap-2">
      {search}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="lg"
              aria-label={count > 0 ? `Filter ${count}` : "Filter"}
              {...agentMark("library.filter")}
            />
          }
        >
          {pending || sorting.pending ? <Spinner /> : <SlidersHorizontal />}
          <span className="hidden sm:inline">Filter</span>
          {count > 0 && <span className="tabular-nums">{count}</span>}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" collisionPadding={16} className="min-w-52">
          {sections}
          {count > 0 && (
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
    <span aria-hidden className="ml-auto text-muted-foreground tabular-nums">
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
    <InputGroup className={size === "lg" ? "h-9 min-w-0 flex-1" : "min-w-48 flex-1"}>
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
