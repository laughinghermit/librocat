"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useTransition } from "react";
import { type LibraryShow, useLibraryView } from "@/components/library-tabs";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** The Library's filters, as its URL carries them. */
const KEYS = ["q", "type", "tag", "shelf", "sort"] as const;
type Key = (typeof KEYS)[number];

/** The main screen's list: one address for it, however the screen was reached. */
export const LIBRARY = "/dashboard";

/**
 * The main screen's search, and one Filter for the rest. Typing narrows the
 * rows already on the screen at once, asking nothing; Enter searches the
 * whole library (one request and one counted call), the list staying on
 * screen until the results arrive. The Filter holds what the list shows
 * (concepts or files), the type, and the order; a filter in use shows
 * under the search as a chip, one click from gone.
 */
export function LibraryToolbar({
  types,
  counts,
}: {
  types: Record<string, number>;
  counts: { concepts: number; files: number };
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { show, setShow, typed, setTyped } = useLibraryView();
  const [pending, start] = useTransition();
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
    // A search is of concepts; any other filter keeps the view on screen.
    next.set("tab", "q" in changes ? "concepts" : show);
    start(() => router.push(`${LIBRARY}?${next}`, { scroll: false }));
  };

  const type = current("type");
  const tag = current("tag");
  const shelf = current("shelf");
  const oldest = current("sort") === "oldest";
  // Two types; a concept filed before there were two counts as a Note.
  const decisions = types.Decision ?? 0;
  const notes = Object.entries(types)
    .filter(([t]) => t !== "Decision" && t !== "Thesaurus")
    .reduce((n, [, c]) => n + c, 0);
  const chips: { label: string; clear: () => void }[] = [
    ...(show === "files" ? [{ label: "Files", clear: () => setShow("concepts") }] : []),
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
    ...(oldest ? [{ label: "Oldest first", clear: () => go({ sort: undefined }) }] : []),
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <SearchBox
          value={typed}
          onChange={setTyped}
          onEnter={() => {
            setShow("concepts");
            if (typed.trim() !== q) go({ q: typed.trim() || undefined });
          }}
          onClear={() => q && go({ q: undefined })}
          placeholder="Search your library"
          size="lg"
        />
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="lg" aria-label="Filter" />}>
            {pending ? <Spinner /> : <SlidersHorizontal />}
            <span className="hidden sm:inline">Filter</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Show</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={show}
                onValueChange={(v: unknown) => setShow(v as LibraryShow)}
              >
                <DropdownMenuRadioItem closeOnSelect value="concepts">
                  Concepts <Count n={counts.concepts} />
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem closeOnSelect value="files">
                  Files <Count n={counts.files} />
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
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
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Order</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={oldest ? "oldest" : "newest"}
                    onValueChange={(v: unknown) =>
                      go({ sort: v === "oldest" ? "oldest" : undefined })
                    }
                  >
                    <DropdownMenuRadioItem closeOnSelect value="newest">
                      Newest first
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem closeOnSelect value="oldest">
                      Oldest first
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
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

function Count({ n }: { n: number }) {
  return (
    <span className="ml-auto text-muted-foreground tabular-nums">{n.toLocaleString("en-US")}</span>
  );
}

/** A filter's choice: its value, its word, and how many it would show. */
export type Chip = { value: string; label: string; count: number };

/**
 * A list's filter (Needs you's groups): a few chips with counts. None
 * picked shows everything; a click picks one, and a second click on it
 * clears it. A chip with nothing to show is left out, unless it's picked.
 */
export function FilterChips({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: Chip[];
  value?: string;
  onPick: (value: string | undefined) => void;
}) {
  const shown = options.filter((o) => o.count > 0 || o.value === value);
  if (shown.length === 0) return null;
  return (
    <ToggleGroup
      variant="outline"
      aria-label={label}
      value={value ? [value] : []}
      onValueChange={(v: string[]) => onPick(v[0])}
    >
      {shown.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value}>
          {o.label}
          <span className="text-muted-foreground tabular-nums">{o.count}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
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
  /** `lg`: the main screen's, the first thing on it. */
  size?: "lg";
}) {
  return (
    <InputGroup className={size === "lg" ? "h-10 min-w-0 flex-1" : "min-w-48 flex-1"}>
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
