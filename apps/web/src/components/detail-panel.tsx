"use client";

import { type ReactNode, useState, useSyncExternalStore } from "react";
import {
  Drawer,
  DrawerBody,
  DrawerDone,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerPanelDescription,
  DrawerPanelTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";

/** What a row's panel shows: one line under its title, its text and facts, and its actions. */
export type Panel = {
  description?: ReactNode;
  body: ReactNode;
  footer?: ReactNode;
  /** It will read differently soon (a file still being read): not kept for the session. */
  settling?: boolean;
};

const WIDE = "(min-width: 48rem)";
const watch = (run: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", run);
  return () => mq.removeEventListener("change", run);
};

/**
 * A row's details, beside the list it's in (shadcn's data-table Drawer on
 * UI SDK's): a concept read whole, a kept file's preview, a Needs-you
 * item and its decision. From the right on a wide screen, where the list
 * stays usable behind it (another row swaps what it shows); a sheet from
 * the bottom on a phone. Header: the title and one line; a body that
 * scrolls; a footer of actions ending in Done. Escape and Done close it.
 * `panel` null: on its way (one read, when the row opens).
 */
export function DetailPanel({
  title,
  panel,
  onClose,
}: {
  /** The open row's name; null: closed. */
  title: string | null;
  panel: Panel | null;
  onClose: () => void;
}) {
  const wide = useSyncExternalStore(
    watch,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
  // While it closes, it keeps the name it had.
  const [named, setNamed] = useState(title ?? "");
  if (title !== null && title !== named) setNamed(title);
  return (
    <Drawer
      side={wide ? "right" : "bottom"}
      // Beside the page on a wide screen: the list behind scrolls and its rows press.
      modal={!wide}
      open={title !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerPanel side={wide ? "right" : "bottom"} aria-label={`Details: ${named}`}>
        <DrawerHeader>
          <DrawerPanelTitle>{named}</DrawerPanelTitle>
          <DrawerPanelDescription>{panel?.description}</DrawerPanelDescription>
        </DrawerHeader>
        <DrawerBody>{panel ? panel.body : <Spinner />}</DrawerBody>
        <DrawerFooter>
          {panel?.footer}
          <DrawerDone>Done</DrawerDone>
        </DrawerFooter>
      </DrawerPanel>
    </Drawer>
  );
}
