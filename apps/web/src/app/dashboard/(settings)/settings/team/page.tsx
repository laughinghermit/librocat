import { sortByName } from "@librocat/core/order";
import { ConnectedAgents } from "@/components/connected-agents";
import { ErrorAlert } from "@/components/error-alert";
import { ShortList } from "@/components/explorer-list";
import { ConnectTrigger } from "@/components/library-dialogs";
import { ButtonLink } from "@/components/nav-button-link";
import { CheckoutButton } from "@/components/plan-cards";
import { SectionNote, Sections, SettingsSection } from "@/components/section";
import {
  AddSeat,
  InviteLink,
  RemoveMember,
  RevokeEmailInvite,
  RoleMenu,
} from "@/components/team-controls";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
 * agents in your libraries, yours with Disconnect, and Connect an agent.
 */
export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireSession();
  const [{ data: team, error }, { data: me }, { data: agents }, { page }] = await Promise.all([
    getTeam(),
    getMe(),
    getAgents(),
    searchParams,
  ]);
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
  // Every list of names A to Z (the one order of names): agents by their app, then whose;
  // members by name; invites by email.
  const all = agents ?? [];
  const listed = sortByName(all, (a) => `${a.app}\u0000${a.person}`);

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
                    ? undefined
                    : "The Team plan covers your libraries, up to 10, for three people or more."
              }
              action={
                full ? (
                  billedWith ? undefined : seatPrice ? (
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
                  )
                ) : shareable || selfHost ? undefined : plan === "individual" ? (
                  <ButtonLink
                    href="/dashboard/billing"
                    size="sm"
                    variant="outline"
                    prefetch={false}
                  >
                    Switch to Team
                  </ButtonLink>
                ) : (
                  <CheckoutButton plan="team" interval="annual" label="Start Team" />
                )
              }
            >
              {full && billedWith && (
                <SectionNote>
                  Add one in {billedWith}'s Billing: its plan covers this library.
                </SectionNote>
              )}
              {shareable && (
                <InviteLink
                  url={team.inviteCode ? `${origin}/invite/${team.inviteCode}` : null}
                  role={team.inviteRole}
                />
              )}
            </SettingsSection>
          )}

          {/* Invites an Admin's agent emailed (manage_library), still waiting: an Admin's. */}
          {team.admin && team.invites.length > 0 && (
            <SettingsSection
              title="Invites waiting"
              note="Each link works only for its address. A waiting invite holds a seat."
            >
              <div {...agentMark("team.invites")}>
                <ShortList
                  base="/dashboard/settings/team"
                  param="invites"
                  head={[
                    { label: "Email" },
                    { label: "Role", kind: "size" },
                    { label: "Invited by", kind: "where" },
                    { label: "Expires", kind: "where" },
                    { label: "", kind: "actions" },
                  ]}
                  rows={sortByName(team.invites, (i) => i.email).map((i) => ({
                    key: i.email,
                    href: "",
                    id: i.email,
                    icon: "concept" as const,
                    media: (
                      <Avatar size="sm" label={`${i.email}'s picture`}>
                        <AvatarFallback>{(i.email[0] ?? "?").toUpperCase()}</AvatarFallback>
                      </Avatar>
                    ),
                    name: i.email,
                    cells: [ROLE_LABEL[i.role], i.invitedBy, timeLeft(i.expiresAt), ""],
                    actions: <RevokeEmailInvite email={i.email} />,
                  }))}
                />
              </div>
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
            <ShortList
              base="/dashboard/settings/team"
              param="members"
              head={[
                { label: "Name" },
                { label: "Agents", kind: "wide" },
                { label: "Role", kind: "actions", phone: true },
              ]}
              rows={sortByName(team.members, (m) => m.name ?? shortWho(m.email)).map((m) => {
                // A person with no name goes by the part of their email before the @;
                // the email itself is the row's second line, whole.
                const called = m.name ?? shortWho(m.email);
                const manages = team.admin && !m.owner && !m.you;
                return {
                  key: m.userId,
                  href: "",
                  id: m.email,
                  icon: "concept" as const,
                  media: (
                    <Avatar label={`${called}'s picture`}>
                      {m.picture && <AvatarImage src={m.picture} alt="" />}
                      <AvatarFallback>{(called[0] ?? "?").toUpperCase()}</AvatarFallback>
                    </Avatar>
                  ),
                  name: called,
                  line: m.email,
                  badge:
                    m.you || m.paused ? (
                      <span className="flex gap-1">
                        {m.you && <Badge variant="outline">You</Badge>}
                        {m.paused && <Badge variant="outline">Paused</Badge>}
                      </span>
                    ) : undefined,
                  // Every row's role in one place, at the right: an admin's menu on a
                  // teammate, else its word.
                  cells: [
                    m.paused ? "" : agentsSentence(m.agents),
                    <Badge key="role" variant="outline">
                      {m.owner ? "Owner" : ROLE_LABEL[m.role]}
                    </Badge>,
                  ],
                  actions: manages ? (
                    <>
                      <RoleMenu userId={m.userId} name={called} role={m.role} />
                      <RemoveMember userId={m.userId} email={m.email} />
                    </>
                  ) : undefined,
                };
              })}
            />
          </SettingsSection>

          {/* Every agent in your libraries; only yours can be disconnected. Connect adds one. */}
          <SettingsSection
            id="agents"
            title="Agents"
            note={all.length === 0 ? "No agent is connected to this library yet." : undefined}
            action={
              <>
                <ConnectTrigger place="section" />
              </>
            }
          >
            {all.length > 0 && <ConnectedAgents agents={listed} page={Number(page) || 1} />}
          </SettingsSection>
        </Sections>
      )}
    </>
  );
}
