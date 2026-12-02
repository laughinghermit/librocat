"use client";

import {
  ArrowLeft,
  CalendarDays,
  CircleHelp,
  Clock,
  CreditCard,
  FileText,
  Folder,
  FolderOpen,
  GitPullRequest,
  History,
  Inbox,
  Library,
  Menu,
  Paperclip,
  User,
  Users,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  Fragment,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { treeChildren } from "@/app/dashboard/explorer-actions";
import { AttachProvider } from "@/components/attach-files";
import { CameFromProvider } from "@/components/came-from";
import { HeaderSearch } from "@/components/header-search";
import { LibraryAdd } from "@/components/library-add";
import { ConnectTrigger, LibraryDialogs } from "@/components/library-dialogs";
import { LibroToast } from "@/components/libro-toast";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbMeasure,
  BreadcrumbPage,
  BreadcrumbSeparator,
  useFold,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { ChangeLetter, NeedsDot } from "@/components/ui/grid";
import { NavLink } from "@/components/ui/nav-link";
import { NavProgress } from "@/components/ui/nav-progress";
import { useShortcut } from "@/components/ui/shortcut";
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemIndicator,
  TreeItemLabel,
  TreeItemSpacer,
} from "@/components/ui/tree";
import { agentMark } from "@/lib/agent-policy";
import {
  counted,
  dirOf,
  folderValueOf,
  hrefOf,
  type Location,
  needsMark,
  partHref,
  placeOf,
  type TreeChildren,
  type TreeNode,
  UNFILED,
  UNFILED_NAME,
  wayAbove,
  wayTo,
} from "@/lib/explorer";
import { LIBRARY } from "@/lib/hrefs";
import { dotsFrom, waitingAt } from "@/lib/needs-dots";
import { readReturn } from "@/lib/return-to";
import { settingsNav } from "@/lib/site";
import { closeFolder, openCookieLine, openFolder, revealWay, settleOpen } from "@/lib/tree-open";
import { pressOf, type RowKind } from "@/lib/tree-press";

/** What the tree's roots show (convex/explorer.ts tree), as the layout read it. */
export type TreeRoots = {
  /** What needs the person: the items they decide (lib/explorer.ts needsYou). */
  needs: number;
  concepts: number;
  files: number;
  /** What's under Needs you (its kinds), Concepts and Files (lib/tree-nodes.ts); History's days are read when it opens. */
  kids: Record<string, TreeChildren>;
  /** What waits for the person: the concepts it names, and how many items beneath each folder. */
  marks: {
    concepts: string[];
    folders: [string, number][];
    /** Concepts that exist only as a waiting change request. */
    adds?: { id: string; title: string; request: string; change: string }[];
  };
  /** Whether what waits is the viewer's to decide: the count is green then. */
  decides: boolean;
  /** A Reader adds nothing; links are saved on a paid plan. */
  reader: boolean;
  canSaveLinks: boolean;
  /** Who may import a library into this one (Settings › Library's rule): not a Reader, and only an Admin while changes are approved. */
  canImport?: boolean;
  /** This library's MCP address, for Connect. */
  remote: string;
  /** Whether any agent has ever connected to this library: until one has, the header row offers Connect. */
  agentConnected: boolean;
  /** The library's id: what's open in its tree is remembered by it. */
  library: string;
  /**
   * What the server painted open (lib/tree-open.ts paintPlan): the remembered opens and the
   * way down to the address, their insides in `kids`.
   */
  open?: string[];
};

/** Where a screen says it is: the tree's value for it, and for a file the folder it's listed under and its name. */
type Spot = { value: string; parent?: string; name?: string };

type Explorer = {
  roots: TreeRoots;
  /** What's inside each folder the tree has read, by its value. */
  known: Record<string, TreeChildren>;
  learn: (kids: Record<string, TreeChildren>) => void;
  /** Where the screen says it is, when its address alone doesn't (`/dashboard`, a file whose kind the page read). */
  here: ({ pathname: string } & Spot) | null;
  setHere: (here: ({ pathname: string } & Spot) | null) => void;
  drawer: boolean;
  setDrawer: (open: boolean) => void;
  account: ReactNode;
  /** The folders open in the tree (their values), kept as the person moves and across a reload. */
  expanded: string[] | null;
  setExpanded: (next: (was: string[]) => string[]) => void;
};

const ExplorerContext = createContext<Explorer | null>(null);

/** Tell the tree where the screen is (a row opened in place), where there is a tree. */
export function useSetHere(): Explorer["setHere"] {
  const value = useContext(ExplorerContext);
  return value?.setHere ?? noHere;
}
const noHere: Explorer["setHere"] = () => {};

const useExplorer = () => {
  const value = useContext(ExplorerContext);
  if (!value) throw new Error("the explorer's parts need its shell");
  return value;
};

/**
 * The dashboard's shell (docs/design.md, "The explorer"), the anatomy of
 * shadcn's sidebar-07 on our own parts: a side bar the window's full
 * height (which library this is, the tree, the person's account at its
 * foot), and the pane beside it, under one header row that is the same
 * on every screen (PaneBar). A handle between them remembers its width in this browser
 * and closes the side bar when dragged shut. It stays as the person
 * moves: only the pane's content changes, and the tree keeps every branch
 * it has read. On a phone the pane is the screen and the side bar is a
 * drawer, opened from the row's first button. Settings and the other
 * pages off the explorer sit in the same pane, under a row of their own.
 */
export function ExplorerShell({
  roots,
  switcher,
  account,
  banners,
  selfHost = false,
  children,
}: {
  /** Self-hosted: no Billing. */
  selfHost?: boolean;
  roots: TreeRoots;
  /** Which library this is (library-switcher.tsx), the side bar's header. */
  switcher: ReactNode;
  /** The person's account button (account-menu.tsx), the side bar's footer. */
  account: ReactNode;
  /** What every page says first (a paused library, a limit): over the pane. */
  banners?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [learned, setLearned] = useState<Record<string, TreeChildren>>({});
  const [here, setHere] = useState<Explorer["here"]>(null);
  const [drawer, setDrawer] = useState(false);
  const learn = useCallback((kids: Record<string, TreeChildren>) => {
    setLearned((was) => ({ ...was, ...kids }));
  }, []);
  // The roots' own folders come fresh with every read; a folder read since stays as read.
  const known = useMemo(() => ({ ...learned, ...roots.kids }), [learned, roots.kids]);
  // A phone's drawer closes once it has taken the person somewhere.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new address only
  useEffect(() => setDrawer(false), [pathname]);
  // What's open in the tree is the person's: kept in a cookie per library (lib/tree-open.ts),
  // so a folder they closed stays closed as they move, and across a reload. The server reads it
  // and paints the tree open as it was left, with the way down to the address (`roots.open`):
  // nothing opens after the first paint. One level opens at a time: a folder closed forgets
  // what was open under it. With nothing remembered every folder is closed, the roots too.
  const [expanded, setOpen] = useState<string[] | null>(() => roots.open ?? []);
  const library = roots.library;
  const setExpanded = useCallback(
    (next: (was: string[]) => string[]) => {
      setOpen((was) => {
        const now = next(was ?? []);
        // Written here, no request of its own; the next page load sends it. Built by
        // lib/tree-open.ts (each value encoded, tested), synchronous so a reload right after sees it.
        // biome-ignore lint/suspicious/noDocumentCookie: one small line, built and tested in one place
        if (library) document.cookie = openCookieLine(library, now);
        return now;
      });
    },
    [library],
  );
  const value = useMemo(
    () => ({
      roots,
      known,
      learn,
      here,
      setHere,
      drawer,
      setDrawer,
      account,
      expanded,
      setExpanded,
    }),
    [roots, known, learn, here, drawer, account, expanded, setExpanded],
  );
  // The explorer's places bring their own header row and fill the pane; any other page is one framed column under a row of its own.
  const explorer = pathname === LIBRARY || placeOf(pathname) !== null;
  // In Settings the side bar's tree gives way to Settings' own sections.
  const settings = settingsNav.find((t) => t.href === pathname) ?? null;
  return (
    <ExplorerContext value={value}>
      <CameFromProvider>
        <LibraryDialogs remote={roots.remote}>
          <AttachProvider>
            <LibroToast />
            {/* Two fixed panes: the tree at its one width, and the place. Nothing here opens,
            closes or resizes; below `lg` the tree is the drawer the header row's button opens. */}
            <div data-explorer className="flex min-h-0 min-w-0 flex-1">
              <aside className="flex w-64 shrink-0 flex-col border-r max-lg:hidden xl:w-72 2xl:w-84 print:hidden">
                <div className="flex h-14 shrink-0 items-center border-b px-2">{switcher}</div>
                <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto py-2 pr-0 pl-2">
                  {settings ? (
                    <SettingsSide current={settings} selfHost={selfHost} />
                  ) : (
                    <ExplorerTree />
                  )}
                </div>
                <div className="shrink-0 border-t p-2">{account}</div>
              </aside>
              <div className="flex min-w-0 flex-1 flex-col">
                {banners}
                {explorer ? (
                  children
                ) : (
                  <>
                    {settings ? (
                      // Settings: where this is, and nothing else. The section's name is the screen's heading.
                      <PaneBar crumbs={[{ label: "Settings" }, { label: settings.label }]} bare />
                    ) : (
                      <PaneBar crumbs={[{ label: pageName(pathname) }]} file />
                    )}
                    <main className="scroll-quiet min-h-0 flex-1 md:overflow-y-auto">
                      {settings || pathname === "/dashboard/library/new" ? (
                        // Settings and New library sit in the pane's one container, as lists and
                        // documents do: the same edges as the header row's content.
                        <div className="px-4 pb-16 md:pr-2">
                          <div className="pane-block">{children}</div>
                        </div>
                      ) : (
                        // Connect's page keeps its own frame (left as it is until asked).
                        <div className="frame pb-16">{children}</div>
                      )}
                    </main>
                  </>
                )}
              </div>
            </div>
            <Drawer open={drawer} onOpenChange={setDrawer}>
              <DrawerContent>
                <DrawerTitle>Library</DrawerTitle>
                <DrawerDescription>
                  Which library this is, its folders and files, and your account.
                </DrawerDescription>
                <div className="shrink-0 border-b pb-2">{switcher}</div>
                <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
                  {settings ? (
                    <SettingsSide current={settings} selfHost={selfHost} />
                  ) : (
                    <ExplorerTree />
                  )}
                </div>
                <div className="shrink-0 border-t pt-2">{account}</div>
              </DrawerContent>
            </Drawer>
          </AttachProvider>
        </LibraryDialogs>
      </CameFromProvider>
    </ExplorerContext>
  );
}

/**
 * Settings' sections in the side bar, where the tree was (shadcn's settings
 * layouts: a nav at the left, the section at the right): the way back to
 * the Library, then Library, Team, Billing and Account.
 */
function SettingsSide({ current, selfHost }: { current: { href: string }; selfHost: boolean }) {
  const links = selfHost ? settingsNav.filter((t) => t.href !== "/dashboard/billing") : settingsNav;
  // The tree's own row (ui/tree.tsx TreeItemLabel, a root): its height, its
  // padding, the chevron's column left empty, then the icon's.
  const row =
    "relative flex h-9 min-w-0 items-center gap-2 rounded-md pr-2 pl-2 text-sm text-foreground outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:bg-selected aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:hover:bg-selected aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-1.5 aria-[current=page]:before:left-0 aria-[current=page]:before:w-0.5 aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-primary pointer-coarse:h-11";
  const icon = "size-4 shrink-0 text-muted-foreground";
  return (
    <div className="flex flex-col gap-2">
      <div className="border-b pb-2">
        <NavLink href={LIBRARY} prefetch={false} className={row}>
          <span aria-hidden="true" className="size-4 shrink-0" />
          <ArrowLeft aria-hidden="true" className={icon} />
          Back to library
        </NavLink>
      </div>
      <nav aria-label="Settings" className="flex flex-col gap-1">
        {links.map((t) => (
          <NavLink
            key={t.href}
            href={t.href}
            prefetch={false}
            aria-current={t.href === current.href ? "page" : undefined}
            className={row}
          >
            <span aria-hidden="true" className="size-4 shrink-0" />
            <SettingsIcon href={t.href} className={icon} />
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** A Settings section's icon, in the tree's icon column. */
function SettingsIcon({ href, className }: { href: string; className: string }) {
  const Icon =
    href === "/dashboard/settings/team"
      ? Users
      : href === "/dashboard/billing"
        ? CreditCard
        : href === "/dashboard/account"
          ? User
          : Library;
  return <Icon aria-hidden="true" className={className} />;
}

/** What a page off the explorer is called in its header row. */
function pageName(pathname: string): string {
  if (pathname === "/dashboard/library/new") return "New library";
  if (pathname.startsWith("/dashboard/connect")) return "Connect";
  return "Settings";
}

/** A step of the way down to the open place; the last has no `href`. */
export type Crumb = { label: string; href?: string };

/**
 * The pane's one header row (shadcn's SidebarInset header; VS Code's
 * command center): the same on every Library screen, and only what's
 * global. The breadcrumb at the left (after the side bar's button below
 * `lg`), the search centred at one width, and Add the last thing at the
 * right; "Connect" just before Add while no agent has connected to this
 * library. A page's own actions are on the page, never here. The row is a
 * grid of three: the breadcrumb's cell gives way (truncating) so the
 * search never moves or overlaps it. A phone keeps the button, the place's
 * own name, a search button and Add, in that order.
 */
export function PaneBar({
  crumbs,
  file = false,
  bare = false,
}: {
  crumbs: Crumb[];
  /** Settings: the breadcrumb alone, without the Library's search and Add. */
  bare?: boolean;
  /** A file (or a page with its own title) is open: the breadcrumb's last word isn't the screen's heading. */
  file?: boolean;
}) {
  const { roots } = useExplorer();
  // The breadcrumb says where; the page says what. A document's ends at what holds it (its
  // folder, kind or period), every step a link: its title is the heading right below. A
  // page of one step (Connect) keeps it.
  const way = file && crumbs.length > 1 ? crumbs.slice(0, -1) : crumbs;
  const fold = useFold(way.length);
  const trail = (
    <Breadcrumb ref={fold.room} className="min-w-0 flex-1 max-lg:ml-1">
      <BreadcrumbMeasure ref={fold.natural} labels={way.map((c) => c.label)} />
      <BreadcrumbList>
        {way.map((c, i) => {
          // All of it when it fits; else the first step and the last stay and the middle folds
          // into "…" (ui/breadcrumb.tsx useFold, measured).
          const last = i === way.length - 1;
          if (fold.folded && i > 0 && !last) {
            return i === 1 ? (
              <Fragment key="folded">
                <BreadcrumbSeparator />
                <BreadcrumbEllipsis
                  steps={way.slice(1, -1).map((x) => ({ label: x.label, href: x.href }))}
                />
              </Fragment>
            ) : null;
          }
          return (
            <Fragment key={`${c.label}:${c.href ?? ""}`}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem parent={!last}>
                {c.href ? (
                  // The last step is cut only as a last resort: its whole name is its tooltip.
                  <CrumbLink href={c.href} title={last ? c.label : undefined}>
                    {c.label}
                  </CrumbLink>
                ) : !last ? (
                  // A step that isn't a place of its own ("Settings"): words only.
                  <span>{c.label}</span>
                ) : (
                  <BreadcrumbPage heading={!file}>{c.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
  const start = (
    <div data-slot="pane-bar-start" className="flex min-w-0 items-center gap-2 max-md:flex-1">
      <TreeToggle />
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border lg:hidden" />
      {trail}
    </div>
  );
  // The hairline spans the pane; the row's content sits in the pane's one container
  // (`pane-block`), so the breadcrumb starts where the list and the document start, and Add
  // ends where they end.
  const row =
    "relative h-14 min-w-0 shrink-0 border-b bg-background px-4 max-md:sticky max-md:top-0 max-md:z-10 print:hidden";
  if (bare) {
    // Settings: where this is, and nothing else (no search, so no Ctrl or ⌘ K there).
    return (
      <div className={row}>
        <div className="pane-block flex h-full items-center gap-2">{start}</div>
        <NavProgress />
      </div>
    );
  }
  return (
    <div data-slot="pane-bar" className={row}>
      <div
        data-slot="pane-bar-content"
        className="pane-block relative flex h-full items-center gap-2 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4"
      >
        {start}
        {/* The field and Ask Libro, one unit centred in the container: the same on every screen. */}
        <div data-slot="pane-bar-search" className="flex shrink-0 justify-center">
          <HeaderSearch />
        </div>
        <div data-slot="pane-bar-end" className="flex shrink-0 items-center justify-end gap-2">
          {!roots.agentConnected && <ConnectTrigger place="header" />}
          {!roots.reader && (
            <LibraryAdd canSaveLinks={roots.canSaveLinks} canImport={roots.canImport} />
          )}
        </div>
      </div>
      <NavProgress />
    </div>
  );
}

/**
 * Go anywhere the explorer shows, by what it is (lib/explorer.ts
 * Location): the one way a control, and later an agent's "show this in the
 * dashboard", moves the screen.
 */
export function useGoTo() {
  const router = useRouter();
  return useCallback((to: Location) => router.push(hrefOf(to)), [router]);
}

/**
 * A breadcrumb's step back up to a list: it returns to the page of the
 * list the person left (lib/return-to.ts), its first page when this tab
 * doesn't remember.
 */
export function CrumbLink({
  href,
  title,
  children,
}: {
  href: string;
  title?: string;
  children: ReactNode;
}) {
  const [to, setTo] = useState(href);
  useEffect(() => setTo(readReturn(href) ?? href), [href]);
  return (
    <BreadcrumbLink href={to} title={title}>
      {children}
    </BreadcrumbLink>
  );
}

/**
 * Below `lg` the tree doesn't fit beside the place: this button, first in
 * the header row, opens it as a drawer (it closes on a place chosen). From
 * `lg` there is none: the tree is always there.
 */
export function TreeToggle() {
  const { setDrawer } = useExplorer();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Side bar"
      title="Folders and files"
      className="-ml-1.5 lg:hidden"
      {...agentMark("library.tree")}
      onClick={() => setDrawer(true)}
    >
      <Menu />
    </Button>
  );
}

/**
 * What a screen tells the tree: where it is, when its address doesn't say
 * (`value`, and for a file the folder it's under, `parent`), and what's in
 * the folders its own call read (`kids`), so the tree asks for nothing.
 */
export function Here({
  value,
  parent,
  name,
  kids,
}: {
  value?: string;
  parent?: string;
  /** A file's name: the tree lists it under its folder even past the folder's first files. */
  name?: string;
  kids?: Record<string, TreeChildren>;
}) {
  const { setHere, learn } = useExplorer();
  const pathname = usePathname();
  useEffect(() => {
    if (value === undefined) return;
    setHere({ pathname, value, parent, name });
  }, [value, parent, name, pathname, setHere]);
  const key = kids ? JSON.stringify(kids) : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the folders
  useEffect(() => {
    if (kids) learn(kids);
  }, [key, learn]);
  return null;
}

const FILE_ICONS = {
  concept: <FileText />,
  file: <Paperclip />,
  change: <GitPullRequest />,
  question: <CircleHelp />,
  revision: <History />,
  day: <CalendarDays />,
} as const;

/** The open file's icon, by what its tree value says it is. */
const OPEN_ICON: Record<string, TreeNode["icon"]> = {
  concept: "concept",
  file: "file",
  change: "revision",
  need: "change",
};

const ROOTS = [
  { value: "needs", name: "Needs you", icon: <Inbox />, noun: "item" },
  { value: "concepts", name: "Concepts", icon: <Library />, noun: "concept" },
  { value: "files", name: "Files", icon: <Paperclip />, noun: "file" },
  { value: "history", name: "History", icon: <Clock />, noun: "" },
] as const;

/**
 * The tree, an IDE's file explorer: four roots (Needs you, Concepts,
 * Files, History), each a folder of folders with the files in them. Every
 * row is a link: pressing a folder opens it in the pane and in the tree,
 * and pressing the open one again closes it; its chevron opens it in the
 * tree alone, reading what's inside the first time (one counted call,
 * kept). A folder lists at most TREE_FILES files, then "Show all". The
 * place the screen shows is marked, and the way down to it is open. A
 * small green dot marks a file something waits on, and every folder above
 * it.
 */
function ExplorerTree() {
  const { roots, known, learn, here, setDrawer, expanded: open, setExpanded } = useExplorer();
  // Open in the tree: what the person left open, of the folders it has read. One
  // remembered from before but not read since shows closed, and reads when pressed.
  const expanded = (open ?? []).filter((v) => known[v]);
  const pathname = usePathname();
  // The address's query too (Needs you's `?kind=`, History's span): the server marks the same
  // row in its first paint, and the screen's Here only confirms it.
  const search = useSearchParams();
  const place: Spot | null =
    (here && here.pathname === pathname ? here : null) ?? placeOf(pathname, search);
  // The open file is in the tree: listed under its folder, or put there by its name (one past
  // the folder's first files). Until its folder is read, the folder is marked.
  const listed = (p: Spot) =>
    !p.parent ||
    known[p.parent]?.nodes.some((n) => n.value === p.value) === true ||
    (known[p.parent] !== undefined && Boolean(p.name));
  const value = place ? (listed(place) ? place.value : (place.parent ?? null)) : null;
  // The folders above where the screen is: a file's own folder, and every folder over it.
  const above = wayAbove(place);
  const [tz, setTz] = useState(0);
  useEffect(() => setTz(new Date().getTimezoneOffset()), []);
  const asked = useRef(new Map<string, Promise<void>>());
  const load = useCallback(
    (value: string) => {
      // A week of History is read with its month: one read brings the month's weeks and days.
      const item = value.startsWith("week:") ? `month:${value.slice(5, 12)}` : value;
      const was = asked.current.get(item);
      if (was) return was;
      const read = treeChildren(item, new Date().getTimezoneOffset()).then(learn, (exc) => {
        asked.current.delete(item);
        throw exc;
      });
      asked.current.set(item, read);
      return read;
    },
    [learn],
  );
  // The way down to where the screen is opens, and nothing else: each
  // folder above it, once the tree knows what's inside (one it hasn't read,
  // on a link straight to a deep place, is read once). A folder the person
  // closed elsewhere stays closed. A root's own screen (the landing too)
  // marks its row and opens nothing.
  const ready = above.filter((v) => known[v]).join("|");
  const read = open !== null;
  // Before the paint, as what's remembered: a reload on a deep address paints it revealed.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new place, and as its folders are read
  useLayoutEffect(() => {
    // Not before what's remembered is read.
    if (!read) return;
    for (const v of above) {
      if (!known[v]) void load(v).catch(() => {});
    }
    const way = above.filter((v) => known[v]);
    if (way.length === 0) return;
    setExpanded((was) => revealWay(was, way));
  }, [read, value, ready]);
  // A folder pressed while closed opens here once the tree knows what's inside (its own screen says).
  const [wanted, setWanted] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted || !known[wanted]) return;
    setExpanded((was) => openFolder(was, wanted));
    setWanted(null);
  }, [wanted, known, setExpanded]);

  // The dots: one source for the tree and the pane (lib/needs-dots.ts).
  const dots = useMemo(() => dotsFrom(roots.marks), [roots.marks]);
  const needsOf = (n: TreeNode) =>
    // A kind of Needs you carries its own dot: what the person decides in it.
    n.value.startsWith("needs/") ? (n.needs ?? 0) : waitingAt(dots, n.value);

  // A folded folder over the marked row shows the mark, so it isn't lost (the first closed
  // folder on the way down to it).
  const chain = value ? (value === place?.value ? above : wayTo(value).slice(0, -1)) : [];
  const folded = chain.find((v) => !expanded.includes(v)) ?? null;

  const close = () => setDrawer(false);
  /**
   * Every row's one press (lib/tree-press.ts): the name shows it in the pane
   * (a closed folder opens too), the chevron opens or closes it in the tree
   * alone, and the name of the row the pane shows opens or closes it.
   */
  const press = (item: string, kind: RowKind, branch: boolean) => (e: React.MouseEvent) => {
    // The chevron is UI SDK's TreeItemIndicator part: its own slot, `tree-indicator`.
    const onChevron =
      e.target instanceof Element && e.target.closest('[data-slot="tree-indicator"]') !== null;
    const open = expanded.includes(item);
    const did = pressOf({
      kind,
      branch,
      open,
      selected: item === value,
      onChevron,
      modified: e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0,
    });
    if (did.native) return;
    if (!did.go) e.preventDefault();
    // The chevron's own toggle is the Tree's (onExpandedChange, loadChildren): nothing more here.
    if (!onChevron) {
      if (did.open === "close") setExpanded((was) => closeFolder(was, item));
      if (did.open === "open") {
        if (known[item]) setExpanded((was) => openFolder(was, item));
        else {
          setWanted(item);
          // The pane goes there and brings what's inside; staying, the tree reads it, once.
          if (!did.go) void load(item).catch(() => setWanted(null));
        }
      }
    }
    // A phone's drawer closes once a row took the pane somewhere.
    if (did.go) close();
  };

  /** One row of the tree, the four roots and every depth alike: a link, its chevron, its icon, its name, its decoration. */
  const row = (r: {
    value: string;
    href: string;
    label: string;
    name: string;
    icon?: ReactNode;
    kind: RowKind;
    branch: boolean;
    decoration?: ReactNode;
    quiet?: boolean;
    inside?: ReactNode;
  }) => (
    <TreeItem key={r.value} value={r.value} branch={r.branch} label={r.name}>
      <TreeItemLabel
        data-folded={folded === r.value || undefined}
        render={
          <NavLink
            href={r.href}
            prefetch={false}
            aria-label={r.label}
            onClick={press(r.value, r.kind, r.branch)}
          />
        }
      >
        {r.branch ? <TreeItemIndicator /> : <TreeItemSpacer />}
        {r.icon}
        <span className={r.quiet ? "truncate text-muted-foreground" : "truncate"}>{r.name}</span>
        {/* One slot at the row's right edge, as an editor's decorations: its letter, else its dot. */}
        {r.decoration && (
          <span className="ml-auto flex w-4 shrink-0 items-center justify-center">
            {r.decoration}
          </span>
        )}
      </TreeItemLabel>
      {r.inside !== undefined && r.inside !== null && <TreeGroup>{r.inside}</TreeGroup>}
    </TreeItem>
  );

  // The files of a folder as the tree lists them, the open one included.
  const filesOf = (parent: string): TreeNode[] => {
    const nodes = known[parent]?.nodes ?? [];
    const open =
      place?.parent === parent && place.name && !nodes.some((n) => n.value === place.value)
        ? [
            {
              value: place.value,
              href: pathname,
              name: place.name,
              label: place.name,
              kind: "file",
              icon: OPEN_ICON[place.value.split(":")[0] ?? ""] ?? "concept",
            } satisfies TreeNode,
          ]
        : [];
    return [...nodes, ...open];
  };
  // The open file is in view in the tree.
  const self = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: when the place changes, and as its folder opens
  useEffect(() => {
    const id = requestAnimationFrame(() =>
      self.current
        ?.querySelector("[data-current], [data-folded]")
        ?.scrollIntoView({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(id);
  }, [value, expanded.join("|")]);
  // [ and ]: the file before and after the open one in its folder.
  const router = useRouter();
  const step = (by: 1 | -1) => () => {
    if (!place?.parent) return;
    const files = filesOf(place.parent).filter((n) => n.kind === "file");
    const next = files[files.findIndex((n) => n.value === place.value) + by];
    if (next && files.some((n) => n.value === place.value)) router.push(next.href);
  };
  const when = () => Boolean(place?.parent);
  useShortcut("[", step(-1), { when, description: "Previous file in the folder" });
  useShortcut("]", step(1), { when, description: "Next file in the folder" });

  const inside = (parent: string): ReactNode => {
    const kids = known[parent];
    if (!kids) return null;
    // A concept that exists only as a waiting request shows in its folder, marked new.
    const added = (roots.marks.adds ?? [])
      .filter((a) => folderValueOf(dirOf(a.id)) === parent)
      .map(
        (a): TreeNode => ({
          value: `added:${a.change}`,
          href: partHref(a.request, a.change),
          name: a.title,
          label: `${a.title}, new, waiting for approval`,
          kind: "file",
          icon: "concept",
          mark: "A",
        }),
      );
    return (
      <>
        {[...filesOf(parent), ...added].map((n) => {
          const mark = needsMark(needsOf(n), n.kind === "folder");
          const decoration = n.mark ? (
            <ChangeLetter mark={n.mark} />
          ) : mark ? (
            <NeedsDot label={mark} />
          ) : undefined;
          if (n.kind === "file") {
            return row({
              value: n.value,
              href: n.href,
              label: n.label,
              name: n.name,
              icon: FILE_ICONS[n.icon ?? "concept"],
              kind: "file",
              branch: false,
              decoration,
            });
          }
          const open = expanded.includes(n.value);
          const branch = n.branch === true;
          return row({
            value: n.value,
            href: n.href,
            label: n.label,
            name: n.name,
            icon: open && branch ? <FolderOpen /> : <Folder />,
            kind: "folder",
            branch,
            decoration,
            inside: branch && known[n.value] ? inside(n.value) : undefined,
          });
        })}
        {kids.more &&
          row({
            value: `more:${parent}`,
            href: kids.more.href,
            label:
              kids.more.label ??
              `Show all ${kids.more.total.toLocaleString("en-US")} in ${parent === UNFILED ? UNFILED_NAME : parent.slice(parent.lastIndexOf("/") + 1)}`,
            name: kids.more.label ?? `Show all ${kids.more.total.toLocaleString("en-US")}`,
            kind: "more",
            branch: false,
            quiet: true,
          })}
      </>
    );
  };

  const counts = { needs: roots.needs, concepts: roots.concepts, files: roots.files, history: 0 };
  return (
    <div ref={self}>
      <Tree
        aria-label="Library"
        current={value}
        expanded={expanded}
        onExpandedChange={(next: string[]) => setExpanded((was) => settleOpen(was, next))}
        expandOnPress={false}
        loadChildren={(item: string) => load(item)}
      >
        {ROOTS.map((r) => {
          // Needs you's kinds, Concepts' and Files' folders came with the tree; History's years
          // are read when it opens.
          const branch = r.value === "history" || (known[r.value]?.nodes.length ?? 0) > 0;
          const n = counts[r.value];
          // No counts, as an editor's tree: the row's end holds only the dot. Needs you has
          // it while something waits; closed, Concepts still says something waits inside.
          const waits =
            r.value === "needs"
              ? roots.needs
              : r.value === "concepts"
                ? roots.marks.concepts.length
                : 0;
          return row({
            value: r.value,
            href: hrefOf(r.value === "history" ? { root: "history", tz } : { root: r.value }),
            label: r.noun ? `${r.name}, ${counted(n, r.noun)}` : r.name,
            name: r.name,
            icon: r.icon,
            kind: "root",
            branch,
            decoration:
              waits > 0 ? <NeedsDot label={needsMark(waits, true) ?? "Needs you"} /> : undefined,
            inside: branch && known[r.value] ? inside(r.value) : undefined,
          });
        })}
      </Tree>
    </div>
  );
}
