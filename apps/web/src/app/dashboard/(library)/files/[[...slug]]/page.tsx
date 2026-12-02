import { notFound, redirect } from "next/navigation";
import { FilesPane } from "@/components/files-pane";
import { fileHref } from "@/lib/explorer";
import { readSource } from "@/lib/librocat";

export const metadata = { title: "Files | librocat" };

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

/**
 * Files (`/dashboard/files`) or one kind (`/pdf`), a kept file's panel open
 * with `?open=<id>`. A file has no page: its old address (`/pdf/<id>`, or
 * `/all/<id>` when the kind isn't known, which is read first) goes to its
 * kind with its panel open.
 */
export default async function FilesPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [kind, id] = (slug ?? []).map(decodeURIComponent);
  if (id) {
    let of = kind;
    if (!of || of === "all") {
      const { data } = await readSource(id);
      if (!data) notFound();
      of = data.kind;
    }
    redirect(`${fileHref(id, of)}${sp.done ? `&done=${encodeURIComponent(sp.done)}` : ""}`);
  }
  return <FilesPane kind={kind === "all" ? undefined : kind} params={sp} />;
}
