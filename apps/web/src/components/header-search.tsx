"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type RefObject, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd, useShortcut } from "@/components/ui/shortcut";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { SEARCH, searchHref } from "@/lib/explorer";
import { LIBRARY } from "@/lib/hrefs";

/** Where the person was before the search's results: Escape goes back there. */
let before: string | null = null;

/**
 * The one search, at the end of the pane's header row: what's typed is
 * looked for when Enter is pressed, as words, in one call that costs no
 * credit; its results fill the explorer's pane at an address of their own
 * (`/dashboard/search?q=`). ⌘K or Ctrl K comes here from anywhere; Escape
 * clears it and returns to where the person was. Nothing is asked while
 * typing. On a phone it's a button that opens the field over the row.
 */
export function HeaderSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const searching = pathname === SEARCH;
  const asked = searching ? (params.get("q") ?? "") : "";
  const [text, setText] = useState(asked);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const wide = useRef<HTMLInputElement>(null);
  const narrow = useRef<HTMLInputElement>(null);
  useEffect(() => setText(asked), [asked]);
  useEffect(() => {
    if (!searching) before = `${pathname}${params.size ? `?${params}` : ""}`;
  }, [searching, pathname, params]);
  // A phone's field closes once it has taken the person to what it found.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new address only
  useEffect(() => setOpen(false), [pathname, asked]);
  useEffect(() => {
    if (open) narrow.current?.focus();
  }, [open]);
  useShortcut(
    "mod+k",
    () => {
      if (window.matchMedia("(min-width: 48rem)").matches) {
        wide.current?.focus();
        wide.current?.select();
      } else setOpen(true);
    },
    { description: "Search this library" },
  );
  const field = (input: RefObject<HTMLInputElement | null>, keys: boolean) => (
    <form
      className="min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        const q = text.trim();
        if (q) start(() => router.push(searchHref(q)));
      }}
    >
      <InputGroup>
        <InputGroupAddon>{pending ? <Spinner /> : <Search />}</InputGroupAddon>
        <InputGroupInput
          ref={input}
          type="search"
          name="q"
          value={text}
          maxLength={300}
          enterKeyHint="search"
          autoComplete="off"
          placeholder="Search this library"
          aria-label="Search this library"
          {...agentMark("library.search")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            setText("");
            setOpen(false);
            if (searching) start(() => router.push(before ?? LIBRARY));
            else input.current?.blur();
          }}
        />
        {keys && (
          <InputGroupAddon align="inline-end">
            <Kbd keys="mod+k" />
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  );
  return (
    <>
      <search className="flex w-48 min-w-0 max-md:hidden lg:w-64 xl:w-80">
        {field(wide, true)}
      </search>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Search this library"
        aria-expanded={open}
        className="md:hidden"
        {...agentMark("library.search")}
        onClick={() => setOpen(true)}
      >
        <Search />
      </Button>
      {open && (
        <search className="absolute inset-0 z-20 flex items-center gap-2 bg-background px-4 md:hidden">
          {field(narrow, false)}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close search"
            {...agentMark("library.search")}
            onClick={() => setOpen(false)}
          >
            <X />
          </Button>
        </search>
      )}
    </>
  );
}
