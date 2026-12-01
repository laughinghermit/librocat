import { redirect } from "next/navigation";
import { CodingAgentsCard, DesktopAgentsCard, EveryAgentCard } from "@/components/connect-cards";
import { CopyField } from "@/components/copy-button";
import { Section, Sections } from "@/components/section";
import { SitePage } from "@/components/site-chrome";
import { selfHost } from "@/lib/self-host";
import { connectPage, MCP_URL } from "@/lib/site";

export const metadata = {
  title: "Connect an agent | librocat",
  description:
    "Add librocat's MCP server to Claude Code, Codex, Grok Build, and GitHub Copilot, to every agent at once with MCP + Skills, and to Claude Desktop, the ChatGPT app, and Grok Bot.",
  alternates: { canonical: "/connect" },
};

/**
 * Every way to connect, in public, at librocat.com's address (the landing
 * page's "See every way to connect"): led by the one line every agent takes,
 * like the dashboard's Connect, then each agent's own steps.
 */
export default function PublicConnectPage() {
  // A self-hosted librocat has its own address, which its dashboard's Connect shows.
  if (selfHost) redirect("/dashboard/connect");
  return (
    <SitePage wide title="Connect an agent" lede={connectPage.description}>
      <Sections>
        <Section
          title="One line, every agent"
          description="Add this address as an MCP server in any agent."
        >
          <CopyField value={MCP_URL} counted={{ method: "mcp", where: "landing" }} />
        </Section>
        <Section title="Step by step" description="Each agent's own way to add it.">
          <div className="flex flex-col gap-section">
            <CodingAgentsCard remote={MCP_URL} where="landing" />
            <DesktopAgentsCard remote={MCP_URL} where="landing" />
            <EveryAgentCard remote={MCP_URL} where="landing" />
          </div>
        </Section>
      </Sections>
    </SitePage>
  );
}
