import { PageHeader } from "@/components/page-header";
import { Loading, ROWS } from "@/components/page-skeleton";
import { Block, Rows, Screen } from "@/components/screen";
import { Skeleton } from "@/components/ui/skeleton";

// Home while it loads: its title, then the Agents block with gray where the
// people will be. Needs you shows only when something waits, so it isn't
// guessed at here.
export default function HomeLoading() {
  return (
    <Loading>
      <Screen>
        <PageHeader title="Home" />
        <Block title="Agents" action={<Skeleton className="h-8 w-36 rounded-lg" />}>
          <Rows>
            {ROWS.slice(0, 2).map((k) => (
              <li key={k} className="flex items-center gap-3 py-3">
                <Skeleton className="size-6 rounded-full" />
                <div className="flex flex-1 flex-col gap-1.5 py-0.5">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3.5 w-56 max-w-full" />
                </div>
              </li>
            ))}
          </Rows>
        </Block>
      </Screen>
    </Loading>
  );
}
