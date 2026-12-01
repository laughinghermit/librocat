import { PageHeader } from "@/components/page-header";
import { ButtonSkeleton, FieldSkeleton, ItemSkeleton, Loading } from "@/components/page-skeleton";
import { Screen } from "@/components/screen";
import { Section, Sections } from "@/components/section";
import { SettingsNav } from "@/components/settings-nav";
import { ItemGroup } from "@/components/ui/item";
import { selfHost } from "@/lib/self-host";

// Settings › Library while it loads: the same sections, in their own words.
export default function LibrarySettingsLoading() {
  return (
    <Loading>
      <Screen wide>
        <PageHeader title="Settings" />
        <SettingsNav selfHost={selfHost} />
        <Sections>
          <Section title="Name">
            <div className="flex max-w-md gap-2">
              <FieldSkeleton />
              <ButtonSkeleton />
            </div>
          </Section>
          <Section title="Your data">
            <ItemGroup>
              <ItemSkeleton
                outline={false}
                media={false}
                title="Export"
                description="Download everything as Markdown, with your files."
              />
              <ItemSkeleton
                outline={false}
                media={false}
                title="Import"
                description="Add the concepts and files from an export."
              />
            </ItemGroup>
          </Section>
          <Section title="Danger zone" description="These can't be undone.">
            {/* Gray, not words: which of Empty, Leave, and Delete you get depends on your role. */}
            <ItemGroup>
              <ItemSkeleton outline={false} media={false} />
              <ItemSkeleton outline={false} media={false} />
            </ItemGroup>
          </Section>
        </Sections>
      </Screen>
    </Loading>
  );
}
