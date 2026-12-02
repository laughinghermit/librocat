import { requireSession } from "@/lib/require-session";

/**
 * The Library's places (docs/design.md, "The explorer"). The shell around
 * them, the side bar and the pane, is the dashboard's own layout; each
 * page here makes the one call for its own place.
 */
export default async function LibraryLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return children;
}
