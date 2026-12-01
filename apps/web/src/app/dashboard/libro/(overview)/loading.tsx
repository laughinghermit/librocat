import { HeaderSkeleton, ItemSkeleton, Loading } from "@/components/page-skeleton";

// The changes waiting while they load: the page's title and a row.
export default function ChangesLoading() {
  return (
    <Loading>
      <HeaderSkeleton title="Changes" />
      <ItemSkeleton media={false} />
    </Loading>
  );
}
