"use client";

import {
  Clock,
  Folder,
  Inbox,
  Library,
  Link2,
  MessageSquarePlus,
  Paperclip,
  Plug,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { useLibraryDialogs } from "@/components/library-dialogs";
import {
  Command,
  CommandDialog,
  CommandField,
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
import { agentMark, type ControlId } from "@/lib/agent-policy";
import { entryOrder, placesFor, READY } from "@/lib/ask-entry";
import { askHref, placeOf, SEARCH, searchHref, type TreeChildren } from "@/lib/explorer";
import { toast } from "@/lib/toast";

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
 * ready. "Go to" ends with what's done from anywhere: Connect an agent,
 * Copy link to this page, and on a folder Request a change (Editors and
 * Admins), which the header row doesn't hold.
 */
export function HeaderSearch({
  known,
  reader = false,
  quiet = false,
}: {
  /** No field in the row (Settings): the dialog alone, opened by its shortcut. */
  quiet?: boolean;
  /** A Reader asks for no change. */
  reader?: boolean;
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
  // What's done from anywhere, after the places: each closes the palette first.
  const dialogs = useLibraryDialogs();
  const place = placeOf(pathname);
  const dir = place?.value.startsWith("concepts/") ? place.value.slice(9) : "";
  const then = (run: () => void) => {
    setOpen(false);
    // The palette gives focus back before the next dialog takes it.
    requestAnimationFrame(run);
  };
  type Doing = { key: string; name: string; icon: ReactNode; control: ControlId; run: () => void };
  const link: Doing = {
    key: "link",
    name: "Copy link to this page",
    icon: <Link2 />,
    control: "copy.link",
    run: () =>
      then(() =>
        navigator.clipboard.writeText(window.location.href).then(
          () => toast.success("Link copied"),
          () => toast.error("Couldn't copy that."),
        ),
      ),
  };
  const doings: Doing[] = [];
  if (dialogs) {
    doings.push({
      key: "connect",
      name: "Connect an agent",
      icon: <Plug />,
      control: "connect.open",
      run: () => then(() => void dialogs.connect.open()),
    });
  }
  doings.push(link);
  if (dialogs && dir && !reader) {
    doings.push({
      key: "request",
      name: "Request a change to this folder",
      icon: <MessageSquarePlus />,
      control: "change.request",
      run: () => then(() => dialogs.requestChange({ dir })),
    });
  }
  const shownDoings = doings.filter((d) => !q || d.name.toLowerCase().includes(q.toLowerCase()));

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
      {!quiet && (
        <CommandField
          aria-label={WHAT}
          aria-haspopup="dialog"
          aria-expanded={open}
          hint={<Kbd keys="mod+k" />}
          onClick={() => show(true)}
          {...agentMark("library.search")}
        >
          {shown || WHAT}
        </CommandField>
      )}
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
                        {p.within && <CommandHint>{p.within}</CommandHint>}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
              {shownDoings.length > 0 && (
                <>
                  <CommandSeparator />
                  <CommandGroup>
                    <CommandGroupLabel>Actions</CommandGroupLabel>
                    {shownDoings.map((d) => (
                      <CommandItem
                        key={d.key}
                        value={`do:${d.key}`}
                        disabled={running !== null}
                        onSelect={d.run}
                        {...agentMark(d.control)}
                      >
                        {d.icon}
                        <span className="truncate">{d.name}</span>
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
