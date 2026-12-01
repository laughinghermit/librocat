import { HeaderSkeleton, ItemSkeleton, Loading } from "@/components/page-skeleton";
import { Section, Sections } from "@/components/section";
import { ItemGroup } from "@/components/ui/item";

// Team while it loads: its title, then the members.
export default function TeamLoading() {
  return (
    <Loading>
      <HeaderSkeleton title="Team" />
      <Sections>
        <Section title="Members">
          <ItemGroup>
            <ItemSkeleton outline={false} action={false} />
          </ItemGroup>
        </Section>
      </Sections>
    </Loading>
  );
}
