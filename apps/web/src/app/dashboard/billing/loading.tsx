import { PageHeader } from "@/components/page-header";
import { Loading, MeterSkeleton } from "@/components/page-skeleton";
import { Screen } from "@/components/screen";
import { Section, Sections } from "@/components/section";
import { SettingsNav } from "@/components/settings-nav";

// Settings › Billing while it loads: usage first, as the page has it, with
// bars where the counts will be. The plan's own sections come in below it.
export default function BillingLoading() {
  return (
    <Loading>
      <Screen wide>
        <PageHeader title="Settings" />
        <SettingsNav />
        <Sections>
          <Section title="Usage">
            <div className="flex flex-col gap-5">
              <MeterSkeleton />
              <MeterSkeleton />
            </div>
          </Section>
        </Sections>
      </Screen>
    </Loading>
  );
}
