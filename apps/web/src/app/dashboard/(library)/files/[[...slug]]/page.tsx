import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FileView, filePage } from "@/components/file-view";
import { FilesPane } from "@/components/files-pane";
import { fileHref } from "@/lib/explorer";

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{
    open?: string;
    done?: string;
    after?: string;
    from?: string;
    error?: string;
  }>;
};

/** A file's own name in the tab, as a concept's is (the page's one read, shared). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [, id] = ((await params).slug ?? []).map(decodeURIComponent);
  if (!id) return { title: "Files | librocat" };
  const { data } = await filePage(id);
  return { title: `${data?.title || "File"} | librocat` };
}

/**
 * Files (`/dashboard/files`), one kind (`/pdf`), or a kept file, the
 * document alone in the pane (`/pdf/<id>`; `/all/<id>` when the kind isn't
 * known: the page reads it either way, and tells the tree its kind). A row
 * once opened beside its list (`?open=<id>`) goes to the file's address.
 */
export default async function FilesPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [kind, id] = (slug ?? []).map(decodeURIComponent);
  if (id) return <FileView id={id} done={sp.done} />;
  if (sp.open) redirect(fileHref(sp.open, kind || "all"));
  return <FilesPane kind={kind === "all" ? undefined : kind} params={sp} />;
}
