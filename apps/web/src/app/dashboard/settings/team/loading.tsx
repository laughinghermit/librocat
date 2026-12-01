import { PageHeader } from "@/components/page-header";
import { ItemSkeleton, Loading } from "@/components/page-skeleton";
import { Screen } from "@/components/screen";
import { Section, Sections } from "@/components/section";
import { SettingsNav } from "@/components/settings-nav";
import { ItemGroup } from "@/components/ui/item";
import { selfHost } from "@/lib/self-host";

// Settings › Team while it loads: the tabs, then the members.
export default function TeamLoading() {
  return (
    <Loading>
      <Screen wide>
        <PageHeader title="Settings" />
        <SettingsNav selfHost={selfHost} />
        <Sections>
          <Section title="Members">
            <ItemGroup>
              <ItemSkeleton outline={false} action={false} />
            </ItemGroup>
          </Section>
        </Sections>
      </Screen>
    </Loading>
  );
}
