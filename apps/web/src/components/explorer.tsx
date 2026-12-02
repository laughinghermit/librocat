"use client";

import {
  Clock,
  FileText,
  Folder,
  FolderOpen,
  Inbox,
  Library,
  PanelLeft,
  Paperclip,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { folderChildren } from "@/app/dashboard/explorer-actions";
import { HEADER_ACTIONS } from "@/components/app-header";
import { AttachProvider } from "@/components/attach-files";
import { LibraryAdd } from "@/components/library-add";
import { LinkPending } from "@/components/link-pending";
import { ButtonLink } from "@/components/nav-button-link";
import { BreadcrumbLink } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { NavLink } from "@/components/ui/nav-link";
import {
  createResizableController,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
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
  ancestors,
  CONCEPTS,
  counted,
  FILES,
  filesHref,
  folderHref,
  folderLabel,
  folderOfValue,
  historyHref,
  hrefOf,
  type Location,
  NEEDS,
  placeOf,
} from "@/lib/explorer";
import { readReturn } from "@/lib/return-to";

/** A folder as the tree keeps it. */
export type TreeFolder = {
  path: string;
  name: string;
  count: number;
  total: number;
  needs: number;
};

/** What the tree's roots show (convex/explorer.ts tree). */
export type TreeRoots = {
  needs: number;
  concepts: number;
  folders: TreeFolder[];
  files: number;
  kinds: { kind: string; label: string; count: number }[];
  /** Whether what waits is the viewer's to decide: the count is green then. */
  decides: boolean;
  /** A Reader adds nothing; links are saved on a paid plan. */
  reader: boolean;
  canSaveLinks: boolean;
};

type Explorer = {
  roots: TreeRoots;
  /** The folders inside each folder the tree has read, by path. */
  known: Record<string, TreeFolder[]>;
  learn: (path: string, folders: TreeFolder[]) => void;
  /** Where the screen says it is, when its address alone doesn't (`/dashboard`, a file whose kind the page read). */
  here: { pathname: string; value: string } | null;
  setHere: (here: { pathname: string; value: string } | null) => void;
  panes: ReturnType<typeof createResizableController>;
  drawer: boolean;
  setDrawer: (open: boolean) => void;
};

const ExplorerContext = createContext<Explorer | null>(null);

const useExplorer = () => {
  const value = useContext(ExplorerContext);
  if (!value) throw new Error("the explorer's parts need its shell");
  return value;
};

const TREE = "explorer-tree";

/**
 * The explorer's shell (docs/design.md, "The explorer"): the folders on
 * the left, the open place on the right, a handle between them that
 * remembers its width in this browser and closes the tree when dragged
 * shut. It stays as the person moves: only the pane's content changes,
 * and the tree keeps every branch it has read. On a phone the pane is the
 * screen and the tree is a drawer, opened from the pane's first button.
 */
export function ExplorerShell({ roots, children }: { roots: TreeRoots; children: ReactNode }) {
  const pathname = usePathname();
  const [known, setKnown] = useState<Record<string, TreeFolder[]>>({});
  const [here, setHere] = useState<Explorer["here"]>(null);
  const [drawer, setDrawer] = useState(false);
  const [panes] = useState(() => createResizableController());
  const learn = useCallback((path: string, folders: TreeFolder[]) => {
    setKnown((was) => ({ ...was, [path]: folders }));
  }, []);
  // A phone's drawer closes once it has taken the person somewhere.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new address only
  useEffect(() => setDrawer(false), [pathname]);
  const value = useMemo(
    () => ({ roots, known, learn, here, setHere, panes, drawer, setDrawer }),
    [roots, known, learn, here, panes, drawer],
  );
  return (
    <ExplorerContext value={value}>
      <AttachProvider>
        <HeaderActions reader={roots.reader} canSaveLinks={roots.canSaveLinks} />
      </AttachProvider>
      <ResizablePanelGroup
        data-explorer
        autoSaveId="librocat-explorer"
        controller={panes}
        className="flex-1"
      >
        <ResizablePanel
          id={TREE}
          defaultSize="272px"
          minSize="200px"
          maxSize="440px"
          collapsible
          className="max-md:hidden"
        >
          <div className="h-full overflow-y-auto p-2">
            <ExplorerTree />
          </div>
        </ResizablePanel>
        <ResizableHandle aria-label="Resize the folders" {...agentMark("library.tree")} />
        <ResizablePanel id="explorer-pane" className="flex flex-1 flex-col max-md:!flex-auto">
          {children}
        </ResizablePanel>
      </ResizablePanelGroup>
      <Drawer open={drawer} onOpenChange={setDrawer}>
        <DrawerContent>
          <DrawerTitle>Library</DrawerTitle>
          <DrawerDescription>The library's folders.</DrawerDescription>
          <ExplorerTree />
        </DrawerContent>
      </Drawer>
    </ExplorerContext>
  );
}

/**
 * The open library's Add and Connect, in the top bar (app-header.tsx keeps
 * their place): what they offer comes with the explorer's one call.
 */
function HeaderActions({ reader, canSaveLinks }: { reader: boolean; canSaveLinks: boolean }) {
  const [slot, setSlot] = useState<Element | null>(null);
  useEffect(() => setSlot(document.getElementById(HEADER_ACTIONS)), []);
  if (!slot) return null;
  return createPortal(
    <>
      {!reader && <LibraryAdd canSaveLinks={canSaveLinks} />}
      <ButtonLink href="/dashboard/connect" variant="outline" prefetch={false}>
        Connect
      </ButtonLink>
    </>,
    slot,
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
export function CrumbLink({ href, children }: { href: string; children: ReactNode }) {
  const [to, setTo] = useState(href);
  useEffect(() => setTo(readReturn(href) ?? href), [href]);
  return <BreadcrumbLink href={to}>{children}</BreadcrumbLink>;
}

/**
 * The pane's first button: it shows or hides the folders (on a phone it
 * opens them as a drawer).
 */
export function TreeToggle() {
  const { panes, setDrawer } = useExplorer();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Folders"
      className="-ml-1.5"
      {...agentMark("library.tree")}
      onClick={() => {
        if (window.matchMedia("(min-width: 48rem)").matches) {
          if (!panes.expand(TREE)) panes.collapse(TREE);
        } else setDrawer(true);
      }}
    >
      <PanelLeft />
    </Button>
  );
}

/**
 * What a screen tells the tree: where it is, when its address doesn't say
 * (`value`), and the folders inside the folder it shows (`path`,
 * `folders`), which its own call brought, so the tree asks for nothing.
 */
export function Here({
  value,
  path,
  folders,
}: {
  value?: string;
  path?: string;
  folders?: TreeFolder[];
}) {
  const { setHere, learn } = useExplorer();
  const pathname = usePathname();
  useEffect(() => {
    if (value === undefined) return;
    setHere({ pathname, value });
  }, [value, pathname, setHere]);
  const key = folders?.map((f) => `${f.path}:${f.total}:${f.needs}`).join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the folders
  useEffect(() => {
    if (path !== undefined && path !== "" && folders) learn(path, folders);
  }, [path, key, learn]);
  return null;
}

const KIND_NOUN = "file";

/** A root's or a folder's count, quiet at the row's end; green when it waits for the person. */
function Count({ n, waiting = false }: { n: number; waiting?: boolean }) {
  if (n === 0) return null;
  return (
    <span
      className={
        waiting
          ? "ml-auto pl-2 text-xs font-medium text-primary tabular-nums"
          : "ml-auto pl-2 text-xs text-muted-foreground tabular-nums"
      }
    >
      {n.toLocaleString("en-US")}
    </span>
  );
}

/** A chevron inside a row that is a link: it opens the branch, and doesn't follow the link. */
const stay = (e: React.MouseEvent) => e.preventDefault();

/**
 * The tree: Needs you, Concepts with its folders at every depth, Files
 * with its kinds, and History. Every row is a link to its place; a
 * folder's chevron opens it, reading its folders the first time (one
 * counted call, kept). The place the screen shows is marked, and the way
 * down to it is open.
 */
function ExplorerTree() {
  const { roots, known, learn, here } = useExplorer();
  const pathname = usePathname();
  const value =
    (here && here.pathname === pathname ? here.value : null) ?? placeOf(pathname)?.value ?? null;
  const [expanded, setExpanded] = useState<string[]>(["concepts"]);
  const [tz, setTz] = useState(0);
  useEffect(() => setTz(new Date().getTimezoneOffset()), []);
  const asked = useRef(new Set<string>());
  const load = useCallback(
    async (path: string) => {
      if (asked.current.has(path)) return;
      asked.current.add(path);
      try {
        learn(path, await folderChildren(path));
      } catch (exc) {
        asked.current.delete(path);
        throw exc;
      }
    },
    [learn],
  );
  // The way down to where the screen is stays open; a folder above it the
  // tree hasn't read (a link straight to a deep folder) is read once.
  const folder = value ? folderOfValue(value) : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new place only
  useEffect(() => {
    if (!value) return;
    const root = value.split("/")[0] as string;
    const open = [root];
    if (folder) {
      for (const p of [...ancestors(folder), folder]) open.push(`concepts/${p}`);
      for (const p of ancestors(folder)) if (!known[p]) void load(p).catch(() => {});
    }
    setExpanded((was) => [...new Set([...was, ...open])]);
  }, [value]);

  const folders = (list: TreeFolder[]): ReactNode =>
    list.map((f) => {
      const inside = known[f.path];
      const branch = f.total > f.count;
      const item = `concepts/${f.path}`;
      const open = expanded.includes(item);
      return (
        <TreeItem key={f.path} value={item} branch={branch} label={f.name}>
          <TreeItemLabel
            render={
              <NavLink
                href={folderHref(f.path)}
                prefetch={false}
                aria-label={folderLabel(f.name, f.total)}
              />
            }
          >
            {branch ? <TreeItemIndicator onClick={stay} /> : <TreeItemSpacer />}
            {open && branch ? <FolderOpen /> : <Folder />}
            <span className="truncate">{f.name}</span>
            {f.needs > 0 && (
              <span
                title={`${counted(f.needs, "item")} in it need you`}
                className="ml-auto size-1.5 shrink-0 rounded-full bg-primary"
              />
            )}
            <LinkPending />
          </TreeItemLabel>
          {inside && inside.length > 0 && <TreeGroup>{folders(inside)}</TreeGroup>}
        </TreeItem>
      );
    });

  return (
    <Tree
      aria-label="Library"
      current={value}
      expanded={expanded}
      onExpandedChange={(next: string[]) => setExpanded(next)}
      expandOnPress={false}
      loadChildren={(item: string) => {
        const path = folderOfValue(item);
        return path ? load(path) : undefined;
      }}
    >
      <TreeItem value="needs" label="Needs you">
        <TreeItemLabel
          render={
            <NavLink
              href={NEEDS}
              prefetch={false}
              aria-label={`Needs you, ${counted(roots.needs, "item")}`}
            />
          }
        >
          <TreeItemSpacer />
          <Inbox />
          <span className="truncate">Needs you</span>
          <Count n={roots.needs} waiting={roots.decides} />
          <LinkPending />
        </TreeItemLabel>
      </TreeItem>
      <TreeItem value="concepts" branch={roots.folders.length > 0} label="Concepts">
        <TreeItemLabel
          render={
            <NavLink
              href={CONCEPTS}
              prefetch={false}
              aria-label={`Concepts, ${counted(roots.concepts, "concept")}`}
            />
          }
        >
          {roots.folders.length > 0 ? <TreeItemIndicator onClick={stay} /> : <TreeItemSpacer />}
          <Library />
          <span className="truncate">Concepts</span>
          <Count n={roots.concepts} />
          <LinkPending />
        </TreeItemLabel>
        {roots.folders.length > 0 && <TreeGroup>{folders(roots.folders)}</TreeGroup>}
      </TreeItem>
      <TreeItem value="files" branch={roots.kinds.length > 1} label="Files">
        <TreeItemLabel
          render={
            <NavLink
              href={FILES}
              prefetch={false}
              aria-label={`Files, ${counted(roots.files, KIND_NOUN)}`}
            />
          }
        >
          {roots.kinds.length > 1 ? <TreeItemIndicator onClick={stay} /> : <TreeItemSpacer />}
          <Paperclip />
          <span className="truncate">Files</span>
          <Count n={roots.files} />
          <LinkPending />
        </TreeItemLabel>
        {roots.kinds.length > 1 && (
          <TreeGroup>
            {roots.kinds.map((k) => (
              <TreeItem key={k.kind} value={`files/${k.kind}`} label={k.label}>
                <TreeItemLabel
                  render={
                    <NavLink
                      href={filesHref(k.kind)}
                      prefetch={false}
                      aria-label={folderLabel(k.label, k.count, KIND_NOUN)}
                    />
                  }
                >
                  <TreeItemSpacer />
                  <FileText />
                  <span className="truncate">{k.label}</span>
                  <LinkPending />
                </TreeItemLabel>
              </TreeItem>
            ))}
          </TreeGroup>
        )}
      </TreeItem>
      <TreeItem value="history" label="History">
        <TreeItemLabel render={<NavLink href={historyHref(undefined, tz)} prefetch={false} />}>
          <TreeItemSpacer />
          <Clock />
          <span className="truncate">History</span>
          <LinkPending />
        </TreeItemLabel>
      </TreeItem>
    </Tree>
  );
}
