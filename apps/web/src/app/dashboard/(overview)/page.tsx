import { CheckCircle2, Circle } from "lucide-react";
import { ButtonLink } from "@/components/button-link";
import { ErrorAlert } from "@/components/error-alert";
import { Meter } from "@/components/meter";
import { PageHeader } from "@/components/page-header";
import { Section, Sections } from "@/components/section";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { appsOf, firstRunSteps, lastConnected } from "@/lib/home";
import { REVIEW } from "@/lib/hrefs";
import { getHome, getMe, type Home } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import { creditsLine } from "@/lib/site";
import { formatBytes } from "@/lib/utils";

export const metadata = { title: "Home | librocat" };

const ROLE_LABEL = { admin: "Admin", editor: "Editor", reader: "Reader" } as const;
const PLAN_NAME: Record<string, string> = { free: "Free", individual: "Individual", team: "Team" };

const n = (x: number) => x.toLocaleString("en-US");
const plural = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;

/**
 * Home: the library at a glance, by what librocat promises. What needs you;
 * the same memory for everyone (the people and each one's agents, and when
 * each last connected); always current (what changed in the last 7 days,
 * and what Libro found past its review date); switch freely (the agent apps
 * on it); and the plan's credits and limits. Read-only: every action is a
 * link to the screen that does it. One counted call (convex/home.ts), and
 * who you are, which the layout read already.
 */
export default async function HomePage() {
  await requireSession();
  const [{ data: home, error }, { data: me }] = await Promise.all([getHome(), getMe()]);
  const ws = me?.workspace ?? null;

  if (!home) {
    return (
      <>
        <PageHeader title="Home" />
        <ErrorAlert>{error ?? "No library yet."}</ErrorAlert>
      </>
    );
  }

  const people = home.members.filter((m) => !m.paused);
  const agents = people.reduce((sum, m) => sum + m.agents.length, 0);
  const steps = firstRunSteps({ agents, people: people.length });
  const next = steps?.findIndex((s) => !s.done) ?? -1;
  const waiting = home.needs.changes + home.needs.shelf;
  const apps = appsOf(people);

  return (
    <>
      <PageHeader
        title="Home"
        description={ws ? `${ws.name}: your team's shared library, at a glance.` : undefined}
      />
      <Sections>
        {steps && (
          <Section
            title="Get started"
            description={`${steps.filter((s) => s.done).length} of 3 done.`}
          >
            <ItemGroup>
              {steps.map((s, i) => (
                <Item key={s.title} size="sm">
                  <ItemMedia variant="icon">
                    {s.done ? <CheckCircle2 className="text-primary" /> : <Circle />}
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>
                      {i + 1}. {s.title}
                    </ItemTitle>
                    {s.done && <ItemDescription>Done</ItemDescription>}
                  </ItemContent>
                  {!s.done && (
                    <ItemActions>
                      <ButtonLink
                        href={s.href}
                        size="sm"
                        variant={i === next ? "default" : "outline"}
                        prefetch={false}
                      >
                        {s.action}
                      </ButtonLink>
                    </ItemActions>
                  )}
                </Item>
              ))}
            </ItemGroup>
          </Section>
        )}

        <Section
          title="What needs you"
          description={needsLine(home.needs)}
          action={
            <ButtonLink
              href={REVIEW}
              size="sm"
              variant={waiting > 0 && !steps ? "default" : "outline"}
              prefetch={false}
            >
              Open Needs you
            </ButtonLink>
          }
        />

        <Section
          title="Same for everyone"
          description={`${plural(people.length, "person", "people")} and ${plural(agents, "agent")} share this library.`}
          action={
            <ButtonLink href="/dashboard/team" size="sm" variant="outline" prefetch={false}>
              Team
            </ButtonLink>
          }
        >
          <ItemGroup>
            {home.members.map((m) => (
              <Person key={`${m.email}:${m.name}`} member={m} />
            ))}
          </ItemGroup>
        </Section>

        <Section
          title="Always current"
          description="An agent sees a change on its next search."
          action={
            <ButtonLink href="/dashboard/concepts" size="sm" variant="outline" prefetch={false}>
              See what changed
            </ButtonLink>
          }
        >
          <ul className="flex flex-col gap-1 text-sm">
            <li>
              In the last 7 days: {weekLine(home.week)}
              {home.week.capped ? " (the newest 500 counted)" : ""}.
            </li>
            <li>
              {home.needs.stale === 0
                ? "Libro found no concept past its review date."
                : `Libro found ${plural(home.needs.stale, "concept")} past ${home.needs.stale === 1 ? "its" : "their"} review date: possibly out of date.`}
            </li>
          </ul>
        </Section>

        <Section
          title="Switch freely"
          description={
            apps.length === 0
              ? "No agent app is connected to this library yet."
              : "The agent apps connected to this library. Any of them reads what the others wrote."
          }
          action={
            <ButtonLink href="/dashboard/connect" size="sm" variant="outline" prefetch={false}>
              {apps.length === 0 ? "Connect an agent" : "Connect another agent"}
            </ButtonLink>
          }
        >
          {apps.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {apps.map((a) => (
                <Badge key={a.app} variant="secondary">
                  {a.app}
                  {a.count > 1 ? ` × ${a.count}` : ""}
                </Badge>
              ))}
            </div>
          )}
        </Section>

        {!selfHost && ws && (
          <Section
            title="Plan and usage"
            description={`${PLAN_NAME[ws.plan] ?? ws.plan} plan, this month${ws.usage.libraries > 1 ? `, shared by your Team's ${ws.usage.libraries} libraries` : ""}.${ws.indexCredits ? ` Libro's credits: ${n(ws.indexCredits.used)} used, ${n(ws.indexCredits.remaining)} left.` : ""}`}
            action={
              <ButtonLink href="/dashboard/billing" size="sm" variant="outline" prefetch={false}>
                Billing
              </ButtonLink>
            }
          >
            <div className="flex flex-col gap-5">
              {ws.indexCredits && (
                <Meter
                  label={creditsLine}
                  used={ws.indexCredits.used}
                  limit={ws.indexCredits.included}
                  format={n}
                />
              )}
              <Meter
                label="Concepts"
                used={ws.usage.concepts}
                limit={ws.usage.maxConcepts}
                format={n}
              />
              {ws.usage.maxSourceBytes !== null && (
                <Meter
                  label="Documents and pictures"
                  used={ws.usage.sourceBytes}
                  limit={ws.usage.maxSourceBytes}
                  format={formatBytes}
                />
              )}
            </div>
          </Section>
        )}
      </Sections>
    </>
  );
}

/** "2 change requests waiting, and 5 items on Libro's review shelf." Pure. */
function needsLine(needs: Home["needs"]) {
  const more = needs.capped ? "+" : "";
  if (needs.changes + needs.shelf === 0) return "Nothing is waiting for a person right now.";
  const parts = [
    needs.changes > 0 && `${plural(needs.changes, "change request")}${more} from agents`,
    needs.shelf > 0 && `${plural(needs.shelf, "item")}${more} on Libro's review shelf`,
  ].filter(Boolean);
  return `${parts.join(", and ")} waiting.`;
}

/** "3 new, 5 updated, and 1 retired": the week's concepts. Pure. */
function weekLine(week: Home["week"]) {
  return `${plural(week.added, "new concept")}, ${n(week.updated)} updated, and ${n(week.retired)} retired`;
}

/** A person on the library: their role, and each agent with its app and when it last connected. */
function Person({ member: m }: { member: Home["members"][number] }) {
  const name = m.name ?? m.email ?? "Someone";
  return (
    <Item size="sm">
      <ItemMedia>
        <Avatar>
          <AvatarFallback>{(name[0] ?? "?").toUpperCase()}</AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{name}</span>
          {m.you && <Badge variant="secondary">You</Badge>}
          <Badge variant="outline">{m.owner ? "Owner" : ROLE_LABEL[m.role]}</Badge>
          {m.paused && <Badge variant="outline">Paused</Badge>}
        </ItemTitle>
        <ItemDescription>
          {m.agents.length === 0
            ? "No agent connected"
            : m.agents
                .map((a) =>
                  a.usedAt
                    ? `${a.app}, last connected ${lastConnected(a.usedAt)}`
                    : `${a.app}, not used yet`,
                )
                .join(" · ")}
        </ItemDescription>
      </ItemContent>
    </Item>
  );
}
