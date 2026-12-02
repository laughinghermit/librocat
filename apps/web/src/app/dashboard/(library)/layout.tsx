import { ErrorAlert } from "@/components/error-alert";
import { ExplorerShell } from "@/components/explorer";
import { getTree } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

/**
 * The Library is a file explorer (docs/design.md, "The explorer"): this
 * layout is its shell, the folders' tree beside the open place, and stays
 * as the person moves. It reads the tree's four roots in one counted call
 * (the page under it shares the read within a request); each page then
 * makes the one call for its own place.
 */
export default async function LibraryLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const { data: tree, error } = await getTree();
  if (!tree) {
    return (
      <div className="frame pt-section">
        <ErrorAlert>{error ?? "The library couldn't be read."}</ErrorAlert>
      </div>
    );
  }
  return (
    <ExplorerShell
      roots={{
        needs: tree.needs.count,
        concepts: tree.concepts.total,
        folders: tree.concepts.folders,
        files: tree.files.total,
        kinds: tree.files.kinds,
        decides: tree.decides && tree.role !== "reader",
        reader: tree.role === "reader",
        canSaveLinks: tree.canSaveLinks,
      }}
    >
      {children}
    </ExplorerShell>
  );
}
