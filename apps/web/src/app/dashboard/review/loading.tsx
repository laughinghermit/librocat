import { PageHeader } from "@/components/page-header";
import { ListRowSkeleton, Loading, ROWS } from "@/components/page-skeleton";
import { ItemGroup } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";

// Needs you while it loads: its title, a toolbar, and a few rows.
export default function NeedsYouLoading() {
  return (
    <Loading>
      <PageHeader
        title="Needs you"
        description="Agents' change requests, and what Libro found on its review shelf."
      />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-8 min-w-48 flex-1 rounded-lg" />
          <Skeleton className="h-8 w-20 rounded-lg" />
        </div>
        <ItemGroup>
          {ROWS.slice(0, 4).map((k) => (
            <ListRowSkeleton key={k} />
          ))}
        </ItemGroup>
      </div>
    </Loading>
  );
}
