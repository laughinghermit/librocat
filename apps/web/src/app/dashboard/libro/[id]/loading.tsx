import { HeaderSkeleton, ItemSkeleton, Loading, ROWS } from "@/components/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

// A change request while it loads: its title, the section with its
// decision, and its body's lines.
export default function ChangeLoading() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div className="flex flex-col gap-6">
        <ItemSkeleton media={false} />
        <div className="flex flex-col gap-2 border-t pt-6">
          {ROWS.slice(0, 5).map((k) => (
            <Skeleton key={k} className="inline-block h-3.5 w-full align-middle" />
          ))}
        </div>
      </div>
    </Loading>
  );
}
