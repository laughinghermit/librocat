import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FolderPane, type FolderParams } from "@/components/folder-pane";
import { nameOf } from "@/lib/explorer";
import { conceptHref } from "@/lib/hrefs";

type Props = { params: Promise<{ path: string[] }>; searchParams: Promise<FolderParams> };

const pathOf = (segments: string[]) => segments.map(decodeURIComponent).join("/");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${nameOf(pathOf((await params).path))} | librocat` };
}

/** A folder of Concepts, at any depth: `/dashboard/folders/deploys/runbooks`. */
export default async function FolderPage({ params, searchParams }: Props) {
  const [{ path }, sp] = await Promise.all([params, searchParams]);
  // A row once opened beside its list (`?open=<id>`): the concept's own address.
  if (sp.open) redirect(conceptHref(sp.open));
  return <FolderPane path={pathOf(path)} params={sp} />;
}
