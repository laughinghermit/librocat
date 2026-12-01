"use client";

import { Fragment, useTransition } from "react";
import { revokeAgent } from "@/app/dashboard/connect/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Paged } from "@/components/paged";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { agentLine } from "@/lib/home";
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
 * library, when it was last used, and since when it's connected. PER_PAGE at a time (shadcn's Pagination, as the Library pages
 * its rows), starting on `page`. Only your own can be disconnected.
 */
export function ConnectedAgents({ agents, page }: { agents: ConnectedAgent[]; page: number }) {
  const [pending, start] = useTransition();
  return (
    <Paged
      base="/dashboard/settings/team"
      start={page}
      perPage={PER_PAGE}
      items={agents.map((a, i) => (
        <Fragment key={a.key}>
          {/* A line between rows, and none above a page's first. */}
          {i % PER_PAGE > 0 && <ItemSeparator />}
          <Item variant="flush" size="sm">
            {/* min-w-0 and max-w-full let a long name truncate on a phone. */}
            <ItemContent className="min-w-0">
              <ItemTitle className="max-w-full">
                <span className="truncate">{a.app}</span>
              </ItemTitle>
              <ItemDescription>{agentLine(a)}</ItemDescription>
            </ItemContent>
            {a.you && (
              <ItemActions>
                <ConfirmButton
                  label="Disconnect"
                  title={`Disconnect ${a.app}?`}
                  description="It stops reaching your library and has to sign in again."
                  confirm="Disconnect"
                  pending={pending}
                  onConfirm={() =>
                    start(async () => {
                      try {
                        await revokeAgent(a.clientId);
                        toast.success(`${a.app} is disconnected`);
                      } catch {
                        toast.error("Could not disconnect the agent");
                      }
                    })
                  }
                />
              </ItemActions>
            )}
          </Item>
        </Fragment>
      ))}
    />
  );
}
