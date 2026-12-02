import type { Metadata } from "next";
import { FolderPane, type FolderParams } from "@/components/folder-pane";
import { nameOf } from "@/lib/explorer";

type Props = { params: Promise<{ path: string[] }>; searchParams: Promise<FolderParams> };

const pathOf = (segments: string[]) => segments.map(decodeURIComponent).join("/");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${nameOf(pathOf((await params).path))} | librocat` };
}

/** A folder of Concepts, at any depth: `/dashboard/folders/deploys/runbooks`. */
export default async function FolderPage({ params, searchParams }: Props) {
  const [{ path }, sp] = await Promise.all([params, searchParams]);
  return <FolderPane path={pathOf(path)} params={sp} />;
}
