import { PageHeader } from "@/components/page-header";
import { FieldSkeleton, Loading } from "@/components/page-skeleton";
import { Screen } from "@/components/screen";
import { Skeleton } from "@/components/ui/skeleton";
import { connectPage } from "@/lib/site";

// Connect while it loads: its title and line, the row of tabs, and a gray
// field where the first agent's command will be.
export default function ConnectLoading() {
  return (
    <Loading>
      <Screen>
        <PageHeader title="Connect an agent" description={connectPage.panel} />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-8 w-full max-w-lg rounded-lg" />
          <FieldSkeleton />
        </div>
      </Screen>
    </Loading>
  );
}
