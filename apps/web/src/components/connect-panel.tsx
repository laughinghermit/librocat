"use client";

import { useState } from "react";
import { CopyButton, CopyField } from "@/components/copy-button";
import {
  type createDialogController,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { agentMark } from "@/lib/agent-policy";
import { connectChoices, connectPage } from "@/lib/site";

/**
 * How to install librocat in an agent, at its simplest: a row of agents
 * (Claude Code, Codex, Grok Build, GitHub Copilot, any other that uses
 * MCP), and for the one chosen, one line of where it goes and one block to
 * copy (site.ts connectChoices: the same commands the public Connect page
 * lists). Nothing is remembered; a long command scrolls inside its block.
 * `remote`: this library's MCP address.
 */
export function ConnectPicker({ remote }: { remote: string }) {
  const choices = connectChoices(remote);
  const [agent, setAgent] = useState(choices[0]?.agent ?? "");
  return (
    <Tabs value={agent} onValueChange={setAgent}>
      <TabsList scroll aria-label="Your agent">
        {choices.map((c) => (
          <TabsTrigger key={c.agent} value={c.agent}>
            {c.agent}
          </TabsTrigger>
        ))}
      </TabsList>
      {choices.map((c) => (
        <TabsContent key={c.agent} value={c.agent}>
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-sm text-muted-foreground">{c.where}</p>
            <CopyField
              value={c.copy}
              command={c.command}
              counted={{ method: c.method, where: "connect" }}
            />
            {c.skills && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                {c.agent} adds librocat's skills as files:
                <CopyButton
                  value={c.skills}
                  text="Copy skills command"
                  counted={{ method: "skills", where: "connect" }}
                />
              </p>
            )}
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** What opens Connect from anywhere in the dashboard (library-dialogs.tsx): its triggers and code share it. */
export type ConnectController = ReturnType<typeof createDialogController>;

/**
 * "Connect an agent": how to install librocat, over the page. One dialog
 * for the dashboard (library-dialogs.tsx), opened by its several triggers
 * (an empty library's button, the library and account menus, the command
 * palette, Settings › Team, and the header row's while no agent has
 * connected). What's in it is rendered only while it's open, reads
 * nothing, and changes nothing: it shows and copies.
 */
export function ConnectDialog({
  controller,
  remote,
}: {
  controller: ConnectController;
  remote: string;
}) {
  return (
    <Dialog controller={controller}>
      <DialogContent className="sm:max-w-2xl" {...agentMark("connect.open")}>
        <DialogHeader>
          <DialogTitle>Connect an agent</DialogTitle>
          <DialogDescription>{connectPage.panel}</DialogDescription>
        </DialogHeader>
        <ConnectPicker remote={remote} />
      </DialogContent>
    </Dialog>
  );
}
