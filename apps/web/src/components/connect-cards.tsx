import { Fragment } from "react";
import { CopyField } from "@/components/copy-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  type CodingAgent,
  codingAgents,
  connectPage,
  desktopAgents,
  everyAgentCommands,
  STANDARDS,
  skillsLines,
} from "@/lib/site";
import { link } from "@/lib/utils";

type Where = "landing" | "connect";

/**
 * Connect's ways in (site.ts): the four coding agents and the desktop
 * agents, each adding librocat's MCP server its own way, then any other
 * agent, every one at once with a package manager. `remote`: the MCP address, librocat.com's
 * (every library of it: the agent's person picks one when it signs in) or a
 * self-hosted librocat's own.
 */
type Props = {
  remote: string;
  where?: Where;
  /** Under a tab that already names it (the dashboard's Connect): its line, without its heading. */
  bare?: boolean;
};

/** The hero's install: the four coding agents, each its own way. */
export function CodingTabs({ className }: { className?: string }) {
  const agents = codingAgents();
  return (
    <Tabs defaultValue={agents[0]?.agent} className={className}>
      {/* One row: on a phone it scrolls sideways rather than wrap a tab alone. */}
      <TabsList scroll aria-label="Coding agent">
        {agents.map((c) => (
          <TabsTrigger key={c.agent} value={c.agent}>
            {c.agent}
          </TabsTrigger>
        ))}
      </TabsList>
      {agents.map((c) => (
        // Each tab its own height: the hero puts nothing but one line under it.
        <TabsContent key={c.agent} value={c.agent} className="text-left">
          <AgentSteps agent={c} where="landing" />
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** The four coding agents, each adding the MCP server at `remote` its own way. */
export function CodingAgentsCard({ remote, where = "connect", bare }: Props) {
  const agents = codingAgents(remote);
  return (
    <Section
      title={connectPage.coding.title}
      description={connectPage.coding.description}
      bare={bare}
    >
      <Tabs defaultValue={agents[0]?.agent}>
        <TabsList aria-label="Coding agent">
          {agents.map((c) => (
            <TabsTrigger key={c.agent} value={c.agent}>
              {c.agent}
            </TabsTrigger>
          ))}
        </TabsList>
        {agents.map((c) => (
          <TabsContent key={c.agent} value={c.agent}>
            <AgentSteps agent={c} where={where} alt />
          </TabsContent>
        ))}
      </Tabs>
    </Section>
  );
}

/**
 * One coding agent's steps, each the same shape: its command or the config
 * entry to paste (and, with `alt`, on Connect, its other way), then a line on
 * the skills (the command that adds them, where the agent doesn't load them
 * from MCP).
 */
function AgentSteps({
  agent: c,
  where,
  alt = false,
}: {
  agent: CodingAgent;
  where: Where;
  alt?: boolean;
}) {
  const counted = { method: c.method, where };
  return (
    <Steps>
      <Step label={c.where}>
        {c.command && <CopyField value={c.command} command counted={counted} />}
        {c.config && <CopyField value={c.config.json} counted={counted} />}
      </Step>
      {alt && c.alt && (
        <Step label={c.alt.where}>
          <CopyField value={c.alt.config.json} counted={counted} />
        </Step>
      )}
      {c.skills ? (
        <Step label={skillsLines.separate(c.agent)}>
          <CopyField value={c.skills} command counted={{ method: "skills", where }} />
        </Step>
      ) : (
        <Note>{skillsLines.bundled}</Note>
      )}
    </Steps>
  );
}

/**
 * Any other agent: every one on this computer at once, one tab per package
 * manager, the MCP server into every agent add-mcp finds, then the skills as files for
 * the agents that don't load them from the server.
 */
export function EveryAgentCard({ remote, where = "connect", bare }: Props) {
  const tabs = everyAgentCommands(remote);
  const text = connectPage.everyAgent;
  return (
    <Section title={text.title} description={text.description} bare={bare}>
      <Tabs defaultValue={tabs[0]?.pm}>
        <TabsList aria-label="Package manager">
          {tabs.map((t) => (
            <TabsTrigger key={t.pm} value={t.pm}>
              {t.pm}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((t) => (
          <TabsContent key={t.pm} value={t.pm}>
            <Steps>
              <Step label={<Linked text={text.mcp} />}>
                <CopyField value={t.mcp} command counted={{ method: "mcp", where }} />
              </Step>
              <Step label={<Linked text={text.skills} />}>
                <CopyField value={t.skills} command counted={{ method: "skills", where }} />
              </Step>
            </Steps>
          </TabsContent>
        ))}
      </Tabs>
    </Section>
  );
}

/**
 * The desktop agents that work on your computer: Claude Desktop, ChatGPT
 * Desktop, Grok Bot, each taking the MCP address as a connector, with a line
 * on how it gets the skills.
 */
export function DesktopAgentsCard({ remote, where = "connect", bare }: Props) {
  return (
    <Section
      title={connectPage.desktop.title}
      description={connectPage.desktop.description}
      bare={bare}
    >
      <Tabs defaultValue={desktopAgents[0].agent}>
        <TabsList aria-label="Desktop agent">
          {desktopAgents.map((d) => (
            <TabsTrigger key={d.agent} value={d.agent}>
              {d.agent}
            </TabsTrigger>
          ))}
        </TabsList>
        {desktopAgents.map((d) => (
          <TabsContent key={d.agent} value={d.agent}>
            <Step label={d.where}>
              <CopyField value={remote} counted={{ method: d.method, where }} />
              <Note>{d.skills}</Note>
            </Step>
          </TabsContent>
        ))}
      </Tabs>
    </Section>
  );
}

function Section({
  title,
  description,
  bare = false,
  children,
}: {
  title: string;
  description: string;
  bare?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-inner">
      <div className="flex flex-col gap-1">
        {!bare && <h3 className="type-heading">{title}</h3>}
        <Note>{description}</Note>
      </div>
      {children}
    </div>
  );
}

/**
 * Every way in, as the public Connect page lists them, in one place for the
 * dashboard's Connect (shadcn's Installation: tabs over the block to copy):
 * the kind of agent on line tabs (Coding agents, Desktop agents, Any other
 * agent), then that kind's own agents and steps. Any other agent leads
 * with the one address every agent takes, as the public page does.
 */
export function ConnectWays({ remote }: { remote: string }) {
  return (
    <Tabs defaultValue="coding">
      <TabsList variant="line" aria-label="Kind of agent">
        <TabsTrigger value="coding">{connectPage.coding.title}</TabsTrigger>
        <TabsTrigger value="desktop">{connectPage.desktop.title}</TabsTrigger>
        <TabsTrigger value="other">{connectPage.everyAgent.title}</TabsTrigger>
      </TabsList>
      <TabsContent value="coding">
        <CodingAgentsCard remote={remote} bare />
      </TabsContent>
      <TabsContent value="desktop">
        <DesktopAgentsCard remote={remote} bare />
      </TabsContent>
      <TabsContent value="other">
        <div className="flex flex-col gap-section">
          <Steps>
            <Step label={connectPage.oneLine}>
              <CopyField value={remote} counted={{ method: "mcp", where: "connect" }} />
            </Step>
          </Steps>
          <EveryAgentCard remote={remote} bare />
        </div>
      </TabsContent>
    </Tabs>
  );
}

/** The ways to connect, as steps: each a line saying where, then what to copy. */
export function Steps({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-inner">{children}</div>;
}

export function Step({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Note>{label}</Note>
      {children}
    </div>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

const STANDARD_NAMES = new RegExp(`(${Object.keys(STANDARDS).join("|")})`);

/** A line with each standard it names (site.ts STANDARDS) linked to the standard's own site. */
function Linked({ text }: { text: string }) {
  let at = 0;
  return text.split(STANDARD_NAMES).map((part) => {
    const key = at;
    at += part.length;
    const href = STANDARDS[part as keyof typeof STANDARDS];
    return href ? (
      <a key={key} href={href} className={link} rel="noreferrer">
        {part}
      </a>
    ) : (
      <Fragment key={key}>{part}</Fragment>
    );
  });
}
