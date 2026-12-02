"use client";

import { PanelRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { agentMark } from "@/lib/agent-policy";

/** Whether the facts side bar is shown where there's room, remembered in this browser. */
const KEY = "librocat:facts";

// One state for the header row's button and the side bar it shows: `shown`, the
// person's choice on a wide window; `sheet`, the drawer open on a narrower one.
const state = { sheet: false };
const listeners = new Set<() => void>();
const subscribe = (run: () => void) => {
  listeners.add(run);
  return () => {
    listeners.delete(run);
  };
};
const tell = () => {
  for (const run of listeners) run();
};
const shown = () => {
  try {
    return window.localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
};
function setShown(next: boolean) {
  try {
    window.localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // Not remembered, then.
  }
  tell();
}
function setSheet(next: boolean) {
  state.sheet = next;
  tell();
}

/** Whether the window is at least `query` wide; true on the server. */
function useMedia(query: string) {
  return useSyncExternalStore(
    (run) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", run);
      return () => mq.removeEventListener("change", run);
    },
    () => window.matchMedia(query).matches,
    () => true,
  );
}

const ROOMY = "(min-width: 80rem)";
const useShown = () => useSyncExternalStore(subscribe, shown, () => true);
const useSheet = () =>
  useSyncExternalStore(
    subscribe,
    () => state.sheet,
    () => false,
  );

/**
 * The header row's last button, the side bar button's mirror: it shows or
 * hides a file's facts. A phone has none: the facts are under the text.
 */
export function FactsToggle() {
  const roomy = useMedia(ROOMY);
  const open = useShown();
  const sheet = useSheet();
  return (
    <span className="flex shrink-0 items-center gap-2 max-md:hidden">
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Details"
        title={(roomy ? open : sheet) ? "Hide details" : "Show details"}
        aria-expanded={roomy ? open : sheet}
        className="-mr-1.5"
        {...agentMark("library.row")}
        onClick={() => (window.matchMedia(ROOMY).matches ? setShown(!shown()) : setSheet(true))}
      >
        <PanelRight />
      </Button>
    </span>
  );
}

/**
 * A file's facts, the explorer's right side bar (shadcn's sidebar-15, the
 * right one): what the open document is filed as and tied to, in a narrow
 * column the pane's full height with a hairline on its left, scrolling by
 * itself. From `xl` it is there unless the person hid it (remembered in
 * this browser); from `md` to `xl` it is closed, and the header row's
 * button opens it as a drawer from the right; on a phone it is a
 * "Details" part under the text.
 */
export function FactsSide({ children }: { children: ReactNode }) {
  const tablet = useMedia("(min-width: 48rem)");
  const roomy = useMedia(ROOMY);
  const open = useShown();
  const sheet = useSheet();
  const pathname = usePathname();
  // Another file starts with the drawer closed.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new address
  useEffect(() => () => setSheet(false), [pathname]);
  if (tablet && !roomy) {
    return (
      <Drawer side="right" open={sheet} onOpenChange={setSheet}>
        <DrawerContent side="right">
          <DrawerTitle>Details</DrawerTitle>
          <DrawerDescription>What this file is filed as and tied to.</DrawerDescription>
          <div className="px-2 pb-2">{children}</div>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <aside
      aria-label="Details"
      data-slot="facts-side"
      data-closed={roomy && !open ? "" : undefined}
      className="scroll-quiet shrink-0 px-4 py-6 max-md:border-t md:w-72 md:overflow-y-auto md:border-l md:py-4 md:max-xl:hidden xl:data-closed:hidden print:hidden"
    >
      <h2 className="type-heading pb-3 md:hidden">Details</h2>
      {children}
    </aside>
  );
}
