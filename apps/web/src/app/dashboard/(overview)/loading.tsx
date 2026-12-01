import { ButtonSkeleton, HeaderSkeleton, ItemSkeleton, Loading } from "@/components/page-skeleton";
import { Section, Sections } from "@/components/section";
import { ItemGroup } from "@/components/ui/item";

// Home while it loads: its title, then its sections in their own words,
// with gray where the numbers and the people will be.
export default function HomeLoading() {
  return (
    <Loading>
      <HeaderSkeleton title="Home" />
      <Sections>
        <Section title="What needs you" action={<ButtonSkeleton />} />
        <Section title="Same for everyone" action={<ButtonSkeleton />}>
          <ItemGroup>
            <ItemSkeleton outline={false} action={false} />
          </ItemGroup>
        </Section>
        <Section
          title="Always current"
          description="An agent sees a change on its next search."
          action={<ButtonSkeleton />}
        />
        <Section title="Switch freely" action={<ButtonSkeleton />} />
      </Sections>
    </Loading>
  );
}
