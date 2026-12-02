"use client";

import { useTransition } from "react";
import { revokeAgent } from "@/app/dashboard/connect/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { ShortList } from "@/components/explorer-list";
import { Stamp } from "@/components/local-date";
import { toast } from "@/lib/toast";

export type ConnectedAgent = {
  key: string;
  clientId: string;
  /** The app: Claude Code, Grok Build, ChatGPT, ... (convex/apps.ts appLabel). */
  app: string;
  /** Whose agent: their name, else their email. */
  person: string;
  you: boolean;
  library: string | null;
  connectedAt: number | null;
  usedAt: number | null;
};

/** Agents on one page of the list. */
const PER_PAGE = 5;

/**
 * Every agent in your libraries, yours first, then your teammates', in the
 * order given (last used first, or oldest first): the app, whose it is, its
 * library, when it was last used, and since when it's connected, as the
 * explorer's list rows under their headings, PER_PAGE at a time, starting on `page`. Only your own can be disconnected.
 */
export function ConnectedAgents({ agents, page }: { agents: ConnectedAgent[]; page: number }) {
  const [pending, start] = useTransition();
  return (
    <ShortList
      base="/dashboard/settings/team"
      start={page}
      perPage={PER_PAGE}
      head={[
        { label: "Agent" },
        { label: "Library", kind: "where" },
        { label: "Last used", kind: "date" },
        { label: "Connected", kind: "date" },
        { label: "", kind: "actions" },
      ]}
      rows={agents.map((a) => ({
        key: a.key,
        href: "",
        id: a.clientId,
        icon: "agent" as const,
        name: a.app,
        line: a.you ? "Yours" : `${a.person}'s`,
        cells: [
          a.library ?? "",
          a.usedAt ? <Stamp key="used" at={a.usedAt} /> : "Not yet",
          a.connectedAt ? <Stamp key="since" at={a.connectedAt} /> : "",
          "",
        ],
        actions: a.you ? (
          <ConfirmButton
            control="agents.disconnect"
            label="Disconnect"
            title={`Disconnect ${a.app}?`}
            description="It stops reaching your library and has to sign in again."
            confirm="Disconnect"
            pending={pending}
            onConfirm={() =>
              start(async () => {
                try {
                  await revokeAgent(a.clientId);
                } catch {
                  toast.error("Could not disconnect the agent");
                }
              })
            }
          />
        ) : undefined,
      }))}
    />
  );
}
