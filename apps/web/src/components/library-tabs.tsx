"use client";

import { createContext, type ReactNode, useContext, useEffect, useState } from "react";

export type LibraryShow = "concepts" | "files";

type View = {
  /** What the list shows: the concepts' timeline, or the files. */
  show: LibraryShow;
  setShow: (show: LibraryShow) => void;
  /** What's typed in the search box: it narrows the rows already here, as you type. */
  typed: string;
  setTyped: (typed: string) => void;
};

const ViewContext = createContext<View>({
  show: "concepts",
  setShow: () => {},
  typed: "",
  setTyped: () => {},
});

/** The main screen's view: what it shows and what's typed, for the toolbar and the list. */
export const useLibraryView = () => useContext(ViewContext);

/**
 * The main screen's one list, concepts or files, with no tabs: the toolbar's
 * Filter picks which (`?tab=` in the address, so a link opens on it and a
 * refresh keeps it), and switching asks the server nothing. Both views stay
 * mounted, so an open concept or a typed search survives the switch.
 */
export function LibraryView({
  initial,
  toolbar,
  concepts,
  files,
}: {
  initial: LibraryShow;
  toolbar: ReactNode;
  concepts: ReactNode;
  files: ReactNode;
}) {
  const [show, setShowState] = useState<LibraryShow>(initial);
  const [typed, setTyped] = useState("");
  // A new address (a filter, a link) may name the other view. The view
  // opened on goes in the address, so a decision's re-render stays on it.
  useEffect(() => {
    setShowState(initial);
    const url = new URL(window.location.href);
    if (!url.searchParams.has("tab")) {
      url.searchParams.set("tab", initial);
      window.history.replaceState(null, "", url);
    }
  }, [initial]);
  const setShow = (next: LibraryShow) => {
    setShowState(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };
  return (
    <ViewContext.Provider value={{ show, setShow, typed, setTyped }}>
      <div className="flex flex-col gap-section">
        {toolbar}
        <div hidden={show !== "concepts"}>{concepts}</div>
        <div hidden={show !== "files"}>{files}</div>
      </div>
    </ViewContext.Provider>
  );
}
