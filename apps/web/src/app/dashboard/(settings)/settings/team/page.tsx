import { Capped } from "@/components/capped";
import { ConnectedAgents } from "@/components/connected-agents";
import { ErrorAlert } from "@/components/error-alert";
import { ButtonLink } from "@/components/nav-button-link";
import { CheckoutButton } from "@/components/plan-cards";
import { SectionNote, Sections, SettingsSection } from "@/components/section";
import { SortOrder } from "@/components/sort-order";
import {
  AddSeat,
  InviteLink,
  RemoveMember,
  RevokeEmailInvite,
  RoleMenu,
} from "@/components/team-controls";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { agentMark } from "@/lib/agent-policy";
import { agentsOf } from "@/lib/home";
import { getAgents, getMe, getSeatPrice, getTeam } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import { usd } from "@/lib/site";
import { siteOrigin } from "@/lib/site-origin";
import { shortWho, timeLeft } from "@/lib/utils";

export const metadata = { title: "Team | librocat" };

/** A person's agents in a sentence: "Claude Code, Cursor, last connected today." */
function agentsSentence(agents: { app: string; usedAt: number | null }[]) {
  const { apps, last } = agentsOf(agents);
  return `${apps}${last ? `, last connected ${last}` : ""}.`;
}

/** The roles as people see them (convex/membership.ts Role). */
const ROLE_LABEL = { admin: "Admin", editor: "Editor", reader: "Reader" } as const;

/**
 * Settings › Team: inviting people (an Admin's), the invites an Admin's
 * agent emailed and still waiting, the members with their roles, and the
 * agents in your libraries, yours with Disconnect.
 */
export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; sort?: string }>;
}) {
  await requireSession();
  const [{ data: team, error }, { data: me }, { data: agents }, { page, sort }] = await Promise.all(
    [getTeam(), getMe(), getAgents(), searchParams],
  );
  const plan = me?.workspace?.plan ?? "free";
  const origin = await siteOrigin();
  const shareable = (team?.seats ?? 0) > 1;
  // Every seat taken: a new person can't join until there's one more (librocat.com).
  const full = shareable && !selfHost && team !== null && team.seatsUsed >= team.seats;
  const billedWith = me?.workspace?.billedWith ?? null;
  // Its price as this Team pays it, monthly or yearly: asked of Stripe only when full.
  const seatPrice = full && !billedWith ? await getSeatPrice() : null;
  // Its Team ended: they stay listed, and come back with Team (convex/membership.ts pausedIn).
  const paused = team?.members.filter((m) => m.paused).length ?? 0;
  // Yours first, then your teammates', each last used first (agents.list);
  // oldest first reverses each, so yours still lead.
  const all = agents ?? [];
  const listed =
    sort === "oldest"
      ? [...all.filter((a) => a.you).reverse(), ...all.filter((a) => !a.you).reverse()]
      : all;

  return (
    <>
      {!team ? (
        <ErrorAlert>{error ?? "No library yet."}</ErrorAlert>
      ) : (
        <Sections>
          {team.admin && (
            <SettingsSection
              title="Invite people"
              note={
                full
                  ? `All ${team.seats} seats are taken: a new person can't join until you add one.`
                  : shareable
                    ? "Anyone with this link can join after they sign in."
                    : "The Team plan covers your libraries, up to 10, for three people or more."
              }
            >
              <div className="flex flex-col gap-4">
                {full &&
                  (billedWith ? (
                    <SectionNote>
                      Add one in {billedWith}'s Billing: its plan covers this library.
                    </SectionNote>
                  ) : (
                    <div>
                      {seatPrice ? (
                        <AddSeat
                          seats={team.seats}
                          price={`${usd(seatPrice.cents)} a ${seatPrice.interval}`}
                        />
                      ) : (
                        <ButtonLink
                          href="/dashboard/billing"
                          size="sm"
                          variant="outline"
                          prefetch={false}
                        >
                          Add a seat in Billing
                        </ButtonLink>
                      )}
                    </div>
                  ))}
                {shareable ? (
                  <InviteLink
                    url={team.inviteCode ? `${origin}/invite/${team.inviteCode}` : null}
                    role={team.inviteRole}
                  />
                ) : (
                  !selfHost &&
                  (plan === "individual" ? (
                    <div>
                      <ButtonLink
                        href="/dashboard/billing"
                        size="sm"
                        variant="outline"
                        prefetch={false}
                      >
                        Switch to Team
                      </ButtonLink>
                    </div>
                  ) : (
                    <div>
                      <CheckoutButton plan="team" interval="annual" label="Start Team" />
                    </div>
                  ))
                )}
              </div>
            </SettingsSection>
          )}

          {/* Invites an Admin's agent emailed (manage_library), still waiting: an Admin's. */}
          {team.admin && team.invites.length > 0 && (
            <SettingsSection
              title="Invites waiting"
              note="Each link works only for its address. A waiting invite holds a seat."
            >
              <ItemGroup {...agentMark("team.invites")}>
                <Capped limit={10}>
                  {team.invites.map((i) => (
                    <Item key={i.email} variant="flush" size="sm">
                      <ItemMedia>
                        <Avatar>
                          <AvatarFallback>{(i.email[0] ?? "?").toUpperCase()}</AvatarFallback>
                        </Avatar>
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <ItemTitle className="max-w-full">
                          <span className="break-all">{i.email}</span>
                        </ItemTitle>
                        <ItemDescription>
                          {ROLE_LABEL[i.role]}, invited by {i.invitedBy}, {timeLeft(i.expiresAt)}.
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions wrap>
                        <RevokeEmailInvite email={i.email} />
                      </ItemActions>
                    </Item>
                  ))}
                </Capped>
              </ItemGroup>
            </SettingsSection>
          )}

          <SettingsSection
            title="Members"
            description={
              !paused && team.seats > 1 && !selfHost
                ? `${team.seatsUsed} of ${team.seats} seats used${team.libraries > 1 ? `, across ${team.libraries} libraries` : ""}`
                : undefined
            }
            note={
              paused
                ? `${paused === 1 ? "Your teammate is" : `Your ${paused} teammates are`} paused until this library is on Team again.`
                : undefined
            }
          >
            <ItemGroup>
              <Capped limit={10}>
                {team.members.map((m) => {
                  // A person with no name goes by the part of their email before the @;
                  // the email itself is the row's line, whole.
                  const called = m.name ?? shortWho(m.email);
                  const manages = team.admin && !m.owner && !m.you;
                  return (
                    <Item key={m.userId} variant="flush" size="sm">
                      <ItemMedia>
                        <Avatar>
                          {m.picture && <AvatarImage src={m.picture} alt="" />}
                          <AvatarFallback>{(called[0] ?? "?").toUpperCase()}</AvatarFallback>
                        </Avatar>
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <ItemTitle className="max-w-full">
                          <span className="truncate" title={m.email}>
                            {called}
                          </span>
                          {m.you && <Badge variant="outline">You</Badge>}
                          {m.paused && <Badge variant="outline">Paused</Badge>}
                        </ItemTitle>
                        {/* Their email whole (it wraps, never cut), then their agents. */}
                        <ItemDescription>
                          <span className="break-all">{m.email}</span>
                        </ItemDescription>
                        {!m.paused && <ItemDescription>{agentsSentence(m.agents)}</ItemDescription>}
                      </ItemContent>
                      {/* Every row's role in one place, on the right: an admin's menu on a
                          teammate, else its word. On a phone the menu and Remove take their
                          own line under the text, as Needs you's buttons do. */}
                      <ItemActions wrap={manages}>
                        {manages ? (
                          <>
                            <RoleMenu userId={m.userId} name={called} role={m.role} />
                            <RemoveMember userId={m.userId} email={m.email} />
                          </>
                        ) : (
                          <Badge variant="outline">{m.owner ? "Owner" : ROLE_LABEL[m.role]}</Badge>
                        )}
                      </ItemActions>
                    </Item>
                  );
                })}
              </Capped>
            </ItemGroup>
          </SettingsSection>

          {/* Every agent in your libraries; only yours can be disconnected. None yet: no section. */}
          {all.length > 0 && (
            <SettingsSection
              id="agents"
              title="Agents"
              action={all.length > 1 ? <SortOrder /> : undefined}
            >
              <ConnectedAgents agents={listed} page={Number(page) || 1} />
            </SettingsSection>
          )}
        </Sections>
      )}
    </>
  );
}
