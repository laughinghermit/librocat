import { CodingAgentsCard, DesktopAgentsCard, EveryAgentCard } from "@/components/connect-cards";
import { ConnectedAgents } from "@/components/connected-agents";
import { CopyField } from "@/components/copy-button";
import { DoneToast } from "@/components/done-toast";
import { PageHeader } from "@/components/page-header";
import { Section, Sections } from "@/components/section";
import { SortOrder } from "@/components/sort-order";
import { getAgents, mcpUrl } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { connectPage } from "@/lib/site";

export const metadata = { title: "Connect | librocat" };

// One page, led by its one line: librocat's MCP address, which every agent
// takes. Then the agents already connected (an old `?tab=agents` link lands
// here too), and each kind of agent's own way to add it, step by step. The
// same on every library: an agent's person picks its library when it signs
// in (/consent, the open one checked).
export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; sort?: string }>;
}) {
  await requireSession();
  const [remote, { data: agents }, { page, sort }] = await Promise.all([
    mcpUrl(),
    getAgents(),
    searchParams,
  ]);
  // Yours first, then your teammates', each last used first (agents.list);
  // oldest first reverses each, so yours still lead.
  const all = agents ?? [];
  const listed =
    sort === "oldest"
      ? [...all.filter((a) => a.you).reverse(), ...all.filter((a) => !a.you).reverse()]
      : all;

  return (
    <>
      <PageHeader title="Connect an agent" description={connectPage.description} />
      <DoneToast messages={{ created: "Library created. Connect an agent to it here." }} />
      <Sections>
        <Section
          title="One line, every agent"
          description="Add this address as an MCP server in any agent."
        >
          <CopyField value={remote} counted={{ method: "mcp", where: "connect" }} />
        </Section>

        <Section
          id="agents"
          title={connectPage.agents.title}
          description={connectPage.agents.description}
          action={all.length > 1 ? <SortOrder /> : undefined}
        >
          <ConnectedAgents agents={listed} page={Number(page) || 1} />
        </Section>

        <Section title="Step by step" description="Each agent's own way to add it.">
          <div className="flex flex-col gap-6">
            <CodingAgentsCard remote={remote} />
            <DesktopAgentsCard remote={remote} />
            <EveryAgentCard remote={remote} />
          </div>
        </Section>
      </Sections>
    </>
  );
}
