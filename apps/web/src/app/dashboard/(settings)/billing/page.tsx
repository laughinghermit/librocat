import { CheckCircle2, Info } from "lucide-react";
import { redirect } from "next/navigation";
import {
  changeSeats,
  openPortal,
  setPayAsYouGoCap,
} from "@/app/dashboard/(settings)/billing/actions";
import { CountedForm } from "@/components/counted";
import { DoneToast } from "@/components/done-toast";
import { ErrorAlert } from "@/components/error-alert";
import { LocalDate } from "@/components/local-date";
import { Meter, Meters } from "@/components/meter";
import { PayAsYouGoSwitch } from "@/components/pay-as-you-go-switch";
import { CheckoutButton, PlanCards, SwitchToTeamButton } from "@/components/plan-cards";
import {
  Notices,
  SectionNote,
  Sections,
  SettingRow,
  SettingRows,
  SettingsSection,
} from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { agentMark } from "@/lib/agent-policy";
import { getMe, getSeatPrice, getSwitchPrice, getTeam } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import {
  creditsLine,
  enterprise,
  indexOveragePrice,
  LIMITS_URL,
  MAX_TEAM_SEATS,
  MIN_TEAM_SEATS,
  PAYG_CAP_DOLLARS,
  PRICES,
  priceLabel,
  riskReversal,
  taxNote,
  usd,
} from "@/lib/site";
import { formatBytes, link } from "@/lib/utils";

export const metadata = { title: "Billing | librocat" };

const ERRORS: Record<string, string> = {
  stripe: "Checkout could not start. Please try again, or write to support@librocat.com.",
  convex: "Checkout is not available: this site has no backend connected.",
  payg: "The pay-as-you-go setting could not be saved. Pay-as-you-go needs a paid plan, and the library's admins change it.",
  cap: `The cap could not be saved. Choose whole dollars from $${PAYG_CAP_DOLLARS.min} to $${PAYG_CAP_DOLLARS.max.toLocaleString("en-US")}.`,
  portal: "The billing portal could not open. Please try again, or write to support@librocat.com.",
  seats: "The seats could not be changed. Please try again, or write to support@librocat.com.",
  "seats-range": `The seats could not be changed. Choose from ${MIN_TEAM_SEATS} to ${MAX_TEAM_SEATS}, and at least as many as the people in the Team's libraries.`,
  admin: "Only the library's admins can change its plan, seats, or billing.",
  "seats-plan": "Seats come with the Team plan.",
  switch:
    "The plan could not be switched. Nothing was charged. Please try again, or write to support@librocat.com.",
  card: "The card on file was declined, so nothing changed. Change it in Manage subscription, with the pencil next to your plan's card, then try again.",
};

const PLAN_NAME: Record<string, string> = { free: "Free", individual: "Individual", team: "Team" };

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; error?: string; plan?: string; interval?: string }>;
}) {
  await requireSession();
  // Self-hosted: no plans, nothing to bill.
  if (selfHost) redirect("/dashboard/settings");
  const { checkout, error, ...picked } = await searchParams;
  const { data: me } = await getMe();
  const ws = me?.workspace ?? null;
  // A read that failed would show Free's plans to anyone, a Team's people too.
  if (!ws) {
    return <ErrorAlert>Billing couldn't load. Refresh the page to try again.</ErrorAlert>;
  }
  const plan = ws.plan;
  const credits = ws.indexCredits;
  const admin = ws.admin;
  // A Team's seats, and their price as its subscription bills it (monthly or
  // yearly), asked of Stripe only for the admin who changes them; on
  // Individual, what Team would bill, for the admin who switches.
  const [teamRead, seatPrice, switchPrice] = await Promise.all([
    plan === "team" ? getTeam() : null,
    plan === "team" && admin && !ws.billedWith ? getSeatPrice() : null,
    plan === "individual" && admin && !ws.billedWith ? getSwitchPrice() : null,
  ]);
  const team = teamRead?.data ?? null;
  const cancelAt = ws.cancelAt ?? null;
  // What a plan's end does, said before anyone cancels: a Team's people pause
  // (convex/membership.ts pausedIn), and Free's limits apply (convex/grace.ts).
  const mates = team ? team.seatsUsed - 1 : 0;
  const who = ws.owner
    ? mates === 1
      ? "your teammate is"
      : `your ${mates} teammates are`
    : "everyone but its owner is";
  // Said to whoever can renew it, the library's admins, once it's cancelled:
  // one short line. The whole of it (libraries past Free's one pause 30 days
  // later; what's still over the limits is deleted after 12 months) is the
  // FAQ's "What happens if I cancel?" and the Terms, behind `endLink`.
  const endNote =
    admin && cancelAt
      ? ` When it ends, ${mates > 0 ? `${who} paused and ` : ""}Free's limits apply.`
      : "";
  const endLink = admin ? (
    <a href="/#faq" className={link}>
      If a plan ends
    </a>
  ) : undefined;
  // A plan picked on the landing page, carried through sign-up (plan-cards.tsx):
  // offered here, one click from Checkout, to whoever can buy it.
  const wanted = picked.plan === "individual" || picked.plan === "team" ? picked.plan : null;
  const interval = picked.interval === "monthly" ? "monthly" : "annual";
  const offer = wanted && plan === "free" && admin ? wanted : null;

  return (
    <>
      <DoneToast
        messages={{ seats: "Seats updated", cap: "Monthly cap set", team: "Switched to Team" }}
      />
      <Notices>
        {checkout === "success" && (
          <Alert>
            <CheckCircle2 />
            <AlertDescription>
              {plan === "free"
                ? "Checkout complete. Stripe is confirming it: refresh in a few seconds to see your plan."
                : `Checkout complete: you're on ${PLAN_NAME[plan]}.`}
            </AlertDescription>
          </Alert>
        )}
        {checkout === "cancelled" && (
          <Alert>
            <Info />
            <AlertDescription>Checkout was cancelled. Nothing was charged.</AlertDescription>
          </Alert>
        )}
        {offer && (
          <Alert>
            <Info />
            <AlertTitle>
              {offer === "team" ? "Team" : "Individual"}, billed{" "}
              {interval === "annual" ? "yearly" : "monthly"}
            </AlertTitle>
            <AlertDescription>
              <p>The plan you picked. Checkout is with Stripe.</p>
              <div className="mt-2">
                <CheckoutButton plan={offer} interval={interval} />
              </div>
            </AlertDescription>
          </Alert>
        )}
        {error && (
          <ErrorAlert>{ERRORS[error] ?? "Something went wrong. Please try again."}</ErrorAlert>
        )}
        {/* Stripe keeps the plan while it retries the card (convex/billing.ts setStatus). */}
        {ws.subscriptionStatus === "past_due" && !ws.billedWith && (
          <ErrorAlert>
            {admin
              ? `The last payment for ${PLAN_NAME[plan]} didn't go through, and Stripe will try the card again. To keep the plan, change the card in Manage subscription, with the pencil next to your plan's card.`
              : `The last payment for ${PLAN_NAME[plan]} didn't go through. Your library's admins can update the card.`}
          </ErrorAlert>
        )}
      </Notices>

      <Sections>
        <SettingsSection
          title="Usage"
          description={
            <>
              {PLAN_NAME[plan]} plan, this month
              {ws.usage.libraries > 1
                ? `, shared by your Team's ${ws.usage.libraries} libraries`
                : ""}
              .{" "}
              <a href={LIMITS_URL} className={link}>
                Every limit
              </a>
            </>
          }
        >
          <Meters>
            <Meter
              label="Concepts"
              used={ws.usage.concepts}
              limit={ws.usage.maxConcepts}
              format={(n) => n.toLocaleString("en-US")}
            />
            {ws.usage.maxSourceBytes !== null && (
              <Meter
                label="Documents and pictures"
                used={ws.usage.sourceBytes}
                limit={ws.usage.maxSourceBytes}
                format={formatBytes}
              />
            )}
            {/* Free's too: a file waits when they run out, so the meter says why. */}
            {credits && (
              <Meter
                label={creditsLine}
                used={credits.used}
                limit={credits.included}
                format={(n) => n.toLocaleString("en-US")}
              />
            )}
          </Meters>
        </SettingsSection>

        {/* Its plan, as settings: the subscription, changing it, and its seats. */}
        {plan !== "free" && (
          <SettingsSection title="Plan">
            <SettingRows>
              {/* A library a Team covers is billed with the library that holds the plan (teamCover.ts). */}
              {ws.billedWith ? (
                <SettingRow
                  title="Subscription"
                  description={
                    <>
                      Team, billed with {ws.billedWith}: change it in that library's Billing.
                      {cancelAt && (
                        <>
                          {" "}
                          It's cancelled, and ends on <LocalDate at={cancelAt} />.
                        </>
                      )}
                      {endNote} {endLink}
                    </>
                  }
                />
              ) : (
                <SettingRow
                  title="Subscription"
                  description={
                    <>
                      {cancelAt ? (
                        <>
                          {PLAN_NAME[plan]}, cancelled: it ends on <LocalDate at={cancelAt} />.{" "}
                          {admin
                            ? "To keep it, renew in Stripe."
                            : "Your library's admins can renew it."}
                        </>
                      ) : admin ? (
                        `${PLAN_NAME[plan]}. Invoices, the card, and cancelling are in Stripe.`
                      ) : (
                        `${PLAN_NAME[plan]}. Your library's admins manage the subscription.`
                      )}
                      {ws.covers.length ? ` It also covers ${ws.covers.join(", ")}.` : ""}
                      {endNote} {endLink}
                    </>
                  }
                >
                  {admin && (
                    <form action={openPortal}>
                      <SubmitButton variant="outline" size="sm" {...agentMark("billing.portal")}>
                        Manage subscription
                      </SubmitButton>
                    </form>
                  )}
                </SettingRow>
              )}

              {/* Changing plan is the admin's: Individual switches to Team in one click. */}
              {!ws.billedWith && admin && (
                <SettingRow
                  title="Change plan"
                  description={
                    plan === "individual" ? (
                      <>
                        Team covers all your libraries, up to 10, shared with your team, at{" "}
                        {switchPrice
                          ? `${usd(switchPrice.cents)} a person a ${switchPrice.interval}`
                          : `${priceLabel(PRICES.team, "monthly")} a person a month, or ${usd(PRICES.team.annual * 1200)} a year`}
                        , for at least {MIN_TEAM_SEATS} seats.
                      </>
                    ) : (
                      <>
                        To move to Individual, <a href={enterprise.href}>write to us</a>: the team's
                        people would lose access.
                      </>
                    )
                  }
                >
                  {plan === "individual" && <SwitchToTeamButton price={switchPrice} />}
                </SettingRow>
              )}

              {plan === "team" && team && !ws.billedWith && (
                <SettingRow
                  title="Seats"
                  description={
                    <>
                      {team.seatsUsed} of {team.seats} in use
                      {team.libraries > 1 ? `, across ${team.libraries} libraries` : ""}
                      {seatPrice
                        ? `, at ${usd(seatPrice.cents)} a person a ${seatPrice.interval}. A change is prorated and billed today.`
                        : "."}
                    </>
                  }
                >
                  {team.admin && (
                    <form action={changeSeats} className="flex items-center gap-2">
                      <div className="w-20">
                        <Input
                          id="seats"
                          name="seats"
                          aria-label="Seats"
                          type="number"
                          min={Math.max(MIN_TEAM_SEATS, team.seatsUsed)}
                          max={MAX_TEAM_SEATS}
                          defaultValue={team.seats}
                          {...agentMark("billing.seats")}
                        />
                      </div>
                      <SubmitButton variant="outline" {...agentMark("billing.seats")}>
                        Update seats
                      </SubmitButton>
                    </form>
                  )}
                </SettingRow>
              )}
            </SettingRows>
          </SettingsSection>
        )}

        {/* On or off, what that does; the cap once it's on; then the month's spend. */}
        {credits && plan !== "free" && (
          <SettingsSection title="Pay-as-you-go">
            <SettingRows>
              <SettingRow
                title="Keep going past the month's credits"
                description={
                  <>
                    {credits.pay_as_you_go
                      ? `On: when the month's ${credits.included.toLocaleString("en-US")} credits run out, Libro keeps going at ${indexOveragePrice}, up to the monthly cap.`
                      : `Off: when the month's ${credits.included.toLocaleString("en-US")} credits run out, Libro's cataloging and file reading wait until next month.`}
                    {ws.billedWith
                      ? ` It's your Team's: change it in ${ws.billedWith}'s Billing.`
                      : admin
                        ? ""
                        : " Your library's admins can change it."}
                  </>
                }
              >
                {admin && !ws.billedWith && <PayAsYouGoSwitch enabled={credits.pay_as_you_go} />}
              </SettingRow>
              {/* The cap matters once it's on: only then is it asked. */}
              {admin && !ws.billedWith && credits.pay_as_you_go && (
                <SettingRow
                  title="Monthly cap"
                  description="The most pay-as-you-go may cost in a month."
                >
                  <CountedForm
                    event="cap_set"
                    action={setPayAsYouGoCap}
                    className="flex items-center gap-2"
                  >
                    <div className="w-28">
                      <InputGroup>
                        <InputGroupAddon>
                          <InputGroupText>$</InputGroupText>
                        </InputGroupAddon>
                        <InputGroupInput
                          id="cap"
                          name="dollars"
                          aria-label="Monthly cap"
                          type="number"
                          min={PAYG_CAP_DOLLARS.min}
                          max={PAYG_CAP_DOLLARS.max}
                          step={1}
                          defaultValue={credits.cap_cents / 100}
                          {...agentMark("billing.cap")}
                        />
                      </InputGroup>
                    </div>
                    <SubmitButton variant="outline" {...agentMark("billing.cap")}>
                      Save
                    </SubmitButton>
                  </CountedForm>
                </SettingRow>
              )}
            </SettingRows>
            {(credits.pay_as_you_go || credits.overage > 0 || credits.pay_as_you_go_paused) && (
              <Meters>
                {credits.pay_as_you_go_paused && (
                  <ErrorAlert>
                    Paused: the last payment didn't go through. It resumes when Stripe collects it.
                    Update your card under Manage subscription.
                  </ErrorAlert>
                )}
                {(credits.pay_as_you_go || credits.overage > 0) && (
                  <Meter
                    label="This month"
                    used={credits.overage_cents}
                    limit={credits.cap_cents}
                    format={usd}
                  />
                )}
                {credits.pay_as_you_go_capped && (
                  <p className="text-sm text-muted-foreground">
                    Reached: Libro's cataloging and file reading wait until next month, or until the
                    cap is raised.
                  </p>
                )}
              </Meters>
            )}
          </SettingsSection>
        )}
        {/* The plan grid is for choosing one: a paid plan changes in Change plan, above. */}
        {plan === "free" && (
          <SettingsSection
            title="Plan"
            note="Upgrading keeps this library as it is: its concepts, files, and agents."
          >
            <PlanCards variant="billing" currentPlan={plan} admin={admin} />
            {/* Buying is the admin's: a teammate isn't told how. */}
            {admin && (
              <SectionNote>
                {riskReversal} {taxNote}
              </SectionNote>
            )}
          </SettingsSection>
        )}
      </Sections>
    </>
  );
}
