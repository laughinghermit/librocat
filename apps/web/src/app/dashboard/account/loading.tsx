import { PageHeader } from "@/components/page-header";
import { ItemSkeleton, Loading } from "@/components/page-skeleton";
import { Screen } from "@/components/screen";
import { Section, Sections } from "@/components/section";
import { SettingsNav } from "@/components/settings-nav";
import { ItemGroup } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { selfHost } from "@/lib/self-host";

// Settings › Account while it loads: its sections, Name, Email and Danger
// zone, in their own words where they're always the same.
export default function AccountLoading() {
  return (
    <Loading>
      <Screen wide>
        <PageHeader title="Settings" />
        <SettingsNav selfHost={selfHost} />
        <Sections>
          <Section title="Name">
            <Skeleton className="h-8 w-full max-w-md rounded-lg" />
          </Section>
          <Section title="Email">
            <ItemGroup>
              <ItemSkeleton outline={false} media={false} title="Libro's report" />
            </ItemGroup>
          </Section>
          <Section title="Danger zone" description="This can't be undone.">
            <ItemGroup>
              <ItemSkeleton
                outline={false}
                media={false}
                title="Delete your account"
                description="Your account and every library you own go, for good."
              />
            </ItemGroup>
          </Section>
        </Sections>
      </Screen>
    </Loading>
  );
}
