import { HeaderSkeleton, ItemSkeleton, Loading, ROWS } from "@/components/page-skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// A change request while it loads: its title, the card with its decision,
// and its body's lines.
export default function ChangeLoading() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div className="flex flex-col gap-6">
        <Card>
          <CardContent>
            <ItemSkeleton media={false} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-2">
            {ROWS.slice(0, 5).map((k) => (
              <Skeleton key={k} className="inline-block h-3.5 w-full align-middle" />
            ))}
          </CardContent>
        </Card>
      </div>
    </Loading>
  );
}
