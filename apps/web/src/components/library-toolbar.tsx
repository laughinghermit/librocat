"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useTransition } from "react";
import { useTyped } from "@/components/library-tabs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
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
import { CONCEPTS } from "@/lib/hrefs";

/** The Library's filters, as its URL carries them. */
const KEYS = ["q", "type", "tag", "shelf", "sort"] as const;
type Key = (typeof KEYS)[number];

/** The pages a list keeps in the address; a new order starts each on its first. */
const PAGES = ["page", "fpage", "rpage", "after", "from"];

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
 * Concepts' search, and one Filter for the rest. Typing narrows the rows
 * already on the screen at once, asking nothing; Enter searches the whole
 * library (one request and one counted call), the list staying on screen
 * until the results arrive. The Filter holds the type and the order; a
 * filter in use shows under the search as a chip, one click from gone.
 */
export function ConceptsToolbar({ types }: { types: Record<string, number> }) {
  const router = useRouter();
  const params = useSearchParams();
  const { typed, setTyped } = useTyped();
  const [pending, start] = useTransition();
  const order = useOrder();
  const current = (key: Key) => params.get(key) ?? undefined;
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
    start(() => router.push(`${CONCEPTS}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };

  const type = current("type");
  const tag = current("tag");
  const shelf = current("shelf");
  // Two types; a concept filed before there were two counts as a Note.
  const decisions = types.Decision ?? 0;
  const notes = Object.entries(types)
    .filter(([t]) => t !== "Decision" && t !== "Thesaurus")
    .reduce((n, [, c]) => n + c, 0);
  const chips: InUse[] = [
    ...(type
      ? [
          {
            label: type === "Decision" ? "Decisions" : "Notes",
            clear: () => go({ type: undefined }),
          },
        ]
      : []),
    ...(tag ? [{ label: `Tag ${tag}`, clear: () => go({ tag: undefined }) }] : []),
    ...(shelf ? [{ label: `Shelf ${shelf}`, clear: () => go({ shelf: undefined }) }] : []),
    ...(order.oldest ? [{ label: "Oldest first", clear: () => order.setOldest(false) }] : []),
  ];

  return (
    <Toolbar chips={chips}>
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
      <FilterMenu pending={pending || order.pending}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Type</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={type ?? "all"}
            onValueChange={(v: unknown) => go({ type: v === "all" ? undefined : String(v) })}
          >
            <DropdownMenuRadioItem closeOnSelect value="all">
              All
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem closeOnSelect value="Note">
              Notes <Count n={notes} />
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem closeOnSelect value="Decision">
              Decisions <Count n={decisions} />
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {/* A search's results are by best match. */}
        {!q && (
          <>
            <DropdownMenuSeparator />
            <OrderGroup {...order} />
          </>
        )}
      </FilterMenu>
    </Toolbar>
  );
}

/** History's kinds of change, as its Filter offers them. */
export const CHANGE_KINDS = [
  { value: "create", label: "Created" },
  { value: "update", label: "Updated" },
  { value: "rename", label: "Renamed" },
  { value: "index", label: "Cataloged by Libro" },
  { value: "approved", label: "Approved changes" },
] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number]["value"];

/**
 * History's search, narrowing the changes on the page as you type (a
 * person, an agent, a concept), and its Filter: the kind of change, with
 * how many of each are here. Asks nothing.
 */
export function HistoryToolbar({
  kind,
  setKind,
  counts,
}: {
  kind?: ChangeKind;
  setKind: (kind: ChangeKind | undefined) => void;
  counts: Record<ChangeKind, number>;
}) {
  const { typed, setTyped } = useTyped();
  const picked = CHANGE_KINDS.find((k) => k.value === kind);
  return (
    <Toolbar chips={picked ? [{ label: picked.label, clear: () => setKind(undefined) }] : []}>
      <SearchBox value={typed} onChange={setTyped} placeholder="Search history" size="lg" />
      <FilterMenu pending={false}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Change</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={kind ?? "all"}
            onValueChange={(v: unknown) => setKind(v === "all" ? undefined : (v as ChangeKind))}
          >
            <DropdownMenuRadioItem closeOnSelect value="all">
              All
            </DropdownMenuRadioItem>
            {CHANGE_KINDS.map((k) => (
              <DropdownMenuRadioItem key={k.value} closeOnSelect value={k.value}>
                {k.label} <Count n={counts[k.value]} />
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </FilterMenu>
    </Toolbar>
  );
}

/**
 * A tab's toolbar with the rows on the page (Files, Needs you): its search
 * narrows them as you type, asking nothing, and the Filter holds the
 * order, in the same place as on Concepts, after the list's own `filters`
 * (Needs you's kinds), whose `chips` show in use as Concepts' do.
 */
export function OrderToolbar({
  placeholder,
  value,
  onChange,
  filters,
  chips = [],
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** The list's own groups in the Filter, before the order. */
  filters?: ReactNode;
  /** Those filters in use, each a chip that clears it. */
  chips?: InUse[];
}) {
  const order = useOrder();
  return (
    <Toolbar
      chips={[
        ...chips,
        ...(order.oldest ? [{ label: "Oldest first", clear: () => order.setOldest(false) }] : []),
      ]}
    >
      <SearchBox value={value} onChange={onChange} placeholder={placeholder} size="lg" />
      <FilterMenu pending={order.pending}>
        {filters && (
          <>
            {filters}
            <DropdownMenuSeparator />
          </>
        )}
        <OrderGroup {...order} />
      </FilterMenu>
    </Toolbar>
  );
}

/** A filter in use, as a chip that clears it. */
export type InUse = { label: string; clear: () => void };

/** The search and its Filter in one row; under it, the filters in use as chips. */
function Toolbar({ chips, children }: { chips: InUse[]; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">{children}</div>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <Button
              key={c.label}
              variant="secondary"
              size="sm"
              aria-label={`Clear ${c.label}`}
              onClick={c.clear}
            >
              {c.label}
              <X aria-hidden />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterMenu({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="lg" aria-label="Filter" />}>
        {pending ? <Spinner /> : <SlidersHorizontal />}
        <span className="hidden sm:inline">Filter</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function OrderGroup({
  oldest,
  setOldest,
}: {
  oldest: boolean;
  setOldest: (oldest: boolean) => void;
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>Order</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={oldest ? "oldest" : "newest"}
        onValueChange={(v: unknown) => setOldest(v === "oldest")}
      >
        <DropdownMenuRadioItem closeOnSelect value="newest">
          Newest first
        </DropdownMenuRadioItem>
        <DropdownMenuRadioItem closeOnSelect value="oldest">
          Oldest first
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}

function Count({ n }: { n: number }) {
  return (
    <span className="ml-auto text-muted-foreground tabular-nums">{n.toLocaleString("en-US")}</span>
  );
}

/** A filter's choice: its value, its word, and how many it would show. */
export type Choice = { value: string; label: string; count: number };

/**
 * A list's filter in the Filter menu (Needs you's kinds): All, then each
 * choice with its count. A choice with nothing to show is left out, unless
 * it's picked.
 */
export function ChoiceGroup({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: Choice[];
  value?: string;
  onPick: (value: string | undefined) => void;
}) {
  const shown = options.filter((o) => o.count > 0 || o.value === value);
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={value ?? "all"}
        onValueChange={(v: unknown) => onPick(v === "all" ? undefined : String(v))}
      >
        <DropdownMenuRadioItem closeOnSelect value="all">
          All
        </DropdownMenuRadioItem>
        {shown.map((o) => (
          <DropdownMenuRadioItem key={o.value} closeOnSelect value={o.value}>
            {o.label} <Count n={o.count} />
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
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
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label="Clear the search"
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
