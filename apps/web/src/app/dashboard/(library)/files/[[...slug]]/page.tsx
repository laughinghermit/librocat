import { FilesPane, FileView } from "@/components/files-pane";

export const metadata = { title: "Files | librocat" };

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{
    part?: string;
    done?: string;
    after?: string;
    from?: string;
    error?: string;
  }>;
};

/** Files (`/dashboard/files`), one kind (`/pdf`), or one kept file alone (`/pdf/<id>`; `/all/<id>` when its kind isn't known). */
export default async function FilesPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [kind, id] = (slug ?? []).map(decodeURIComponent);
  if (id) return <FileView id={id} part={sp.part} done={sp.done} />;
  return <FilesPane kind={kind === "all" ? undefined : kind} params={sp} />;
}
