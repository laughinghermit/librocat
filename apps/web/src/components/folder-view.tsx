import { TabLink } from "@/components/tab-link";

/**
 * A Concepts folder's List | Read: the folder as rows, or read as one page
 * (`?view=read`). List is where a folder always opens; Read is an address,
 * and nothing is remembered.
 */
export function FolderView({
  name,
  list,
  read,
  view,
}: {
  /** The folder's name, for what an agent hears: "Read deploys as one page". */
  name: string;
  list: string;
  read: string;
  view: "list" | "read";
}) {
  return (
    <nav aria-label="View" className="flex gap-1 print:hidden">
      <TabLink
        href={list}
        current={view === "list"}
        variant="pill"
        size="sm"
        control="library.view"
        label={`List ${name}`}
      >
        List
      </TabLink>
      <TabLink
        href={read}
        current={view === "read"}
        variant="pill"
        size="sm"
        control="library.view"
        label={`Read ${name} as one page`}
      >
        Read
      </TabLink>
    </nav>
  );
}
