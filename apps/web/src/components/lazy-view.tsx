"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

/**
 * A row's view, fetched once when it's first wanted: on hover (a pointer
 * that can hover; a phone never does), or on open. The hover starts the
 * fetch, so the open usually finds it ready: at most one request a row, the
 * top bar's rule (AGENTS.md "Requests cost"). `ready`: a view the page
 * already brought.
 *
 * Opening never shows grey placeholders: `ask()` opens the row once its view
 * is here (`open`), and meanwhile `pending` is true, for the row's thin
 * line (PendingBar), as a link shows its page coming.
 */
export function useLazyView(load: (() => Promise<ReactNode>) | null, ready?: ReactNode) {
  const [view, setView] = useState<ReactNode>(ready ?? null);
  const [loading, setLoading] = useState(false);
  const [wanted, setWanted] = useState(false);
  const started = useRef<Promise<void> | null>(ready ? Promise.resolve() : null);
  const warm = () => {
    if (!load || started.current) return;
    setLoading(true);
    started.current = load()
      .then((v) => {
        setView(v);
        setLoading(false);
      })
      .catch(() => {
        // A failed fetch tries again on the next open; the row stays closed.
        started.current = null;
        setLoading(false);
        setWanted(false);
      });
  };
  const has = view !== null && view !== undefined;
  // Asked to open before the view came: it opens the moment it does.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (wanted && has) {
      setWanted(false);
      setOpened(true);
    }
  }, [wanted, has]);
  return {
    view,
    setView,
    warm,
    /** Ask to open: at once if the view is here, else when it comes. */
    ask: () => {
      if (has) return true;
      setWanted(true);
      warm();
      return false;
    },
    /** The view came after `ask()`: open now (then call `settle()`). */
    arrived: opened,
    settle: () => setOpened(false),
    /** Cancel an open still waiting for its view. */
    cancel: () => setWanted(false),
    pending: wanted && (loading || !has),
    /** Hover handler: only for a mouse or a pen, never a touch's emulated hover. */
    onPointerEnter: (e: { pointerType: string }) => {
      if (e.pointerType !== "touch") warm();
    },
  };
}
