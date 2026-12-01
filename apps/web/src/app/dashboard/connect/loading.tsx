import { PageHeader } from "@/components/page-header";
import { FieldSkeleton, ItemSkeleton, Loading } from "@/components/page-skeleton";
import { Section, Sections } from "@/components/section";
import { ItemGroup } from "@/components/ui/item";
import { connectPage } from "@/lib/site";

// Connect while it loads: its one line, with a gray field where the address
// will be, then the agents, with a gray row.
export default function ConnectLoading() {
  return (
    <Loading>
      <PageHeader title="Connect an agent" description={connectPage.description} />
      <Sections>
        <Section
          title="One line, every agent"
          description="Add this address as an MCP server in any agent."
        >
          <FieldSkeleton />
        </Section>
        <Section title={connectPage.agents.title} description={connectPage.agents.description}>
          <ItemGroup>
            <ItemSkeleton outline={false} />
          </ItemGroup>
        </Section>
      </Sections>
    </Loading>
  );
}
