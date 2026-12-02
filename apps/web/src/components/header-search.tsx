"use client";

import {
  ArrowRight,
  Clock,
  Folder,
  Inbox,
  Library,
  Paperclip,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandGroupLabel,
  CommandHint,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Kbd, useShortcut } from "@/components/ui/shortcut";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { entryOrder, placesFor, READY } from "@/lib/ask-entry";
import { askHref, SEARCH, searchHref, type TreeChildren } from "@/lib/explorer";

const WHAT = "Search, or ask Libro";

const ROOT_ICON: Record<string, ReactNode> = {
  needs: <Inbox />,
  concepts: <Library />,
  files: <Paperclip />,
  history: <Clock />,
  settings: <Settings />,
};

/**
 * The one way in to searching and to asking Libro: the field at the end of
 * the pane's header row (a button on a phone), or ⌘K / Ctrl K from
 * anywhere, opens a command dialog. With nothing typed it offers questions
 * ready to ask and the places to go. Typed words get two rows, always:
 * "Search for …" (the word search, free) and "Ask Libro …" (one credit);
 * the first, highlighted, is what Enter runs, and it's Ask when the words
 * read as a question (lib/ask-entry.ts). ⌘/Ctrl Enter asks whichever is
 * first. Under them, the folders whose names match, from the tree already
 * here. Nothing is called while typing: a request is made only by choosing
 * a row. The dialog stays, its row turning, until the answer's page is
 * ready.
 */
export function HeaderSearch({
  known,
}: {
  /** What the tree has read: each folder's children, by its value. */
  known: Record<string, TreeChildren>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const shown = pathname === SEARCH ? (params.get("q") ?? "") : "";
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  /** The row that's running, by its value, until its page is ready. */
  const [running, setRunning] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const went = useRef(false);
  const show = (next: boolean) => {
    if (next) setText(shown);
    setOpen(next);
  };
  useShortcut("mod+k", () => show(true), { description: WHAT });
  // Its page is ready: the dialog has done its part.
  useEffect(() => {
    if (pending || !went.current) return;
    went.current = false;
    setRunning(null);
    setOpen(false);
  }, [pending]);

  const q = text.trim();
  const go = (value: string, href: string) => {
    went.current = true;
    setRunning(value);
    start(() => router.push(href));
  };
  // The asker's clock goes with the question: "today" and "last week" are theirs.
  const ask = (value: string, question: string) =>
    go(value, askHref(question, new Date().getTimezoneOffset()));
  const order = entryOrder(q);
  const places = placesFor(q, known);
  const turning = (value: string, icon: ReactNode) => (running === value ? <Spinner /> : icon);

  const rows = {
    search: (
      <CommandItem
        key="search"
        value="search"
        aria-label={`Search for ${q}`}
        disabled={running !== null}
        onSelect={() => go("search", searchHref(q))}
        {...agentMark("library.search")}
      >
        {turning("search", <Search />)}
        <span className="truncate">
          Search for <span className="font-medium">“{q}”</span>
        </span>
        <CommandHint>Free</CommandHint>
      </CommandItem>
    ),
    ask: (
      <CommandItem
        key="ask"
        value="ask"
        aria-label={`Ask Libro: ${q}`}
        disabled={running !== null}
        onSelect={() => ask("ask", q)}
        {...agentMark("library.ask")}
      >
        {turning("ask", <Sparkles />)}
        <span className="truncate">
          Ask Libro <span className="font-medium">“{q}”</span>
        </span>
        <CommandHint>
          1 credit
          <Kbd keys="mod+enter" />
        </CommandHint>
      </CommandItem>
    ),
  };

  return (
    <>
      <button
        type="button"
        aria-label={WHAT}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => show(true)}
        className="flex h-8 w-48 min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-sm text-muted-foreground outline-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-md:hidden lg:w-64 2xl:w-80"
        {...agentMark("library.search")}
      >
        <Search aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">{shown || WHAT}</span>
        <Kbd keys="mod+k" />
      </button>
      <div className="flex md:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label={WHAT}
          aria-haspopup="dialog"
          aria-expanded={open}
          {...agentMark("library.search")}
          onClick={() => show(true)}
        >
          <Search />
        </Button>
      </div>
      <CommandDialog
        open={open}
        onOpenChange={(next: boolean) => {
          // An answer on its way keeps the dialog: closing it wouldn't stop the question.
          if (!next && running) return;
          setOpen(next);
        }}
        title={WHAT}
        description="Search this library by word, ask Libro a question, or go to a place."
      >
        {/* ⌘/Ctrl Enter asks, whichever row is first: before the field's own Enter. */}
        <div
          className="flex min-h-0 flex-1 flex-col"
          onKeyDownCapture={(e) => {
            if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || !q || running) return;
            e.preventDefault();
            e.stopPropagation();
            ask("ask", q);
          }}
        >
          <Command filter={false} query={text} onQueryChange={(next: string) => setText(next)}>
            <CommandInput
              aria-label={WHAT}
              placeholder={WHAT}
              maxLength={300}
              autoComplete="off"
              enterKeyHint={order[0] === "ask" ? "send" : "search"}
              {...agentMark("library.search")}
            />
            <CommandList>
              {q ? (
                <CommandGroup>{order.map((kind) => rows[kind])}</CommandGroup>
              ) : (
                <CommandGroup>
                  <CommandGroupLabel>Ask Libro</CommandGroupLabel>
                  {READY.map((r) => (
                    <CommandItem
                      key={r.text}
                      value={`ready:${r.text}`}
                      aria-label={r.fill ? `Start a question: ${r.text}` : `Ask Libro: ${r.text}`}
                      disabled={running !== null}
                      onSelect={(e: Event) => {
                        if (r.fill) {
                          // It only starts the sentence: the person finishes it.
                          e.preventDefault();
                          setText(r.fill);
                        } else ask(`ready:${r.text}`, r.text);
                      }}
                      {...agentMark(r.fill ? "library.search" : "library.ask")}
                    >
                      {turning(`ready:${r.text}`, <Sparkles />)}
                      <span className="truncate">{r.text}</span>
                      {!r.fill && <CommandHint>1 credit</CommandHint>}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {places.length > 0 && (
                <>
                  <CommandSeparator />
                  <CommandGroup>
                    <CommandGroupLabel>Go to</CommandGroupLabel>
                    {places.map((p) => (
                      <CommandItem
                        key={p.key}
                        value={`go:${p.key}`}
                        aria-label={`Go to ${p.name}${p.within ? `, in ${p.within}` : ""}`}
                        disabled={running !== null}
                        onSelect={() => go(`go:${p.key}`, p.href)}
                        {...agentMark("nav.link")}
                      >
                        {turning(`go:${p.key}`, ROOT_ICON[p.key] ?? <Folder />)}
                        <span className="truncate">{p.name}</span>
                        <CommandHint>{p.within ?? <ArrowRight />}</CommandHint>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </div>
      </CommandDialog>
    </>
  );
}
