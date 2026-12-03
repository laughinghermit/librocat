"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useReportPending } from "@/components/ui/nav-progress";
import { SearchBar, SearchField, SearchModeToggle } from "@/components/ui/search-bar";
import { Kbd, useShortcut, useShortcutHint } from "@/components/ui/shortcut";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import {
  type EntryMode,
  entryHref,
  escapeOf,
  PLACEHOLDER,
  READY,
  readyOpen,
} from "@/lib/ask-entry";
import { SEARCH } from "@/lib/explorer";

/**
 * The header row's search, a librarian at the desk: one field and, right
 * beside it, Ask Libro. The field searches by word (free): Enter opens the
 * results in the pane, and nothing is called while typing. Ask Libro,
 * pressed, makes the next Enter a question for Libro (one credit), its
 * answer over the same results; the empty field then offers the ready
 * questions. The mode goes back to Search after asking and on any move, so
 * no credit is spent by accident, and it's never guessed from the words.
 * Ctrl or ⌘ K focuses the field; Escape clears it, then leaves it. On a
 * phone a search button opens the pair across the header row.
 */
export function HeaderSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // On the results screen the field holds what was searched or asked.
  const shown = pathname === SEARCH ? (params.get("q") ?? "") : "";
  const [text, setText] = useState(shown);
  const [mode, setMode] = useState<EntryMode>("search");
  const [open, setOpen] = useState(false);
  /** A phone's field, open across the header row. */
  const [wide, setWide] = useState(false);
  const [pending, start] = useTransition();
  // A word search is a move: the pane's progress line says so. Asking Libro is longer work:
  // the field itself says Libro is thinking, and the line stays out of it.
  const [asking, setAsking] = useState(false);
  useReportPending(pending && !asking);
  const input = useRef<HTMLInputElement>(null);
  const libro = mode === "libro";
  // The mode in force now: the list's own open/close can arrive in the same step as a press
  // of Ask Libro (the field takes focus), before this render's `mode` has changed.
  const now = useRef<EntryMode>(mode);
  now.current = mode;

  // A move anywhere: back to Search, the field as the new screen has it.
  const where = `${pathname}?${params.toString()}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a move only
  useEffect(() => {
    setMode("search");
    setOpen(false);
    setText(shown);
    setWide(false);
  }, [where]);

  useShortcut(
    "mod+k",
    () => {
      setWide(true);
      requestAnimationFrame(() => input.current?.focus());
    },
    { description: "Search" },
  );
  // The field says its shortcut to a screen reader; the Kbd at its end is hidden from one.
  const shortcut = useShortcutHint("mod+k");

  const go = (value: string) => {
    // The asker's clock goes with a question: "today" and "last week" are theirs.
    const href = entryHref(mode, value, new Date().getTimezoneOffset());
    if (!href) return;
    setOpen(false);
    setAsking(libro);
    start(() => router.push(href));
  };
  const choose = (value: string) => {
    const ready = READY.find((r) => r.text === value);
    if (!ready) return;
    if (ready.fill) {
      // It only starts the sentence: the person finishes it.
      setText(ready.fill);
      setOpen(false);
      input.current?.focus();
      return;
    }
    setText(ready.text);
    go(ready.text);
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Search"
        aria-expanded={wide}
        className="md:hidden"
        onClick={() => {
          setWide(true);
          requestAnimationFrame(() => input.current?.focus());
        }}
        {...agentMark("library.search")}
      >
        <Search />
      </Button>
      <SearchBar
        open={wide}
        // An agent's Enter (`submit`): the bridge fills the field but can't press a key. A word
        // search is free; in Libro's mode it asks the person first (one credit).
        onSearch={() => go(input.current?.value ?? text)}
        aria-label={libro ? "Ask Libro a question" : "Search the library"}
        {...agentMark(libro ? "library.ask" : "library.search")}
      >
        <SearchField
          value={text}
          onValueChange={(next) => {
            setText(next);
            if (next) setOpen(false);
          }}
          // The ready questions: Libro's mode, nothing typed yet.
          open={readyOpen(open, mode, text)}
          onOpenChange={(next) => setOpen(readyOpen(next, now.current, text))}
          onSubmit={go}
          onChoose={choose}
          suggestions={
            libro
              ? READY.map((r) => ({
                  value: r.text,
                  label: r.text,
                  ...(r.fill ? {} : { hint: "1 credit" }),
                }))
              : []
          }
          libro={libro}
          end={
            pending && asking ? (
              <Spinner aria-label="Libro is thinking" />
            ) : libro ? (
              "1 credit"
            ) : (
              <Kbd keys="mod+k" />
            )
          }
          inputRef={input}
          inputProps={{
            "aria-label": "Search",
            "aria-keyshortcuts": shortcut.ariaKeyshortcuts,
            placeholder: PLACEHOLDER[mode],
            enterKeyHint: libro ? "send" : "search",
            onKeyDown: (e) => {
              if (e.key !== "Escape") return;
              // Escape clears; in Libro's mode it goes back to Search; then it leaves the
              // field (a phone's closes).
              const does = escapeOf(mode, text);
              if (does === "clear") {
                e.preventDefault();
                setText("");
                return;
              }
              if (does === "search") {
                now.current = "search";
                setMode("search");
                setOpen(false);
                return;
              }
              input.current?.blur();
              setWide(false);
            },
            // Filling the field is free in both modes; what asks is the pair's submit (above).
            ...agentMark("library.search"),
          }}
        />
        <SearchModeToggle
          aria-label="Ask Libro"
          pressed={libro}
          onPressedChange={(next: boolean) => {
            // The mode and the list change together: in Libro's mode the ready questions are
            // the items, and the empty field shows them at once. The field's focus (which
            // reports its own open) reads the new mode from `now`.
            const to: EntryMode = next ? "libro" : "search";
            now.current = to;
            setMode(to);
            setOpen(readyOpen(next, to, text));
            input.current?.focus();
          }}
          {...agentMark("library.mode")}
        >
          Ask Libro
        </SearchModeToggle>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Close search"
          className="md:hidden"
          onClick={() => setWide(false)}
          {...agentMark("form.cancel")}
        >
          <X />
        </Button>
      </SearchBar>
    </>
  );
}
