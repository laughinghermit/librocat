"use client";

import { CopyField } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  codingAgents,
  connectPage,
  desktopAgents,
  everyAgentCommands,
  SKILLS_COMMAND,
  skillsLines,
} from "@/lib/site";

// One row of tabs that wraps onto a second on a phone, each tab its own height there.
const LIST = "flex-wrap group-data-horizontal/tabs:h-auto";
const TRIGGER = "h-auto after:hidden";

/** The desktop apps' own words for where the address goes (site.ts desktopAgents), shortened. */
const DESKTOP_WHERE: Record<(typeof desktopAgents)[number]["agent"], string> = {
  "Claude Desktop":
    "Claude Desktop or Cowork: Customize › Connectors › + Add › Add custom connector",
  "ChatGPT Desktop": "ChatGPT: Settings › MCP servers › Add server",
  "Grok Bot": "Grok Bot: ask it to add this address as an MCP server",
};

/**
 * Every way to connect an agent, in one row of tabs: the four coding
 * agents (each its own command or config entry, then the skills where it
 * doesn't load them from MCP), the desktop agents (the address as a
 * connector), and any other agent (the address, or every agent on this
 * computer at once). `remote`: this library's MCP address.
 */
export function ConnectTabs({ remote }: { remote: string }) {
  const coding = codingAgents(remote);
  const every = everyAgentCommands(remote)[0];
  return (
    <Tabs defaultValue={coding[0]?.agent}>
      <TabsList className={LIST}>
        {coding.map((c) => (
          <TabsTrigger key={c.agent} value={c.agent} className={TRIGGER}>
            {c.agent}
          </TabsTrigger>
        ))}
        <TabsTrigger value="desktop" className={TRIGGER}>
          Desktop
        </TabsTrigger>
        <TabsTrigger value="other" className={TRIGGER}>
          Any agent
        </TabsTrigger>
      </TabsList>
      {coding.map((c) => (
        <TabsContent key={c.agent} value={c.agent} className="mt-4">
          <Steps>
            <Step label={c.where}>
              {c.command && (
                <CopyField
                  value={c.command}
                  command
                  counted={{ method: c.method, where: "connect" }}
                />
              )}
              {c.config && (
                <CopyField value={c.config.json} counted={{ method: c.method, where: "connect" }} />
              )}
            </Step>
            {c.alt && (
              <Step label={c.alt.where}>
                <CopyField
                  value={c.alt.config.json}
                  counted={{ method: c.method, where: "connect" }}
                />
              </Step>
            )}
            {c.skills ? (
              <Step label={skillsLines.separate(c.agent)}>
                <CopyField
                  value={c.skills}
                  command
                  counted={{ method: "skills", where: "connect" }}
                />
              </Step>
            ) : (
              <Note>{skillsLines.bundled}</Note>
            )}
          </Steps>
        </TabsContent>
      ))}
      <TabsContent value="desktop" className="mt-4">
        <Steps>
          <Step label="Add this address as a connector:">
            <CopyField value={remote} counted={{ method: "mcp", where: "connect" }} />
          </Step>
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            {desktopAgents.map((d) => (
              <li key={d.agent}>{DESKTOP_WHERE[d.agent]}</li>
            ))}
          </ul>
          <Note>
            {desktopAgents[0].skills} Where another app doesn't, {SKILLS_COMMAND} adds them.
          </Note>
        </Steps>
      </TabsContent>
      <TabsContent value="other" className="mt-4">
        <Steps>
          <Step label="Add this address as an MCP server:">
            <CopyField value={remote} counted={{ method: "mcp", where: "connect" }} />
          </Step>
          {every && (
            <Step label="Or every agent on this computer at once, then the skills as files:">
              <CopyField value={every.mcp} command counted={{ method: "mcp", where: "connect" }} />
              <CopyField
                value={every.skills}
                command
                counted={{ method: "skills", where: "connect" }}
              />
            </Step>
          )}
        </Steps>
      </TabsContent>
    </Tabs>
  );
}

/**
 * Home's one filled button: it opens the ways to connect an agent over the
 * page. What's in it is rendered only while it's open, and reads nothing.
 */
export function ConnectButton({ remote }: { remote: string }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button />}>Connect an agent</DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Connect an agent</DialogTitle>
          <DialogDescription>{connectPage.panel}</DialogDescription>
        </DialogHeader>
        <ConnectTabs remote={remote} />
      </DialogContent>
    </Dialog>
  );
}

function Steps({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function Step({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
