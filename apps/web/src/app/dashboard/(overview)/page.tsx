import Link from "next/link";
import { ButtonLink } from "@/components/button-link";
import { ConnectButton } from "@/components/connect-panel";
import { ErrorAlert } from "@/components/error-alert";
import { PageHeader } from "@/components/page-header";
import { KIND } from "@/components/review-shelf";
import { Block, Rows, Screen } from "@/components/screen";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { agentsOf, needsHref, planLine } from "@/lib/home";
import { REVIEW } from "@/lib/hrefs";
import { getHome, getMe, type Home, mcpUrl } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import { cn } from "@/lib/utils";

export const metadata = { title: "Home | librocat" };

/** The most people Home lists: the rest are in Settings › Team. */
const PEOPLE_LISTED = 10;

const quiet = "text-sm text-muted-foreground hover:text-foreground";

/**
 * Home, at most three blocks: what needs you (only when something does),
 * the people on the library with their agents (a new library's first step:
 * Connect an agent), and one line on the plan. One counted call
 * (convex/home.ts), and who you are, which the layout read already.
 */
export default async function HomePage() {
  await requireSession();
  const [{ data: home, error }, { data: me }, remote] = await Promise.all([
    getHome(),
    getMe(),
    mcpUrl(),
  ]);
  const ws = me?.workspace ?? null;

  if (!home) {
    return (
      <Screen>
        <PageHeader title="Home" />
        <ErrorAlert>{error ?? "No library yet."}</ErrorAlert>
      </Screen>
    );
  }

  const reader = ws?.role === "reader";
  const needs = home.needs;
  const agents = home.members.reduce((sum, m) => sum + m.agents.length, 0);
  const fresh = agents === 0 && home.members.length === 1;
  const people = home.members.slice(0, PEOPLE_LISTED);
  const plan = !selfHost && ws ? planLine(ws) : null;

  return (
    <Screen>
      <PageHeader title="Home" />
      <div className="flex flex-col gap-14">
        {!reader && needs.count > 0 && (
          <Block
            title="Needs you"
            action={
              needs.count > needs.items.length && (
                <Link href={REVIEW} prefetch={false} className={quiet}>
                  See all {needs.count}
                  {needs.capped ? "+" : ""}
                </Link>
              )
            }
          >
            <Rows>
              {needs.items.map((item) => (
                <li key={item.id} className="flex min-h-14 items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="text-sm text-muted-foreground">{KIND[item.kind]}</p>
                  </div>
                  <ButtonLink href={needsHref(item)} size="sm" variant="outline" prefetch={false}>
                    Review
                  </ButtonLink>
                </li>
              ))}
            </Rows>
          </Block>
        )}

        <Block
          title="Agents"
          action={
            <>
              {ws?.admin && (
                <Link href="/dashboard/settings/team" prefetch={false} className={quiet}>
                  Invite
                </Link>
              )}
              {!fresh && <ConnectButton remote={remote} />}
            </>
          }
        >
          {fresh ? (
            <div className="flex flex-col items-start gap-4 border-y py-8">
              <p className="text-sm text-muted-foreground">
                Connect your first agent. What it saves here, every agent you connect can search.
              </p>
              <ConnectButton remote={remote} />
            </div>
          ) : (
            <Rows>
              {people.map((m) => (
                <Person key={`${m.email}:${m.name}`} member={m} />
              ))}
              {home.members.length > people.length && (
                <li className="py-3">
                  <Link href="/dashboard/settings/team" prefetch={false} className={quiet}>
                    {home.members.length - people.length} more in Team
                  </Link>
                </li>
              )}
            </Rows>
          )}
        </Block>

        {plan && (
          <Link
            href="/dashboard/billing"
            prefetch={false}
            className={cn(quiet, "self-start tabular-nums", plan.near && "text-destructive")}
          >
            {plan.text}
          </Link>
        )}
      </div>
    </Screen>
  );
}

/** A person on the library: their name, and each agent with its app and when it last connected. */
function Person({ member: m }: { member: Home["members"][number] }) {
  const name = m.name ?? m.email ?? "Someone";
  const { apps, last } = agentsOf(m.agents);
  return (
    <li className="flex min-h-14 items-center gap-3 py-3">
      <Avatar size="sm">
        <AvatarFallback>{(name[0] ?? "?").toUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {name}
          {m.you && <span className="font-normal text-muted-foreground"> (you)</span>}
        </p>
        <p className="truncate text-sm text-muted-foreground">{m.paused ? "Paused" : apps}</p>
      </div>
      {!m.paused && last && (
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{last}</span>
      )}
    </li>
  );
}
