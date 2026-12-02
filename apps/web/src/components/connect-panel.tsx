"use client";

import { useEffect, useState } from "react";
import { Note, Step, Steps } from "@/components/connect-cards";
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
import { agentMark } from "@/lib/agent-policy";
import {
  codingAgents,
  connectPage,
  desktopAgents,
  everyAgentCommands,
  SKILLS_COMMAND,
  skillsLines,
} from "@/lib/site";

/** The desktop apps' own words for where the address goes (site.ts desktopAgents), shortened. */
const DESKTOP_WHERE: Record<(typeof desktopAgents)[number]["agent"], string> = {
  "Claude Desktop":
    "Claude Desktop or Cowork: Customize › Connectors › + Add › Add custom connector",
  "ChatGPT Desktop": "ChatGPT: Settings › MCP servers › Add server",
  "Grok Bot": "Grok Bot: ask it to add this address as an MCP server",
};

/** Where this browser keeps the agent picked last (a convenience, nothing else reads it). */
const LAST_AGENT = "librocat:connect-agent";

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
  // The agent picked last time, in this browser, is the one that's open:
  // open the panel, copy, two clicks.
  const [agent, setAgent] = useState<string>(coding[0]?.agent ?? "other");
  // biome-ignore lint/correctness/useExhaustiveDependencies: read once, when the panel opens
  useEffect(() => {
    try {
      const last = window.localStorage.getItem(LAST_AGENT);
      if (last && [...coding.map((c) => c.agent), "desktop", "other"].includes(last)) {
        setAgent(last);
      }
    } catch {
      // No storage (a private window): the first agent.
    }
  }, []);
  const pick = (next: unknown) => {
    setAgent(String(next));
    try {
      window.localStorage.setItem(LAST_AGENT, String(next));
    } catch {
      // Not remembered, then.
    }
  };
  return (
    <Tabs value={agent} onValueChange={pick}>
      <TabsList>
        {coding.map((c) => (
          <TabsTrigger key={c.agent} value={c.agent}>
            {c.agent}
          </TabsTrigger>
        ))}
        <TabsTrigger value="desktop">Desktop</TabsTrigger>
        <TabsTrigger value="other">Any agent</TabsTrigger>
      </TabsList>
      {coding.map((c) => (
        <TabsContent key={c.agent} value={c.agent}>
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
      <TabsContent value="desktop">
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
      <TabsContent value="other">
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
      <DialogTrigger render={<Button {...agentMark("connect.open")} />}>
        Connect an agent
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl" {...agentMark("connect.open")}>
        <DialogHeader>
          <DialogTitle>Connect an agent</DialogTitle>
          <DialogDescription>{connectPage.panel}</DialogDescription>
        </DialogHeader>
        <ConnectTabs remote={remote} />
      </DialogContent>
    </Dialog>
  );
}
