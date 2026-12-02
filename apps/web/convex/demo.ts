/**
 * The demo library `dev:seedDemo` builds: one believable team's knowledge at
 * a realistic size, so the explorer reads like a real one. Acme's
 * engineering team, four people (fictional, at example.com; one per role:
 * the owner, an Admin, an Editor, a Reader), their agents, about 120
 * concepts in seven folders (three of them two or three deep), none at
 * the root, linked across folders, two months of changes, twelve kept
 * files, and something in every group of Needs you. Data only, built from
 * the compact tables below; dev.ts writes it through the normal paths.
 */

export const DEMO_LIBRARY = "Acme engineering";

export const DEMO_PEOPLE = [
  { email: "maya@example.com", name: "Maya", role: "admin" },
  { email: "priya@example.com", name: "Priya", role: "admin" },
  { email: "gabriella@example.com", name: "Gabriella", role: "member" },
  { email: "omar@example.com", name: "Omar", role: "reader" },
] as const;

export type DemoPerson = (typeof DEMO_PEOPLE)[number]["email"];
/** The agents that write: each teammate's changes come through one of these. */
export const DEMO_AGENTS = ["Claude Code", "Codex", "Grok Build"] as const;
export type DemoAgent = (typeof DEMO_AGENTS)[number];

/** The agent apps each teammate connected: a mix, as a real team's would be (Connect's list). */
export const DEMO_APPS: Record<DemoPerson, string[]> = {
  "maya@example.com": ["Claude Code", "Grok Build"],
  "priya@example.com": ["Claude Code", "Codex", "GitHub Copilot"],
  "gabriella@example.com": ["Codex", "Grok Build", "ChatGPT"],
  "omar@example.com": ["Claude Code", "GitHub Copilot"],
};

export type DemoConcept = {
  id: string;
  type: "Decision" | "Note";
  title: string;
  description: string;
  tags: string[];
  body: string;
  by: DemoPerson;
  agent: DemoAgent;
  /** Days since it was written: its first revision's day. */
  age: number;
  sources?: string[];
  /** See also (frontmatter `related`), set by a later revision. */
  related?: string[];
};

export type DemoSource = {
  id: string;
  title: string;
  location: string;
  kind: "md" | "pdf" | "transcript" | "html";
  text: string;
  by: DemoPerson;
  agent: DemoAgent;
  /** The file it keeps, as an upload would: it downloads from its page. */
  file?: { name: string; mime: string };
};

const MAYA: DemoPerson = "maya@example.com";
const PRIYA: DemoPerson = "priya@example.com";
const GABRIELLA: DemoPerson = "gabriella@example.com";
const OMAR: DemoPerson = "omar@example.com";

const para = (...lines: string[]) => lines.join("\n\n");

/**
 * A PDF's paragraphs, each hard-wrapped at 88 characters as text pulled
 * from a PDF reads, and as demoPdf draws it: a line per line. Pure.
 */
const pdfText = (...paras: string[]) =>
  paras
    .map((p) => {
      const lines: string[] = [];
      let line = "";
      for (const word of p.split(" ")) {
        if (line && line.length + 1 + word.length > 88) {
          lines.push(line);
          line = word;
        } else line = line ? `${line} ${word}` : word;
      }
      return [...lines, line].join("\n");
    })
    .join("\n\n");

/** Twelve kept files of four kinds; the last three no concept cites. */
export const DEMO_SOURCES: DemoSource[] = [
  {
    id: "incident-handbook",
    title: "Incident response handbook",
    location: "https://handbook.acme.test/incident-response",
    kind: "html",
    by: OMAR,
    agent: "Claude Code",
    text: para(
      "# Incident response",
      "An incident is anything that hurts customers: errors, slowness, or data that looks wrong.",
      "This handbook is for everyone at Acme who might notice a problem first, which is everyone. You don't need to be on call to declare an incident, and you will never be blamed for declaring one that turns out to be nothing. Closing an incident takes a minute; finding out an hour late that customers were affected costs far more.",
      "## Declaring an incident",
      "Declare it in #incidents with /incident. The first responder is the lead until they hand off.",
      "The /incident command asks for a one-line summary and a severity, opens a dedicated channel, pages the on-call engineer if you aren't them, and pins a timeline document to the channel. If Slack itself is down, call the on-call engineer's phone from PagerDuty and use the incident bridge link in the pinned message of #oncall.",
      "## Severity",
      "Severity describes customer impact, never the cause or how hard it is to fix.",
      "- **SEV1**: most customers can't work. Page now and post on the status page now. The engineering manager is always involved.\n- **SEV2**: a feature is down or slow for many customers. Page now and post on the status page within 15 minutes.\n- **SEV3**: a few customers are affected. Handle it the next business day unless it gets worse.",
      "When unsure between two levels, pick the higher one. The lead can lower it as more is known.",
      "## The incident lead",
      "The lead coordinates; they don't have to be the one who fixes it. The lead's jobs are to set and update the severity, ask specific people for help, decide on actions such as rolling back a release or failing over a region, keep the timeline, and keep customers informed. If the lead is the best person to debug the problem, they hand the lead role to someone else in the channel, explicitly: \"Omar is now the lead.\"",
      "## The status page",
      "The lead opens the status page within 15 minutes and updates it every 30 minutes.",
      'Write for customers: say what they see and what they can do, not what broke inside. "Some API requests are failing; retries may succeed" is better than "database connection pool exhausted." Never name a vendor or a customer, and never promise a time to fix. Every update is emailed to subscribers, so keep it short. Updates continue every 30 minutes even when there is nothing new, so customers know we\'re still on it.',
      "## Keeping a timeline",
      "Write down what you see and what you do, as it happens, in UTC. Include the things that turned out not to matter; they help the postmortem understand why the investigation took the path it did. Paste graphs and links rather than describing them.",
      "## Communication",
      "- Support gets a summary in #support as soon as the status page is up, so they can answer tickets consistently.\n- Enterprise customers with an SLA get a direct email from the engineering manager for SEV1 incidents.\n- Nobody posts about an ongoing incident on social media except through the status page.",
      "## Closing an incident",
      "An incident is closed when customers are no longer affected, not when the cause is understood. The lead posts a final status page update, marks the incident resolved in Slack with /incident resolve, and names the postmortem's author.",
      "## Postmortems",
      "Within five business days, write a blameless postmortem with follow-ups and owners.",
      "Every SEV1 and SEV2 gets one. The postmortem covers the impact (who was affected, how badly, for how long), the timeline, the cause, and follow-ups, each with an owner and a date. Blameless means we assume everyone acted reasonably with what they knew at the time; when a person's action caused harm, we ask why our tools and processes allowed it. Postmortems are read at the Thursday engineering meeting, and follow-ups are tracked as issues with the postmortem label until they're done.",
      "## Escalation",
      "If you've been stuck for 30 minutes, escalate: first the ops lead, then the engineering manager. Escalating early is a sign of good judgment, not of failure.",
    ),
  },
  {
    id: "soc2-report-2026",
    title: "SOC 2 Type II report, 2026",
    location: "Acme-SOC2-Type-II-2026.pdf",
    kind: "pdf",
    file: { name: "Acme-SOC2-Type-II-2026.pdf", mime: "application/pdf" },
    by: MAYA,
    agent: "Grok Build",
    text: pdfText(
      "SOC 2 Type II report for Acme, Inc. Period: January 1 to June 30, 2026.",
      "Section 1. Independent service auditor's report",
      "We examined Acme, Inc.'s description of its system for providing a hosted application and public API to business customers, and the suitability of the design and operating effectiveness of the controls stated in the description, throughout the period January 1, 2026 to June 30, 2026, to provide reasonable assurance that Acme's service commitments and system requirements were achieved based on the trust services criteria relevant to security and availability.",
      "In our opinion, in all material respects, the description fairly presents the system that was designed and implemented throughout the period, and the controls stated in the description operated effectively throughout the period. No exceptions were noted in the tests of controls described in Section 4.",
      "Section 2. Management's assertion",
      "Acme's management is responsible for designing, implementing and operating effective controls within the system. Management asserts that the controls described in Section 3 were suitably designed and operated effectively throughout the period.",
      "Section 3. Description of the system",
      "Acme provides a multi-tenant application and API to business customers. Each customer account, called a workspace, is hosted in one of two regions, us-east and eu-west. Production runs on a managed Kubernetes service at a major cloud provider, with managed PostgreSQL databases and a managed message queue. Source code is hosted on GitHub, and changes are built and deployed by GitHub Actions. Staff authenticate to all internal systems through a single sign-on provider with hardware security keys.",
      "The engineering team consists of four people: an engineering manager, who is responsible for access reviews and for the control environment, an infrastructure engineer, an API engineer and an operations lead.",
      "Section 4. Controls and tests of operating effectiveness",
      "CC6.1 Access to production is reviewed every quarter by the engineering manager.",
      "Test performed: inspected the access review records for Q1 and Q2 2026, including the list of accounts reviewed, the reviewer's sign-off and the tickets for any removals. Result: no exceptions noted.",
      "CC6.2 Departing employees lose access within one business day.",
      "Test performed: for each of the two departures in the period, compared the termination date with the time the single sign-on account was disabled, and confirmed that access to production and to all third-party tools depended on that account. Result: no exceptions noted.",
      "CC6.6 Production access requires single sign-on with a hardware security key. Test performed: inspected the identity provider's configuration and attempted a sign-in without a key. Result: no exceptions noted.",
      "CC7.2 Backups are encrypted at rest and restored in a test once a quarter.",
      "Test performed: inspected the database backup configuration for encryption at rest, and the records of the restore tests performed in February and May 2026, including the time to restore and the data checks performed. Result: no exceptions noted.",
      "CC7.3 Incidents are handled under a documented incident response process, with postmortems for significant incidents. Test performed: inspected the incident log and the postmortems for the period. Result: no exceptions noted.",
      "CC8.1 Every change to production goes through a reviewed pull request.",
      "Test performed: inspected the branch protection settings on the main branch, which require one approving review and passing checks, with no bypass for administrators, and sampled 25 production deployments to confirm each corresponded to an approved pull request. Result: no exceptions noted.",
      "Section 5. Complementary user entity controls",
      "Customers are responsible for managing their own users' access to their workspaces, for keeping API keys confidential, and for revoking keys that may have been exposed.",
    ),
  },
  {
    id: "support-call-2026-09-12",
    title: "Support planning call, Sep 12, 2026",
    location: "support-planning-2026-09-12.vtt",
    kind: "transcript",
    file: { name: "support-planning-2026-09-12.vtt", mime: "text/vtt" },
    by: GABRIELLA,
    agent: "Codex",
    text: [
      "[00:00:04] Maya: Okay, we're all here. One topic today, mostly. Customers keep asking when we answer. Let's write it down.",
      'Gabriella: Yes, please. I counted last week: eleven tickets asked some version of "when will someone get back to me."',
      "Omar: And what do we tell them now?",
      "Gabriella: Depends who picks it up. Sometimes ten minutes, sometimes three days if it lands on a Friday afternoon.",
      "Maya: Which is the problem. What can we actually promise without burning anyone out?",
      "[00:01:20] Gabriella: We answer within one business day now, nine to five Eastern. That's what happens in practice when nobody's on holiday.",
      "Omar: Answer meaning a real reply, not the auto-acknowledgment.",
      "Gabriella: Right, a person, with something useful. Even if it's \"we're looking into it and here's what we know.\"",
      "Maya: And business days are Monday to Friday?",
      "Gabriella: Monday to Friday, US holidays off. Enterprise contracts can say something faster; those are written in the contract anyway.",
      "[00:03:05] Maya: What about weekends?",
      "Omar: Weekends are pager only, and only for outages.",
      "Omar: I don't want the pager going off on a Saturday because someone can't find the invoice download. The pager is for things customers feel, errors and slowness. Everything else waits for Monday.",
      "Maya: That matches what we said about pager noise. Good.",
      "Gabriella: The status page covers the weekend anyway. If something's broken, it's there.",
      "[00:04:40] Maya: Agreed. One business day, nine to five Eastern, and the pager for outages.",
      "Maya: Gabriella, can you put that on the help site and in the auto-reply?",
      "Gabriella: Will do. I'll also add a time-to-deadline column in the help desk so we can see what's about to miss.",
      "[00:05:30] Maya: Second thing, quickly. Refunds. I've seen two customers ask the same question and get different answers.",
      "Gabriella: That was me and Priya, I think. One got a full refund at three weeks and the other didn't.",
      "Maya: Let's have one rule support can apply without asking anyone. Full refund for a new subscription within fourteen days of the first charge. No questions asked.",
      "Omar: And after that?",
      "Maya: After that, only the unused part of a yearly plan, and only if we caused the problem. An outage, a billing mistake on our side, something we sold that doesn't work.",
      "Gabriella: Monthly renewals?",
      "Maya: No refunds on renewals. They can cancel for the next month. I'll run the fourteen days past legal before we publish it.",
      "[00:08:15] Gabriella: Then I'll update the refund macro once legal is fine with it. That's one of the top three questions we get.",
      "Omar: Last thing from me: who owns support coverage when Gabriella is out?",
      "Maya: Rotate it with the on-call week. Whoever's on call covers the support queue during business hours if Gabriella's away.",
      "Omar: Fine by me.",
      "[00:09:30] Maya: Okay. Summary: support answers within one business day, nine to five Eastern; weekends are pager only, for outages; refunds in full within fourteen days, pending legal. Gabriella owns the help site and macros. Thanks, all.",
    ].join("\n"),
  },
  {
    id: "stripe-billing-guide",
    title: "Stripe Billing integration guide",
    location: "https://docs.acme.test/vendors/stripe-billing",
    kind: "html",
    by: MAYA,
    agent: "Claude Code",
    text: para(
      "# Stripe Billing at Acme",
      "This guide describes how Acme uses Stripe Billing for subscriptions, how the pieces fit together, and the rules every change to billing code must follow. Read it before touching anything under `billing/`.",
      "## The pieces",
      "- **Customers**: one Stripe customer per workspace, created at the first checkout. The workspace stores the customer id.\n- **Subscriptions**: one per paying workspace, with one price (Team monthly or Team yearly) and a quantity equal to the number of seats.\n- **Checkout**: Stripe Checkout pages, opened from the dashboard's upgrade button.\n- **Customer portal**: Stripe's hosted page where customers update cards, download invoices, add tax ids and cancel.\n- **Webhooks**: one endpoint per environment, receiving every subscription, invoice and checkout event.",
      "## The source of truth",
      "Subscriptions are created by checkout; the webhook is the source of truth for the plan.",
      "The redirect back from checkout is a convenience for the person in front of the screen: it shows a thank-you page and refreshes the workspace. It never changes the plan. Browsers close, networks fail, and 3-D Secure confirmations can complete minutes later on a phone. Renewals, failed payments and cancellations in the portal never pass through our pages at all. Only the webhook sees every change, so only the webhook writes the plan, the seat count and the period end.",
      "## Idempotency",
      "Every webhook handler is idempotent: Stripe may deliver an event more than once.",
      "Stripe guarantees at-least-once delivery. It retries events that we didn't acknowledge with a 2xx, and in rare cases delivers an event twice even when we did. Our endpoint stores the id of every event it has processed, and acknowledges and skips an event it has seen. Handlers that send email or create records must be safe to run twice even without that check, because a handler can fail halfway through and be retried.",
      "Events can also arrive out of order. A `customer.subscription.updated` from a minute ago can arrive after a newer one. Handlers therefore fetch the current subscription from the API rather than trusting the copy in the event.",
      "## Failed payments",
      "Failed payments retry on Stripe's smart schedule for up to three weeks.",
      "Smart retries choose the attempt times most likely to succeed, based on Stripe's data across many businesses. We email the billing contact on the first failure and before the last attempt. During the retry period the workspace keeps its plan, and admins see a banner asking them to update the card. If the last attempt fails, Stripe cancels the subscription, and our webhook handler moves the workspace to Free. No data is deleted.",
      "## Test mode",
      "Staging and preview environments use Stripe's test mode with test keys. Live keys are only ever available to production workloads, in the secrets manager under `stripe/live`. Use Stripe's test cards, such as 4242 4242 4242 4242, and test clocks to simulate renewals.",
      "## Replaying events",
      "When a webhook delivery failed and the plan looks wrong, find the event in the Stripe dashboard under Developers, Events, and resend it. Because handlers are idempotent, resending an event that was already processed does nothing. If many deliveries are failing at once, treat it as an incident rather than resending them one by one.",
      "## Rules for billing code",
      "- Never change a plan outside the webhook handler.\n- Always pass an idempotency key on API calls that create or change objects in Stripe.\n- Never log full card details, Stripe secret keys or webhook signing secrets.\n- Test every change against test mode, including a failed payment and a cancellation from the portal.",
    ),
  },
  {
    id: "pen-test-2026",
    title: "Penetration test report, 2026",
    location: "Acme-pen-test-2026.pdf",
    kind: "pdf",
    file: { name: "Acme-pen-test-2026.pdf", mime: "application/pdf" },
    by: PRIYA,
    agent: "Codex",
    text: pdfText(
      "External penetration test of api.acme.test and app.acme.test, October 2026.",
      "1. Executive summary",
      "Acme engaged us to perform an external penetration test of its public API and web application over ten working days in October 2026. Testing was performed from the internet with two test workspaces provided by Acme, one on the Team plan and one on Enterprise with SAML single sign-on configured. The goal was to identify vulnerabilities an external attacker or a malicious customer could exploit.",
      "We identified two findings: one of medium severity and one of low severity. No critical or high findings. Both findings were fixed by Acme during the engagement and the fixes were verified by retesting.",
      "2. Scope",
      "In scope: api.acme.test (all public endpoints, authentication with API keys and OAuth), app.acme.test (the customer dashboard and the admin application), and the webhook delivery system as observed from a receiving endpoint. Out of scope: the status page, Acme's corporate systems, third-party providers such as Stripe, and denial-of-service testing.",
      "3. Methodology",
      "Testing followed the OWASP Web Security Testing Guide and the OWASP API Security Top 10. Areas covered included authentication and session management, authorization between workspaces and between roles, input validation and injection, webhook signature verification, rate limiting, and the handling of credentials in transit and in logs.",
      "4. Findings",
      "Finding 1 (medium): API keys were accepted in a query string. Fixed: headers only.",
      "Description: in addition to the Authorization header, the API accepted an api_key query parameter. Keys passed this way can be recorded in proxy logs, browser history and referrer headers. Recommendation: accept keys only in the Authorization header and reject requests that pass a key in the URL with a clear error. Status: fixed. The API now refuses keys in query strings with a 401 response and the code key_in_query. Verified on retest.",
      "Finding 2 (low): session cookies lacked SameSite=strict on the admin app. Fixed.",
      "Description: the admin application's session cookie was set with SameSite=Lax. Combined with any future cross-site request forgery weakness, this could allow a state-changing request from another site. Recommendation: set SameSite=Strict on the admin application, which is not reached from external links. Status: fixed. Verified on retest.",
      "5. Positive observations",
      "Authorization between workspaces was consistently enforced: we could not read or change another workspace's data with any key, token or session. API keys are shown once and appear to be stored as hashes. Webhook signatures include a timestamp and are verified with a constant-time comparison in Acme's example code. Rate limiting returned 429 responses with Retry-After headers as documented. Error responses did not leak stack traces or internal details.",
      "6. Conclusion",
      "No critical or high findings. Acme's external attack surface is small and well defended for an organization of its size. We recommend retesting annually and after major changes to authentication.",
    ),
  },
  {
    id: "api-outage-review-2026-08",
    title: "API outage review call, Aug 21, 2026",
    location: "api-outage-review-2026-08-21.vtt",
    kind: "transcript",
    file: { name: "api-outage-review-2026-08-21.vtt", mime: "text/vtt" },
    by: OMAR,
    agent: "Claude Code",
    text: [
      "[00:00:03] Maya: Thanks for jumping on. Let's go through it while it's fresh, then write it up properly. Priya, start from the beginning?",
      "Priya: Sure. The deploy reached a hundred percent at 13:58 UTC. It had a library upgrade and a config change in it.",
      "Priya: The connection pool ran dry at 14:02 after the deploy.",
      "Maya: Ran dry how? We hadn't changed traffic.",
      "Priya: The pool size comes from an environment variable with a default. The library upgrade changed the default, and we weren't setting it explicitly. So every pod went from twenty connections to ten. Half the pool.",
      "Omar: And at that point in the afternoon ten isn't enough.",
      "Priya: Not even close. Requests queued for a connection, timed out, and returned 503s. About thirty percent of API calls were failing.",
      "[00:02:10] Maya: When did we know?",
      "Priya: The SLO burn alert paged me at 14:09. I declared a SEV1 at 14:11 and Omar joined.",
      "Omar: I started the rollback at 14:18, once we'd seen the error rate line up with the deploy.",
      "Maya: Seven minutes from declaring to rolling back. Why that long?",
      "Omar: We spent a few minutes checking the database first, because the dashboard looked like a database problem. Fair enough, it sort of was.",
      "[00:03:40] Maya: And then the rollback itself?",
      "Omar: Rolling back took eleven minutes because the old image had been pruned.",
      "Omar: The registry was keeping only the last three images. We'd had a busy day, four deploys, so the image we wanted was gone. The re-run had to rebuild it from scratch.",
      "Priya: So the old image was back at 14:41, and errors were at baseline by about 14:45. Forty-three minutes in total.",
      "Maya: Customer impact?",
      "Omar: Both regions. Webhooks and the dashboard were slow but up. Support got sixty-one tickets. Status page went up at 14:16, so inside the fifteen minutes.",
      "[00:05:20] Maya: Okay. What would have stopped this, or made it short?",
      "Priya: Two things. Nothing watched the pool. If we'd alerted on pool use, we'd have seen it at 14:00, before the errors.",
      "Omar: And the rollback should never wait for a build. That's the whole point of rolling back.",
      "Gabriella: Should the canary have caught it?",
      "Priya: The canary only had five percent of traffic, so its pods weren't under enough load to run out. It looked healthy. That's a separate conversation.",
      "[00:07:05] Maya: Keep the last ten images, and alert when the pool is above 80 percent.",
      "Priya: I'll own both follow-ups.",
      "Maya: And set the pool size explicitly in our config so a library default can't change it again.",
      "Priya: Yes, that's a one-liner. I'll do it today.",
      "Omar: I'll update the rollback runbook to say we keep ten images, and the latency runbook to check the pool early.",
      "[00:08:30] Maya: Good. Priya, can you write the postmortem? Impact, timeline, cause, follow-ups. No blame: the default changed under us and nothing told us.",
      "Priya: On it. I'll have a draft for Thursday.",
    ].join("\n"),
  },
  {
    id: "k8s-upgrade-notes",
    title: "Kubernetes 1.31 upgrade notes",
    location: "k8s-upgrade-1.31.md",
    kind: "md",
    by: PRIYA,
    agent: "Grok Build",
    text: para(
      "# Upgrading the cluster to 1.31",
      "Notes for upgrading both regions' clusters from 1.30 to 1.31. The provider manages the control plane; we upgrade it with one command and then upgrade the node pools ourselves. Plan for half a day per region, during working hours, never on a Friday and never in the holiday freeze.",
      "## Before you start",
      "- Read the Kubernetes 1.31 changelog's deprecations and removals section.\n- Run `kubent` against the cluster to find manifests that use removed APIs, and fix them in the repository first.\n- Check that every deployment has a PodDisruptionBudget, so draining a node never takes all replicas of something down at once.\n- Announce the window in #deploys the day before.",
      "## Order",
      "Upgrade staging first and let it soak for two days.",
      "During the soak, run the normal deploy pipeline against staging at least twice, run the smoke tests, and watch for warnings from the API server about deprecated APIs. Only then move to production, one region at a time, eu-west first since its traffic is smaller.",
      "## Control plane",
      "Upgrade the control plane from the provider's console or CLI. It takes about 20 minutes, during which the API server may be briefly unavailable; running pods are not affected. Don't deploy during this time.",
      "## Node pools",
      "Drain one node pool at a time; the API pool last.",
      "The order is system, then workers, then api. The system pool goes first because it runs the ingress controller, cert-manager and the OpenTelemetry collector, and we want to know they work on 1.31 before anything customer-facing depends on them. Workers go next; their jobs retry, so a drained worker costs little. The API pool goes last, with the autoscaler's minimum raised to six pods for the duration, so each region keeps headroom while nodes are replaced.",
      "For each pool, create a new pool on 1.31 with the same labels and taints, cordon the old nodes, drain them one at a time, and delete the old pool once it's empty. Watch the API dashboard's error rate while the API pool drains.",
      "## Ingress",
      "Check the ingress controller's release notes for removed annotations.",
      "In this upgrade, two annotations we use were renamed in the controller version that supports 1.31. Our manifests were updated in the same pull request as the controller upgrade. A removed annotation is silently ignored rather than failing, so check the rendered NGINX configuration after the upgrade: `kubectl exec` into a controller pod and look for the timeouts and body size limits we set.",
      "## Afterwards",
      "- Restore the API pool's autoscaler minimum to four.\n- Confirm certificates are still Ready with `kubectl get certificates -A`.\n- Run the smoke tests against production.\n- Note the date and anything surprising at the end of this file for next time.",
      "## Log",
      "- Staging upgraded on a Tuesday; two days of soak found nothing.\n- eu-west upgraded the following Monday; the renamed ingress annotations were caught in staging, so nothing broke.\n- us-east upgraded the next day; the API pool drain took 40 minutes.",
    ),
  },
  {
    id: "onboarding-research-q3",
    title: "Onboarding interviews, Q3 2026",
    location: "onboarding-interviews-2026-q3.md",
    kind: "md",
    by: GABRIELLA,
    agent: "Codex",
    text: para(
      "# What eight new customers told us",
      "Between August 4 and September 19, 2026, Gabriella interviewed eight customers who had created a workspace in the previous month. Each session was 30 minutes over video. We asked each person to share their screen and redo their first tasks in a fresh workspace while thinking aloud, then asked a few open questions. Recordings and full notes are in the research folder.",
      "## Who we talked to",
      "- Five engineering leads and three individual engineers.\n- Companies from 8 to 45 people; six in the US, two in Europe.\n- Five had converted to Team by the time of the interview, two were still in their trial, one had dropped to Free.",
      "## Finding 1: inviting a teammate is the hardest step",
      "Six of eight got stuck inviting a teammate: the button sits under Settings.",
      'People looked for an invite button in the top bar, on the home screen, and in the user menu before finding Settings, then Members. Two gave up during the first week and invited nobody, and one of those is the customer who dropped to Free. One lead said: "I assumed the product was single-player until a colleague told me otherwise." This matches the funnel, where the biggest drop is between sign-up and the first invite.',
      "## Finding 2: people want to try before they import",
      "Five wanted a sample project to try before importing their own.",
      "Several were reluctant to connect a real integration or import real data before they understood the product, partly for security reasons and partly because a half-set-up workspace looked broken. Three said they had made a throwaway workspace to experiment, then forgot which was which.",
      "## Finding 3: the API docs are found from search",
      "Everyone found the API docs from search, not from the app.",
      "All eight engineers and leads searched the web for our API documentation, even when they were already signed in. Nobody noticed the docs link in the footer. Two found an old, unversioned docs page first.",
      "## Smaller observations",
      "- The five-step checklist was helpful to everyone who noticed it; two didn't notice it because it was below the fold on a small laptop screen.\n- Empty screens with no explanation confused people, particularly webhooks.\n- Four people asked about the price per seat during the session, unprompted.",
      "## What we'll change",
      "- Move invites to the top bar, for admins, and make inviting the first checklist step.\n- Offer a sample project that can be loaded and removed in one click.\n- Link the API docs from the API keys screen and the help menu, and redirect old docs pages to versioned ones.\n- Give every empty screen one sentence and one button.",
      "We'll check the effect on the funnel's invite step after six weeks.",
    ),
  },
  {
    id: "pricing-review-2026",
    title: "Pricing review call, Oct 3, 2026",
    location: "pricing-review-2026-10-03.vtt",
    kind: "transcript",
    file: { name: "pricing-review-2026-10-03.vtt", mime: "text/vtt" },
    by: MAYA,
    agent: "Grok Build",
    text: [
      "[00:00:05] Maya: Okay, the pricing review. Three things on the list: the Team price, yearly, and trials. Gabriella, you did the buyer interviews, so jump in whenever.",
      "Gabriella: Sure. The short version of the interviews: all ten buyers did the per-seat math first. Nobody read the feature grid before the price.",
      "Maya: Which is an argument for keeping the seat price round and obvious.",
      "Priya: Was anyone put off by fifteen?",
      "Gabriella: Not really. Two said a competitor was cheaper per seat, but both also said it was missing things they needed. Nobody said fifteen was too much for a team their size.",
      "[00:01:50] Maya: Then let's not touch it. Team stays at fifteen a seat. Yearly gets two months free.",
      "Priya: So twelve fifty a month on yearly.",
      "Maya: Twelve fifty, a hundred and fifty a year per seat. Seven of the ten expected a yearly discount anyway, right?",
      "Gabriella: Seven of ten, and most of them guessed two months free without being told.",
      "Maya: Good, we're matching what people expect. And yearly becomes the default on the pricing page toggle.",
      "[00:03:15] Maya: Trials. Gabriella, you had numbers.",
      "Gabriella: Trials go from 30 days to 14; most people decide in the first week.",
      "Gabriella: When I look at the trials that converted this year, the median workspace made its decision on day five. After day ten, almost nobody converts who hadn't already shown real use. The last two weeks of a thirty-day trial mostly produce forgotten workspaces, and then a surprised first charge and a refund request.",
      "Omar: Does fourteen give enterprise buyers enough time? Their procurement is slow.",
      "Maya: Support can extend a trial once, by seven days. Anything beyond that goes to an admin. Enterprise deals go through sales anyway.",
      "[00:05:00] Priya: And no card needed for the trial.",
      "Priya: Right now we ask for a card at sign-up. Eight of Gabriella's ten said that made them put off trying a tool.",
      "Gabriella: And when we tested it in the spring, asking for a card at sign-up halved the number of trial starts.",
      "Maya: Then no card. Day ten sends a reminder, and on day fourteen the workspace drops to Free unless they've added a card. Nothing deleted.",
      "Omar: One trial per company domain, or people will just sign up again.",
      "Maya: Yes. A second sign-up from the same domain starts on Free.",
      "[00:06:40] Maya: How do we know if this worked?",
      "Gabriella: The weekly funnel. I expect more trials and a lower share of them converting, but more paid workspaces in total. We'd want a full quarter before judging.",
      "Maya: So we look at it in January. Anything on currency while we're here?",
      "Priya: Someone asked for euros again last week.",
      "Maya: Still USD only. We revisit when non-US revenue passes forty percent. We're nowhere near.",
      "[00:08:10] Maya: Summary: Team stays at fifteen a seat, yearly at twelve fifty with two months free and the default on the page; trials go to fourteen days with no card; we judge it on the funnel in January. I'll write the decisions up and email existing customers about the trial change. Thanks, everyone.",
    ].join("\n"),
  },
  // No concept cites these yet: Needs you lists the newest as waiting for an agent.
  {
    id: "new-hire-notes",
    title: "New hire notes",
    location: "new-hire-notes.md",
    kind: "md",
    by: MAYA,
    agent: "Claude Code",
    text: para(
      "# New hire notes",
      "Welcome to Acme engineering. These notes cover your first two weeks. They are deliberately short: most of what you need to know is in the team's library, and your agent can search it for you. Ask in #eng-help when something here is wrong or missing, and fix this file when you find out.",
      "## Day one",
      "Day one: IT ships the laptop. Sign in with your Acme Google account, then install the VPN client.",
      "Your Google account is your single sign-on account for every tool we use. IT sends two hardware security keys with the laptop; register both with your Google account before anything else, and keep one at home as a spare. Once the VPN client is installed, you can reach staging and the internal dashboards.",
      "- Join the Slack channels #eng, #eng-help, #deploys, #incidents, #alerts and #oncall.\n- Accept the GitHub organization invite and turn on commit signing.\n- Install the secrets manager CLI and check that you can fetch staging values. You will never need production values on your laptop.\n- Book 30 minutes with each teammate during your first week.",
      "## Setting up the repository",
      "Everything is in one repository. Clone it, install pnpm, run `pnpm install`, then `pnpm dev` to start the API and the web app against a local database seeded with the sample project. The README covers the details. If setup takes more than an hour, something in the instructions is out of date: tell us.",
      "## Week one",
      "Week one: shadow the on-call engineer for a day, and ship one small change to production.",
      "Shadowing means sitting with whoever is on call, watching #alerts with them, and following along on anything that comes up. Ask about every alert: what it means, whether it should have fired, and what they'd do. You'll join the rotation after your fourth week, with a backup for your first shift.",
      "Your first change should be small: a typo, a log line, a test. The point is to go through the whole path once: a branch, a pull request, review, CI, merge, the deploy, and watching it in production. Your onboarding buddy will have picked an issue for you.",
      "## Week two",
      "- Read the incident checklist and the rollback runbook, and run a rollback on staging with your buddy.\n- Pick up a real issue from the current cycle.\n- Write or improve one concept in the library about something you had to learn the hard way.",
      "## Who to ask",
      "Maya runs the team and owns billing. Priya owns infrastructure. Gabriella owns the API. Omar owns operations. When in doubt, ask in #eng-help; someone will point you to the right person.",
    ),
  },
  {
    id: "vendor-security-questionnaire",
    title: "Vendor security questionnaire, 2026",
    location: "Acme-vendor-questionnaire-2026.pdf",
    kind: "pdf",
    file: { name: "Acme-vendor-questionnaire-2026.pdf", mime: "application/pdf" },
    by: PRIYA,
    agent: "Claude Code",
    text: pdfText(
      "Acme's answers to the standard vendor security questionnaire, 2026 edition.",
      "Prepared by Acme's engineering team for customers' security and procurement reviews. Answers are current as of the date of this document. For anything not covered, contact security@acme.test.",
      "1. Company and compliance",
      "1.1 Do you hold a current SOC 2 report? Yes. SOC 2 Type II covering January 1 to June 30, 2026, with no exceptions noted. Available under NDA.",
      "1.2 Do you perform penetration tests? Yes. An external firm tests the API and web application every October. The 2026 test found no critical or high findings; both findings were fixed and verified.",
      "2. Data protection",
      "2.1 Is customer data encrypted? Data is encrypted in transit with TLS 1.2 or later and at rest with AES-256.",
      "2.2 Where is customer data stored? Each workspace's data is stored in one region, us-east or eu-west, chosen at sign-up. An encrypted standby copy is kept in the other region for disaster recovery.",
      "2.3 Are backups encrypted and tested? Yes. Backups are encrypted at rest and a restore is tested every quarter.",
      "2.4 How are API keys stored? Only a salted hash of each key is stored. Keys are shown once, at creation, and are accepted only in the Authorization header.",
      "2.5 Is personal data sent to third parties? Only to the subprocessors listed on our website. Error reports sent to our error tracking provider are scrubbed of email addresses, request bodies and credentials.",
      "3. Access control",
      "3.1 How do staff access production? Production access requires SSO with a hardware key.",
      "3.2 How often is access reviewed? Every quarter, by the engineering manager.",
      "3.3 How quickly is access removed when someone leaves? Within one business day. All tools use single sign-on, so disabling one account removes access everywhere.",
      "3.4 Do customers have SSO? Yes, SAML SSO with SCIM provisioning on the Enterprise plan.",
      "4. Development and change management",
      "4.1 How are changes reviewed? Every change to production goes through a pull request with one approving review and passing automated checks. Branch protection cannot be bypassed, by administrators either.",
      "4.2 How are secrets managed? Secrets are stored in our cloud provider's secrets manager, never in source code. Service secrets rotate every 90 days.",
      "5. Incident response and availability",
      "5.1 Do you have an incident response process? Yes, documented and practiced, with blameless postmortems for significant incidents.",
      "5.2 How are customers notified? On our public status page within 15 minutes of an incident, with updates every 30 minutes. Enterprise customers with an SLA are also contacted directly.",
      "5.3 What is your availability target? 99.9% for the API, measured monthly.",
    ),
  },
  {
    id: "status-page-faq",
    title: "Status page FAQ",
    location: "https://status.acme.test/faq",
    kind: "html",
    by: GABRIELLA,
    agent: "Grok Build",
    text: para(
      "# Status page FAQ",
      "This page answers common questions about status.acme.test, where we report incidents and planned maintenance for the Acme API, dashboard, webhooks and billing.",
      "## How quickly do you post an incident?",
      "We post an incident within 15 minutes of knowing about it.",
      "Often that first post says only that we're investigating. We'd rather tell you early that we know about a problem than wait until we understand it. After that, we update every 30 minutes until it's resolved, even when there's nothing new, so you know we're still working on it.",
      "## How do I get notified?",
      "Subscribe by email or RSS from the top of the page.",
      "Email subscribers get every incident update and maintenance notice. You can choose the components you care about, such as only the API, so you don't hear about the rest. RSS and Atom feeds are available for the whole page. If you use Slack, add the RSS feed to a channel with Slack's RSS app.",
      "## What do the components mean?",
      "- **API**: requests to api.acme.test, including authentication with API keys and OAuth.\n- **Dashboard**: the web application at app.acme.test.\n- **Webhooks**: delivery of webhook events to your endpoints.\n- **Billing**: checkout, plan changes and the customer portal. Billing issues never affect your access to your data.",
      "## What do the incident states mean?",
      "- **Investigating**: we know something is wrong and are finding out why.\n- **Identified**: we know the cause and are working on a fix.\n- **Monitoring**: a fix is in place and we're watching to make sure it holds.\n- **Resolved**: the incident is over.",
      "## Why doesn't the post say what broke?",
      "Our updates describe what you'll see and what you can do about it, because that's what matters while an incident is ongoing. For significant incidents we publish a summary of the cause and what we changed, usually within a week.",
      "## Is there planned maintenance?",
      "Rarely. When we need it, we announce it at least three days in advance, schedule it for low-traffic hours in the affected region, and post updates as it happens.",
      "## Something's wrong but the page says everything is fine",
      "Contact support with the time, what you saw, and the request id from any error response. Problems that affect only a few customers may not appear on the status page, but we still want to know. Support answers within one business day, and outages are handled around the clock.",
    ),
  },
];

const cite = (id: string) => `source:${id}`;

/**
 * One concept, compactly: its id, `D` (a Decision) or `N` (a Note), its
 * title (a claim), its description, its body's blocks (paragraphs, lists,
 * headings, code), and what's not the default: tags, who wrote it, how many
 * days ago, what it cites, and its see-also. Links to other concepts go in
 * the body as `[[id]]`, written out as Markdown links with the target's title.
 */
type Row = [
  id: string,
  type: "D" | "N",
  title: string,
  description: string,
  body: string[],
  opts?: { tags?: string[]; by?: DemoPerson; age?: number; sources?: string[]; related?: string[] },
];

/** Who writes each folder, unless a row says. */
const FOLDER_BY: Record<string, DemoPerson> = {
  api: GABRIELLA,
  billing: MAYA,
  deploys: PRIYA,
  oncall: OMAR,
  decisions: MAYA,
  product: GABRIELLA,
  handbook: MAYA,
  "": MAYA,
};

const ROWS: Row[] = [
  // ---- api/ -----------------------------------------------------------------
  [
    "api/rate-limits",
    "N",
    "API keys get 100 requests a minute",
    "100 requests a minute per API key, answered with 429 and Retry-After past it.",
    [
      "Each API key may make 100 requests a minute. Past that the API answers `429 Too Many Requests` with a `Retry-After` header in seconds.",
      "The limit is per key, not per workspace: a workspace with three keys can make 300 requests a minute in total. Every response carries the current state, so a client can slow down before it hits the wall:",
      "| Header | Meaning |\n| --- | --- |\n| `X-RateLimit-Limit` | Requests allowed per minute (100) |\n| `X-RateLimit-Remaining` | Requests left in the current window |\n| `Retry-After` | Seconds to wait, on a 429 only |",
      "Clients should back off for the number of seconds the header gives, not retry at once. Our SDKs do this for you: see [[api/sdk/typescript]].",
      "Enterprise contracts can raise the limit per key; support sets it in the admin panel and it takes effect within a minute. How the limit is enforced underneath is in [[api/rate-limiting]], and the error body a client gets is described in [[api/errors]].",
    ],
    { age: 0, tags: ["api", "limits"] },
  ],
  [
    "api/rate-limiting",
    "N",
    "A token bucket per key limits API requests",
    "A token bucket per API key: bursts up to 100, refilled over a minute.",
    [
      "Every API key has a token bucket that holds 100 requests and refills over one minute, so a client can burst and then settle at the rate.",
      "**How it works.** Each request takes one token. Tokens come back continuously, about one every 0.6 seconds, rather than all at once at the top of the minute. That avoids the thundering herd a fixed window causes, when every client retries at :00.",
      "- The bucket key is `ratelimit:<key prefix>`, so flushing one workspace's limits is a prefix flush ([[deploys/runbooks/cache-flush]]).\n- The check and the decrement run in one Lua script, so two API pods can't both spend the last token.\n- Health checks and the OAuth token endpoint don't take tokens.",
      "The buckets live in Redis ([[decisions/redis-cache]]); a Redis outage fails open, so customers are never locked out by our cache.",
      "Failing open means a Redis outage removes the limit for its duration. We accept that: the autoscaler absorbs the extra load, and an outage long enough to matter pages the on-call engineer anyway. What clients see is in [[api/rate-limits]].",
    ],
    { age: 9, tags: ["api", "limits"] },
  ],
  [
    "api/versioning",
    "D",
    "API versions are dated and live 12 months",
    "Each breaking change gets a dated version; old versions keep working for 12 months.",
    [
      "## Context",
      "Customers pin integrations for years. Breaking them silently costs us more than keeping old behavior.",
      "Before 2025 we changed response shapes in place and announced them in release notes. Two of our largest customers found out from failing jobs, and support spent a week on it.",
      "## Decision",
      "A client pins a version with the `Acme-Version` header, such as `2026-06-01`. A breaking change ships as a new dated version, and each old one keeps working for 12 months.",
      "A request without the header uses the version the API key was created on, so a new key starts on the newest version and an old integration never moves by surprise. Additive changes (a new field, a new endpoint, a new optional parameter) ship to every version at once and need no new date.",
      "## Consequences",
      "Every handler checks the version once, at the edge. Retiring a version follows [[api/deprecation-policy]].",
      "- Old behavior lives in small transforms at the edge that rewrite a new response into an old shape, never in branches inside handlers.\n- The changelog lists each dated version with its breaking changes.\n- We carry at most a handful of live versions; more than five is a sign we break too often.",
    ],
    { age: 52, related: ["decisions/date-versioned-api"] },
  ],
  [
    "api/errors",
    "N",
    "Every API error is JSON with a code and a docs link",
    "Errors carry a stable code, a message for people, and a link to the docs.",
    [
      "Errors look like this:",
      '```json\n{ "error": { "code": "rate_limited", "message": "Slow down.", "docs": "https://docs.acme.test/errors#rate_limited" } }\n```',
      "The `code` never changes once shipped; the `message` may. See [[api/rate-limits]] for the most common one.",
      "Clients should branch on `code`, never on the message text or on the HTTP status alone: two different 400s need different handling. The codes we see most:",
      "| Status | Code | Means |\n| --- | --- | --- |\n| 400 | `invalid_request` | A parameter is missing or malformed; `error.param` names it |\n| 401 | `unauthenticated` | No key, or a revoked one |\n| 403 | `forbidden` | A read key tried to write ([[api/auth/keys/scopes]]) |\n| 409 | `idempotency_conflict` | Same `Idempotency-Key`, different body ([[api/idempotency]]) |\n| 429 | `rate_limited` | Past the per-key limit |",
      "Every error response also carries a `request_id`. Ask customers for it in support tickets: it finds the request in our logs in seconds. A new code needs an entry on the errors docs page before it ships.",
    ],
    { age: 33 },
  ],
  [
    "api/pagination",
    "N",
    "Lists page with an opaque cursor, 100 at most",
    "List endpoints return `next_cursor`; pass it back to get the next page.",
    [
      "Every list endpoint takes `limit` (default 25, at most 100) and `cursor`. The response holds `data` and `next_cursor`, null on the last page.",
      "Cursors are opaque and expire after 24 hours. Never build one by hand.",
      "We chose cursors over page numbers because offsets get slow on large tables and skip or repeat rows when items are added while a client pages. A cursor encodes the sort key and id of the last row, so the next page starts exactly after it.",
      "- Lists are sorted newest first by `created`, with the id as a tie-breaker.\n- Filters must be the same on every page; a cursor used with different filters returns `400 invalid_request`.\n- An expired cursor returns `400` with the code `cursor_expired`: start again from the first page.",
      "The SDKs wrap this in an iterator, so `for await (const item of acme.invoices.list())` walks every page without handling the cursor at all ([[api/sdk/typescript]]).",
    ],
    { age: 41 },
  ],
  [
    "api/idempotency",
    "N",
    "Writes accept an Idempotency-Key for 24 hours",
    "Send `Idempotency-Key` on a POST and a retry returns the first response instead of writing twice.",
    [
      "A POST with an `Idempotency-Key` header is remembered for 24 hours. The same key with the same body returns the stored response; with a different body, `409`.",
      "**Why it matters.** Networks drop responses, not only requests. Without a key, a client that times out can't tell whether its write happened, and a retry may create a second invoice or a second member. With a key, retrying is always safe.",
      "- Use a fresh random value (a UUID) per logical operation, not per HTTP attempt.\n- Keys are scoped to the API key that sent them, so two customers can't collide.\n- Only completed responses are stored. If the first request is still running, a retry gets `409` with the code `request_in_progress` and should wait a second.\n- GET and DELETE are idempotent already and ignore the header.",
      "Our SDKs add a key to every POST on their own and reuse it across their retries ([[api/sdk/typescript]]).",
      "Billing calls always send one: see [[billing/stripe/webhooks]] for the same idea on Stripe's side.",
    ],
    { age: 27 },
  ],
  [
    "api/deprecation-policy",
    "D",
    "We give 12 months' notice before removing an API version",
    "A version is announced as deprecated a year before it stops answering.",
    [
      "**Context.** Dated versions ([[api/versioning]]) only help if old ones go away on a schedule customers can plan around. Our customers' release cycles are quarterly at best, and some integrations are owned by contractors who left long ago.",
      "**Decision.** A version is announced as deprecated a year before it stops answering.",
      "We email every workspace that called the version in the last 90 days, twice: at the announcement and a month before removal.",
      "Responses from a deprecated version carry a `Sunset` header with the date.",
      "**Consequences.**\n- The dashboard's API page shows each key's version and a banner when it is deprecated.\n- Removal day returns `410 Gone` with the code `version_removed` and a link to the upgrade guide, never a silent switch to a newer version.\n- An extension needs an admin's approval and lasts at most 90 days; it is granted per workspace, not for everyone.\n- Gabriella owns the calendar of removals and reviews it at the start of each quarter.",
    ],
    { age: 50 },
  ],
  [
    "api/openapi-spec",
    "N",
    "The OpenAPI spec is generated from the handlers",
    "`pnpm api:spec` writes openapi.yaml from the route definitions; never edit it by hand.",
    [
      "The spec is built from the zod schemas on each route, so it can't drift from the code.",
      "```sh\npnpm api:spec && git diff --stat openapi.yaml\n```",
      "CI fails when the committed spec differs from a fresh build.",
      "Each route declares its request schema, its response schema and its error codes next to the handler. The generator walks the router, converts each schema to OpenAPI 3.1, and adds the shared parts: the `Authorization` header, the `Acme-Version` header, pagination parameters and the error envelope ([[api/errors]]).",
      "What reads the spec:\n- The docs site, rebuilt on every merge to main.\n- The SDK generators for TypeScript and Python ([[api/sdk/typescript]], [[api/sdk/python]]).\n- The webhook event catalog, from the `x-acme-events` extension.",
      "To document a field, write a `.describe()` on its schema; the text lands in the docs as is. Commit the regenerated `openapi.yaml` in the same pull request as the route change.",
    ],
    { age: 19 },
  ],
  [
    "api/sdk/typescript",
    "N",
    "The TypeScript SDK retries 429s and 5xx with backoff",
    "Built from the OpenAPI spec; retries up to three times with jitter.",
    [
      "Install with `pnpm add @acme/sdk`. The client reads `ACME_API_KEY` from the environment when no key is passed.",
      "It retries `429` (after `Retry-After`) and `5xx` up to three times with exponential backoff and jitter. Generated from [[api/openapi-spec]].",
      "```ts\nimport { Acme } from '@acme/sdk';\nconst acme = new Acme({ maxRetries: 3, timeout: 30_000 });\nfor await (const invoice of acme.invoices.list({ limit: 100 })) console.log(invoice.id);\n```",
      "- **Retries**: a `429` waits the `Retry-After` seconds; a `5xx` or a network error waits 0.5, 1 and 2 seconds plus jitter. A `4xx` other than 429 never retries.\n- **Idempotency**: every POST gets an `Idempotency-Key`, reused across retries ([[api/idempotency]]).\n- **Versions**: the SDK pins the `Acme-Version` it was generated against; upgrading the package is how a client moves to a new version.\n- **Pagination**: list methods return async iterators ([[api/pagination]]).",
      "It runs on Node 20 and later, Deno, Bun and edge runtimes; it has no dependencies beyond `fetch`. Releases follow semver, and a new dated API version is a minor release.",
    ],
    { age: 15 },
  ],
  [
    "api/sdk/python",
    "N",
    "The Python SDK is generated nightly from the spec",
    "Published to PyPI as acme-sdk; same retries as the TypeScript one.",
    [
      "A nightly job regenerates the client from [[api/openapi-spec]] and publishes a patch release when it changed.",
      "Async support uses httpx; the sync client wraps it.",
      "```python\nfrom acme import Acme\nclient = Acme()  # reads ACME_API_KEY\nfor invoice in client.invoices.list(limit=100):\n    print(invoice.id)\n```",
      "It behaves like [[api/sdk/typescript]]: three retries with backoff and jitter on `429` and `5xx`, an `Idempotency-Key` on every POST, and iterators over paginated lists. Models are typed with pydantic, so editors complete field names.",
      "- Supported: Python 3.9 and later.\n- The nightly job runs in GitHub Actions at 03:00 UTC and skips publishing when the generated code is unchanged.\n- A breaking change in the generator (not in the API) is a minor release with a changelog note.",
      "Bugs go to the public repository's issues; Gabriella triages them on Mondays.",
    ],
    { age: 15 },
  ],
  [
    "api/auth/sessions",
    "N",
    "Dashboard sessions last 30 days and roll on use",
    "A session cookie expires after 30 days without use; each request extends it.",
    [
      "Sessions are stored server side; the cookie holds only an id. Signing out anywhere revokes that session alone.",
      "Admins can sign everyone out of a workspace from Settings › Security.",
      "**The cookie.** It is `HttpOnly`, `Secure`, and `SameSite=Lax` on the dashboard. The admin app sets `SameSite=Strict`, which the 2026 pen test asked for and we fixed the same week.",
      "- A session is extended at most once an hour, so busy tabs don't write on every request.\n- Changing a password or turning on two-factor ends every other session of that person.\n- Settings › Security lists a person's own sessions with device and last-seen time, each with a sign-out button.\n- Removing a member from a workspace ends their sessions in it at once.",
      "API keys and OAuth tokens are separate from sessions and are not affected by signing out: see [[api/auth/keys/scopes]] and [[api/auth/oauth-clients]].",
    ],
    { age: 44, sources: [cite("pen-test-2026")] },
  ],
  [
    "api/auth/oauth-clients",
    "N",
    "Third-party apps use OAuth with PKCE",
    "Apps register a client and use the authorization code flow with PKCE; no client secrets in browsers.",
    [
      "When to use: you are building, or helping a customer build, an app that acts on behalf of Acme users rather than with a workspace's own API key.",
      "1. Register the app in Settings › Developer.\n2. Send the user to /oauth/authorize with a PKCE challenge.\n3. Exchange the code at /oauth/token.",
      "Access tokens last an hour; refresh tokens 30 days. Scopes match API key scopes: [[api/auth/keys/scopes]].",
      "**Details that trip people up.**\n- Redirect URIs must match exactly, including the trailing slash. Localhost URIs are allowed on any port for development.\n- Use the `S256` challenge method; `plain` is refused.\n- Refresh tokens rotate: each refresh returns a new one and the old one stops working. Store the new one before using the access token.\n- A user who removes the app under Settings › Connected apps revokes every token it holds.",
      "Server-side apps may also use a client secret, but PKCE is still required. If an app's secret leaks, treat it like a leaked key: [[api/auth/keys/leaked]].",
    ],
    { age: 38 },
  ],
  [
    "api/auth/sso",
    "N",
    "Enterprise workspaces sign in with SAML",
    "SAML SSO is on the Enterprise plan; SCIM keeps members in sync.",
    [
      "We support Okta, Entra ID and Google Workspace as identity providers. Setup is self-serve under Settings › Security.",
      "**Setting it up.** An admin pastes the identity provider's metadata URL, verifies the email domain with a DNS TXT record, and tests a sign-in before turning on enforcement. Once enforced, members of that domain can only sign in through SSO; the workspace's owner keeps a password as a break-glass account.",
      "- **SCIM** creates, updates and deactivates members from the identity provider. Deactivating a person there removes them from the workspace within a minute.\n- **Certificates**: we read the next signing certificate from the metadata URL ahead of time, since the Nov 18 incident ([[oncall/postmortems/2026-11-login-errors]]).\n- **Just-in-time**: a person who signs in through SSO without an account gets one, with the workspace's default role.",
      "SSO for the Team plan is on the 2027 roadmap ([[product/roadmap-2027]]).",
      "Our own staff sign in with SSO too: [[decisions/security/sso-required]].",
    ],
    { age: 36 },
  ],
  [
    "api/auth/keys/scopes",
    "N",
    "API keys are read or write, per workspace",
    "A key belongs to one workspace; a read key can't change anything.",
    [
      "Scopes are `read` and `write`. A key is shown once, when made, and stored only as a hash.",
      "Keys are sent in the `Authorization` header only; query strings are refused since the 2026 pen test.",
      "| Scope | Can | Can't |\n| --- | --- | --- |\n| `read` | GET any resource in the workspace | Create, change or delete anything |\n| `write` | Everything `read` can, plus POST, PATCH, DELETE | Manage members, billing or other keys |",
      "Members, billing and keys are managed only in the dashboard, by an admin, never through a key. A key belongs to one workspace; an integration that serves several workspaces needs a key in each, or OAuth ([[api/auth/oauth-clients]]).",
      "A key used in a query string gets `401` with the code `key_in_query`, so the mistake is obvious rather than silent. How keys are stored: [[api/auth/keys/storage]]. How to replace one: [[api/auth/keys/rotation]].",
    ],
    { age: 47, sources: [cite("pen-test-2026")] },
  ],
  [
    "api/auth/keys/rotation",
    "N",
    "Rotate an API key with a 24-hour overlap",
    "Make the new key, deploy it, then revoke the old one; both work for a day.",
    [
      "When to use: a key is due for rotation, someone who saw it has left, or a customer asks how to replace one without downtime. If the key has leaked, don't rotate slowly: revoke it now ([[api/auth/keys/leaked]]).",
      "1. Create a new key with the same scope.\n2. Deploy it to every client.\n3. Watch the old key's last-used time; revoke it once it stops.",
      "Plan for both keys to work for about 24 hours. That is long enough for scheduled jobs that run daily to pick up the new key, and short enough that two live keys don't become the norm.",
      "**Check afterwards.**\n- The old key's last-used time hasn't moved for a full day before you revoke it.\n- After revoking, watch the workspace's `401` count for an hour: a spike means a client still had the old key.\n- The key list shows only the new key, and its prefix matches what the clients have.",
      "Our own service keys rotate every 90 days: [[deploys/runbooks/rotate-secrets]].",
    ],
    { age: 12 },
  ],
  [
    "api/auth/keys/storage",
    "D",
    "We store only a hash of each API key",
    "Keys are hashed with SHA-256 and a per-key salt; the plain key is never logged.",
    [
      "**Context.** API keys are long-lived credentials that customers paste into servers and CI systems. If our database or a backup leaked, every working key in it would let an attacker act as our customers.",
      "**Decision.** A leaked database must not leak working keys, so the key is hashed on creation and compared by hash.",
      "The first eight characters are kept in clear as a prefix, so a person can tell keys apart.",
      "We use SHA-256 with a per-key salt rather than a slow password hash: keys are long random strings, so brute force is out of reach anyway, and a slow hash would add latency to every request.",
      "**Consequences.**\n- We can never show a key again. The dashboard shows it once, at creation, with a copy button.\n- Support can find a key by its prefix but never read it.\n- The request logger redacts the `Authorization` header before anything is written, and Sentry scrubs it too ([[decisions/sentry]]).\n- Losing a key means making a new one: [[api/auth/keys/rotation]].",
    ],
    { age: 47 },
  ],
  [
    "api/webhooks/signing",
    "N",
    "Our webhooks are signed with HMAC-SHA256",
    "Check the `Acme-Signature` header against the body with your endpoint's signing secret.",
    [
      "The header holds a timestamp and a signature: `t=1717000000,v1=…`. Reject anything older than five minutes.",
      "```ts\nconst expected = hmac(secret, t + '.' + rawBody);\nif (!timingSafeEqual(expected, v1)) throw new Error('bad signature');\n```",
      "**Getting it right.**\n- Sign the raw request body, before any JSON parsing; a parsed and re-serialized body won't match.\n- Compare in constant time, as above, never with `===`.\n- The five-minute window stops replays of an old captured request. Keep server clocks on NTP.",
      "Each endpoint has its own signing secret, shown in Settings › Webhooks. Rolling it keeps the old secret valid for 24 hours, and during that time we send two `v1=` signatures, one per secret, so receivers can switch without dropping events.",
      "To try a handler against real signed events on a laptop, use the CLI's forwarder: [[api/webhooks/testing]]. What the payloads carry: [[api/webhooks/events]].",
    ],
    { age: 24 },
  ],
  [
    "api/webhooks/retries",
    "N",
    "Failed webhooks retry for three days",
    "Any non-2xx answer retries with backoff for 72 hours, then the endpoint is paused.",
    [
      "Retries back off from one minute to six hours. After 72 hours of failures we pause the endpoint and email the workspace's admins.",
      "Delivery runs on the job queue: [[decisions/queue-sqs]].",
      "**What counts as a failure.** Any answer other than a 2xx, a timeout after ten seconds, or a TLS or DNS error. Redirects are not followed. Endpoints should answer quickly and do the work afterwards.",
      "| Attempt | Delay after the previous one |\n| --- | --- |\n| 1 to 3 | 1, 5 and 15 minutes |\n| 4 to 6 | 1, 2 and 4 hours |\n| 7 onwards | every 6 hours, until 72 hours have passed |",
      "- A paused endpoint gets nothing until an admin turns it back on in Settings › Webhooks. Events from the pause are kept for 30 days and can be resent from the same page.\n- Every attempt, with its status code and timing, is listed on the endpoint's page for 30 days.\n- Because of retries, a receiver can get the same event twice; deduplicate on the event id ([[api/webhooks/events]]).",
      "If deliveries back up for every customer at once, the queue itself is the problem: [[oncall/runbooks/queue-backlog]].",
    ],
    { age: 20 },
  ],
  [
    "api/webhooks/events",
    "N",
    "Webhook events name what changed, not the whole object",
    "Payloads carry the object's id and type; fetch the object for its current state.",
    [
      "Events arrive out of order, so a payload with the full object could be stale. Ours carry `id`, `type` and `created`; call the API for the rest.",
      '```json\n{ "id": "evt_4f2a", "type": "invoice.paid", "created": 1717000000, "data": { "object": "invoice", "id": "inv_93c1" } }\n```',
      "This costs a receiver one extra API call per event, and it removes a whole class of bugs: two quick updates delivered in the wrong order can never leave the receiver with the older state.",
      "- Event names are `object.verb` in the past tense: `member.added`, `invoice.paid`, `key.revoked`.\n- An endpoint subscribes to the types it wants; new types never arrive unasked.\n- The event `id` is stable across retries, so it is the deduplication key ([[api/webhooks/retries]]).\n- Events are kept for 30 days and can be listed with `GET /events`.",
      "The event types are listed in [[api/openapi-spec]].",
    ],
    { age: 20 },
  ],
  // ---- billing/ ---------------------------------------------------------------
  [
    "billing/team-pricing",
    "N",
    "Team costs $15 a seat a month",
    "What a Team seat costs, monthly and yearly, and how seat changes are billed.",
    [
      "Team is $15 a person a month, or $12.50 a month billed yearly (two months free).",
      "| Billing | Per seat | Charged |\n| --- | --- | --- |\n| Monthly | $15 a month | Each month, on the sign-up day |\n| Yearly | $12.50 a month ($150 a year) | Once a year, up front |",
      "Adding or removing a seat is prorated and billed at once: [[billing/seats]].",
      "The price was confirmed at the pricing review on Oct 3, 2026: Team stays at fifteen a seat, and yearly keeps its two months free. Buyers compare tools on the price per seat before anything else ([[product/research/pricing-interviews]]), so we keep the number simple and round.",
      "- Prices are in USD only ([[billing/currency]]); sales tax or VAT is added on top where it applies.\n- Every member of a workspace is a seat, admins included. Readers count too.\n- Switching from monthly to yearly takes effect at once, with the unused month credited.\n- The numbers live in one config file shared with the pricing page, so the two can't disagree.",
      "Discounts beyond the yearly one need Maya's approval. The other plans are described in [[billing/plans]].",
    ],
    { age: 2, sources: [cite("pricing-review-2026")], related: ["product/pricing-page"] },
  ],
  [
    "billing/seats",
    "N",
    "Seat changes are prorated to the day",
    "Adding a seat charges the rest of the period at once; removing one credits the next invoice.",
    [
      "Stripe prorates by the second; we round to the day on invoices so they read cleanly.",
      "A workspace can't go below its member count: remove a member first.",
      "**An example.** A monthly Team workspace billed on the 1st adds a member on the 21st of a 30-day month. It is charged $15 × 10/30 = $5.00 at once, on a separate invoice, and the next monthly invoice includes the new seat in full.",
      "- **Adding** a seat charges the remaining days immediately, so a workspace never runs up a large surprise at renewal.\n- **Removing** a seat credits the unused days to the next invoice; it doesn't refund to the card. Refunds are a separate path ([[billing/refunds/partial-refunds]]).\n- **Invites** don't take a seat until they are accepted, so a pending invite costs nothing.\n- **Yearly** plans prorate the same way, over the year.",
      "Seat changes come through the Stripe webhook like every other plan change ([[billing/stripe/webhooks]]). The price per seat is in [[billing/team-pricing]].",
    ],
    { age: 31 },
  ],
  [
    "billing/trials",
    "D",
    "Trials last 14 days and need no card",
    "We moved from 30 to 14 days in October 2026; no card is asked until the trial ends.",
    [
      "**Context.** Trials lasted 30 days and asked for a card at sign-up. Most trials decided in the first week, and a card at sign-up halved trial starts. The long tail of the 30 days mostly produced forgotten workspaces and surprised first charges, which became refund requests.",
      "**Decision.** At the pricing review on Oct 3, 2026 we cut trials to 14 days and dropped the card. A trial is the full Team plan for the workspace, with any number of seats.",
      "**What changes.** Day 10 sends a reminder; day 14 drops to Free unless a card is added. See [[product/onboarding/checklist]].",
      "- Nothing is deleted when a trial ends: the workspace keeps its data on Free and can upgrade any time.\n- A trial can be extended once, by seven days, by support; more needs an admin.\n- One trial per company domain, so a second sign-up from the same domain starts on Free.",
      "**Consequences.** We expect more trial starts and a lower share of them converting, with more paid workspaces overall. We judge the change on the weekly funnel ([[product/analytics/funnel]]) after one full quarter, in January 2027.",
    ],
    { age: 58, sources: [cite("pricing-review-2026")] },
  ],
  [
    "billing/dunning",
    "N",
    "Failed payments retry for three weeks before downgrade",
    "Stripe retries on its smart schedule; we email on the first failure and on the last try.",
    [
      "When to use: a customer asks why their workspace dropped to Free, or why they got a payment-failed email, or support needs to know where a failing workspace is in the process.",
      "1. First failure: email the billing contact.\n2. Stripe retries for up to 21 days.\n3. Last failure: the workspace drops to Free; nothing is deleted.",
      "Stripe's smart retries pick the times most likely to succeed, usually four or five attempts over the three weeks. During that time the workspace keeps every Team feature; the dashboard shows admins a banner with a link to update the card in the customer portal ([[billing/stripe/customer-portal]]).",
      "**After the downgrade.**\n- Members beyond Free's limit become read-only; nobody is removed.\n- Adding a working card in the portal restores Team at once, with a new billing date.\n- The unpaid invoice is voided, not sent to collections, for card customers. Invoiced customers on net terms follow [[billing/invoices/net-terms]].",
      "The webhook drives every step: [[billing/stripe/webhooks]].",
      "Support should never extend a failing workspace by hand; if a customer needs more time, an admin adds a one-off credit instead.",
    ],
    { age: 29 },
  ],
  [
    "billing/coupon-codes-2025",
    "N",
    "Black Friday 2025 codes expired on Dec 1, 2025",
    "The three codes sales used in the 2025 campaign, all expired on Dec 1, 2025.",
    [
      "BF25-TEAM (30% off Team, first year), BF25-IND (20% off Individual), BF25-EDU (50% off for schools). All three expired on Dec 1, 2025.",
      "| Code | Discount | Applied to |\n| --- | --- | --- |\n| BF25-TEAM | 30% off | Team, first year only |\n| BF25-IND | 20% off | Individual |\n| BF25-EDU | 50% off | Schools, with a verified school email |",
      "The codes were Stripe coupons attached to promotion codes, limited to new subscriptions. Customers who redeemed them before Dec 1 kept the discount for its full term; the first-year Team discounts all ran out by the end of November 2026.",
      "Individual no longer exists as a plan, and Stripe refuses the codes at checkout. Support should not honor them by hand.",
    ],
    { age: 60 },
  ],
  [
    "billing/usage-metering",
    "N",
    "API overage is metered hourly and billed monthly",
    "Usage records go to Stripe every hour; the invoice adds them up at the period's end.",
    [
      "A job sums each workspace's calls past its plan every hour and reports one usage record to Stripe.",
      "Reports are idempotent by hour, so a retried job never double-bills: [[api/idempotency]].",
      "**How a call is counted.** The API logs every request with its workspace. The hourly job counts successful calls (2xx) for the hour that just closed, subtracts what remains of the plan's included calls, and reports the rest. Errors and `429`s are never billed.",
      "- The job runs at five past each hour on the job queue ([[decisions/queue-sqs]]), so a late log line still lands in its hour.\n- The usage record's idempotency key is the workspace id and the hour, so running the job twice changes nothing.\n- The dashboard's Usage page reads the same counts, so what customers see matches the invoice.\n- If the job fails for a few hours it catches up on the next run; nothing is lost, since the counts come from logs, not from memory.",
      "A workspace can set a monthly cap on overage under Settings › Billing; past the cap, calls get `429` like any other limit ([[api/rate-limits]]).",
    ],
    { age: 23 },
  ],
  [
    "billing/currency",
    "D",
    "We bill in USD only",
    "One currency keeps prices, refunds and reports simple; cards convert at the bank.",
    [
      "**Context.** About a quarter of paying workspaces are outside the US, mostly in the EU and the UK. Every few months a customer asks to pay in euros or pounds.",
      "**Decision.** Every price, invoice and refund is in US dollars. Customers abroad see their bank's conversion. We revisit when non-US revenue passes 40%.",
      "**Why.** A second currency means a second price list to keep in step, refunds that don't match charges when rates move, and revenue reports that need conversion before anyone can read them. Stripe can do multi-currency, but each price in each currency is another thing to get wrong, and the pricing page would need to localize too.",
      "**Consequences.**\n- Invoices show USD; VAT and GST are still computed for the customer's country ([[billing/stripe/tax]]).\n- Large customers on invoices may pay by international wire, at their own fees ([[billing/invoices/net-terms]]).\n- Finance checks the non-US share every quarter; Maya owns the revisit.",
    ],
    { age: 56 },
  ],
  [
    "billing/stripe/webhooks",
    "N",
    "The Stripe webhook is the source of truth for plans",
    "Checkout only starts a subscription; the webhook sets the workspace's plan.",
    [
      "Every handler is idempotent by event id: Stripe may deliver an event twice.",
      "**Why the webhook decides.** Checkout redirects back to us when a payment succeeds, but a closed tab, a slow 3-D Secure check or a failed renewal never comes through the browser. Only the webhook sees every change, so only the webhook writes the plan.",
      "| Event | What we do |\n| --- | --- |\n| `checkout.session.completed` | Link the Stripe customer to the workspace |\n| `customer.subscription.updated` | Set the plan, seats and period end |\n| `customer.subscription.deleted` | Drop the workspace to Free |\n| `invoice.payment_failed` | Start the failed-payment emails ([[billing/dunning]]) |\n| `invoice.paid` | Clear any payment banner |",
      "- The endpoint verifies Stripe's signature before anything else, with the signing secret from the secrets manager.\n- Each processed event id is stored; a repeat is acknowledged and skipped.\n- Handlers fetch the current subscription from Stripe instead of trusting the event's copy, since events can arrive out of order.",
      "If a plan looks wrong, replay the event: [[billing/stripe/replaying-events]]. If many fail at once, it's an incident: [[oncall/runbooks/stripe-outage]].",
    ],
    { age: 21, sources: [cite("stripe-billing-guide")] },
  ],
  [
    "billing/stripe/replaying-events",
    "N",
    "Replay a failed Stripe event from the dashboard",
    "Find the failed event in Stripe, resend it, and check the customer's plan changed.",
    [
      "When to use: a customer paid but their workspace still shows the old plan, a seat change didn't show up, or Stripe emailed us that webhook deliveries are failing.",
      "1. In Stripe, open Developers › Events and filter by failed deliveries.\n2. Open the event and click Resend.\n3. Check the customer's plan in the admin panel.",
      "Search by the customer's email or Stripe customer id to find the right event quickly. Resending is always safe: every handler is idempotent by event id ([[billing/stripe/webhooks]]), so an event that was in fact processed is skipped.",
      "**Check afterwards.**\n- The admin panel shows the expected plan and seat count.\n- The event's delivery list in Stripe shows a `200` for the resend.\n- The customer gets no duplicate email; if they do, tell Maya, since that handler isn't idempotent.",
      "If more than a handful of events failed in the same hour, don't resend them one by one: that is an incident, and Stripe or our endpoint may be down ([[oncall/runbooks/stripe-outage]]).",
      "If it fails again, page the on-call engineer: [[oncall/incident-checklist]].",
    ],
    { age: 21, sources: [cite("stripe-billing-guide")] },
  ],
  [
    "billing/stripe/test-mode",
    "N",
    "Staging talks to Stripe in test mode only",
    "Staging and previews use test-mode keys; production keys live only in production.",
    [
      "The keys are in the secrets manager under `stripe/test` and `stripe/live` ([[decisions/security/secrets-manager]]). Never copy a live key to staging.",
      "Use the test card 4242 4242 4242 4242 for a payment that succeeds.",
      "Test mode is a separate copy of Stripe: its customers, subscriptions and webhooks don't touch real money or real customers. Staging and every preview environment share one test-mode account, with a webhook endpoint per environment ([[deploys/environments/staging]]).",
      "| Card | What happens |\n| --- | --- |\n| 4242 4242 4242 4242 | Succeeds |\n| 4000 0000 0000 0341 | Attaches, then fails on the first charge (for dunning) |\n| 4000 0027 6000 3184 | Asks for 3-D Secure |",
      "Any future expiry date and any three-digit code work. To test renewals without waiting a month, use Stripe's test clocks on a test customer. The staging database is restored nightly, so test customers made there disappear the next morning while Stripe keeps them; that is expected.",
    ],
    { age: 34 },
  ],
  [
    "billing/stripe/customer-portal",
    "N",
    "Customers change cards and invoices in Stripe's portal",
    "The Billing page links to Stripe's customer portal; we don't build our own forms.",
    [
      "The portal handles cards, invoices, tax ids and cancellation. We listen for its events on the webhook.",
      "**Why not our own forms.** Card forms bring PCI scope, 3-D Secure flows and a long list of local payment rules. Stripe's portal already handles them, in the customer's language, and it changes when the rules do.",
      "- Admins open it from Settings › Billing; the link is a short-lived session made on click.\n- Customers can update the card, download past invoices, add a tax id ([[billing/invoices/tax-ids]]) and change the billing contact ([[billing/invoices/emails]]).\n- Seat changes are made in our dashboard, not in the portal, so seats always match members.\n- Cancelling in the portal ends the plan at the period's end; the webhook moves the workspace to Free then ([[billing/stripe/webhooks]]).",
      "The portal's look and allowed actions are configured in Stripe under Settings › Billing › Customer portal. Change them there in test mode first.",
    ],
    { age: 34 },
  ],
  [
    "billing/refunds/policy",
    "D",
    "New subscriptions are refunded in full within 14 days",
    "A new subscription is refunded in full within 14 days, no questions asked.",
    [
      "We refund a new subscription in full when asked within 14 days of the first charge.",
      "After that, we refund the unused part of a yearly plan only when we caused the problem: [[billing/refunds/partial-refunds]].",
      "**Context.** Refund requests were handled case by case, and two customers asking the same thing got different answers. The support planning call on Sep 12, 2026 asked for one rule that support can apply without escalating.",
      "**Consequences.**\n- Support issues full refunds within the 14 days without approval; the workspace drops to Free when the refund goes through.\n- Monthly renewals after the first charge are not refunded; the customer can cancel for the next period.\n- \"We caused the problem\" means an outage, a billing error of ours, or a feature we sold that doesn't work as described.\n- Legal reviewed the 14 days; changing it needs their sign-off and 30 days' notice to customers.",
      "Disputed charges follow a different path: [[billing/refunds/chargebacks]].",
    ],
    { age: 40, sources: [cite("support-call-2026-09-12")] },
  ],
  [
    "billing/refunds/partial-refunds",
    "N",
    "Partial refunds are prorated from the day of the request",
    "Support issues them from the admin panel; they show as a credit note on the invoice.",
    [
      "When to use: a yearly customer past the first 14 days asks for money back, and the refund policy says we owe it ([[billing/refunds/policy]]).",
      "1. In the admin panel, open the workspace and its invoices.\n2. Pick the invoice, choose Partial, and the panel computes the unused days.\n3. Add a reason; it goes on the credit note and in the audit log.\n4. Submit. The refund goes back to the original card through Stripe.",
      "A refund over $500 needs an admin's approval. The panel holds it until Maya or Priya approves it from their queue.",
      "**An example.** A yearly plan of $1,500 paid on March 1 with a request on September 1 refunds 181 of 365 days: about $744.",
      "**Check afterwards.**\n- The invoice shows a credit note for the amount.\n- The customer gets Stripe's refund receipt by email.\n- The workspace's plan is changed separately if the customer is also leaving; a refund alone doesn't cancel anything.",
    ],
    { age: 40 },
  ],
  [
    "billing/refunds/chargebacks",
    "N",
    "Answer a chargeback within five days with the evidence pack",
    "Stripe gives seven days; we answer in five with logs, invoices and the terms.",
    [
      "When to use: Stripe emails a dispute notice, or a payment shows as disputed in the dashboard. The disputed amount and a $15 fee are taken from our balance at once; winning returns both.",
      "1. Export the workspace's sign-ins and API calls for the period.\n2. Attach the invoice and the terms the customer accepted.\n3. Submit in Stripe's dispute page.",
      "**What wins.** Evidence that the customer used what they paid for: sign-ins by the cardholder's email, API calls on the workspace's keys, and the acceptance of the terms with its date and IP. Write a short summary on top; reviewers at the bank read the first paragraph and little else.",
      "- Answer within five days so a mistake leaves time to fix it before Stripe's seven-day deadline.\n- Don't refund a disputed charge; the dispute already moved the money, and a refund pays twice.\n- If the customer reached out first and we can see a fair complaint, accept the dispute instead of fighting it.",
      "Lost chargebacks are reviewed monthly with [[billing/refunds/policy]] in mind.",
    ],
    { age: 26 },
  ],
  [
    "billing/invoices/emails",
    "N",
    "Invoices go to the billing contact, not every admin",
    "Stripe sends invoices to the billing contact set in the portal.",
    [
      "Every workspace has one billing contact, the email on its Stripe customer. Invoices, receipts and payment-failed notices go there and nowhere else. Admins see every invoice in Settings › Billing whether or not they get the email.",
      "A customer who wants them elsewhere changes the contact in the billing portal ([[billing/stripe/customer-portal]]); we don't forward invoices by hand.",
      "- A shared address such as accounts@ works well; it survives people leaving.\n- Extra recipients can be added in the portal as CC addresses, up to three.\n- The billing contact doesn't need to be a member of the workspace, and isn't a seat.",
      "This is one of the most common support questions; the macro for it links here ([[product/support-macros]]).",
    ],
    { age: 55 },
  ],
  [
    "billing/invoices/tax-ids",
    "N",
    "A tax id on the account shows on every invoice",
    "Customers add VAT or GST ids in the portal; Stripe validates them.",
    [
      "A business customer adds its tax id in the customer portal ([[billing/stripe/customer-portal]]). Stripe checks EU VAT ids against VIES and UK ids against HMRC, and the id prints on every invoice from then on.",
      "EU customers with a valid VAT id are invoiced with reverse charge. Stripe Tax computes the rest.",
      "| Customer | Tax on the invoice |\n| --- | --- |\n| US business or person | Sales tax where we are registered |\n| EU business with a valid VAT id | None; reverse charge noted |\n| EU person, or no valid id | VAT at the customer's country rate |\n| UK business with a VAT id | None; reverse charge noted |",
      "Past invoices are not reissued when a tax id is added later; Stripe can't change a finalized invoice. Support can issue a credit note and a new invoice if a customer's accountant insists. How tax is computed: [[billing/stripe/tax]].",
    ],
    { age: 55 },
  ],
  [
    "billing/invoices/net-terms",
    "D",
    "Net-30 invoices only for yearly plans over $10,000",
    "Smaller customers pay by card; large yearly contracts may pay by invoice within 30 days.",
    [
      "**Context.** Large customers' procurement teams often can't pay by card, and some require 30 or more days to pay any invoice. Chasing unpaid invoices takes time we don't have for small amounts.",
      "**Decision.** Only yearly plans over $10,000 may pay by invoice, due 30 days after issue. Everyone else pays by card through checkout.",
      "Net terms need an admin's approval and a signed order form. Collections follow [[billing/dunning]] after day 30.",
      "**Consequences.**\n- Invoiced customers pay by ACH or wire to the account on the invoice; Stripe matches the payment automatically.\n- The workspace gets the full plan from the start date, before payment.\n- On day 30 an unpaid invoice triggers a reminder to the billing contact, on day 45 a call from Maya, and on day 60 the workspace drops to Free.\n- We never offer net terms longer than 60 days, whatever the contract size.",
    ],
    { age: 46 },
  ],
  // ---- deploys/ ---------------------------------------------------------------
  [
    "deploys/release-process",
    "N",
    "Merging to main deploys to production",
    "Merge to main; GitHub Actions builds, deploys, and runs the smoke tests.",
    [
      "When to use: you have an approved pull request and want it in production. There is no separate release step: main is what runs.",
      "**Before you merge.**\n- CI is green: lint, types, tests and build ([[deploys/ci/github-actions]]).\n- A change customers will see is behind a flag, off ([[deploys/feature-flags]]).\n- A migration is backward compatible with the code running now ([[deploys/runbooks/database-migration]]).\n- It isn't the holiday freeze ([[deploys/freeze-windows]]).",
      "1. Merge the pull request to main.\n2. GitHub Actions builds the image and deploys it to the cluster.\n3. Watch the smoke tests in the Actions run, then check /health.",
      "The Deploy workflow tags the image with the commit, runs migrations, and hands the API to the canary, which sends it 5% of traffic for ten minutes before the rest ([[deploys/canary]]). Workers and the web app roll out at once. A typical deploy takes about twelve minutes from merge to 100%.",
      "**Check afterwards.** Keep an eye on the API dashboard's error rate and p95 latency for fifteen minutes, and on Sentry for new issues tagged with the release. If you merged it, you watch it: don't merge and leave for the day.",
      "Every change to production goes through a reviewed pull request, which is one of our SOC 2 controls ([[decisions/soc2-controls]]).",
      "If it goes wrong: [[deploys/runbooks/rollback]]. The pipeline itself: [[deploys/ci/github-actions]].",
    ],
    {
      age: 57,
      tags: ["deploys", "ci", "kubernetes"],
      sources: [cite("soc2-report-2026")],
      related: ["decisions/kubernetes"],
    },
  ],
  [
    "deploys/manual-deploy",
    "N",
    "Deploying by hand over SSH",
    "The old way: SSH to the app server, pull, and restart the service.",
    [
      "When to use: never, any more. This was the deploy process when the API ran on three VMs, and it is kept for the history.",
      "`ssh deploy@app1.acme.test`, then `git pull` and `sudo systemctl restart acme`. Written before we moved to Kubernetes.",
      "1. SSH to app1 as the deploy user.\n2. `cd /srv/acme && git pull origin main`.\n3. `pnpm install --frozen-lockfile && pnpm build`.\n4. `sudo systemctl restart acme` and watch `journalctl -u acme -f` for a minute.\n5. Repeat on app2 and app3, one at a time, so the load balancer always has two healthy servers.",
      "Migrations were run by hand from app1 before the restart, with `pnpm db:migrate`. A rollback meant checking out the previous commit and repeating every step, which is why a bad deploy could take half an hour to undo.",
      "None of the app servers exist any more: the cluster replaced them in May 2025 ([[decisions/kubernetes]]).",
    ],
    { age: 60, tags: ["deploys", "k8s"], by: OMAR },
  ],
  [
    "deploys/feature-flags",
    "N",
    "New features ship dark behind a flag",
    "New features ship off, then turn on for one customer at a time.",
    [
      "Every feature that changes what customers see ships behind a flag, off. We turn it on for our own workspace first, then for customers who asked, then for everyone.",
      "**Why.** Shipping and releasing are separate decisions. Code can merge to main and deploy the same day ([[deploys/release-process]]) while the feature stays hidden until it is ready, and turning a flag off is faster than any rollback.",
      "1. Add the flag in `flags.ts` with an owner and a short description; it starts off everywhere.\n2. Check it in code with `isOn(flag, workspace)`, at as few places as possible.\n3. Turn it on for the Acme workspace from the admin panel's Flags page.\n4. Add customers who asked for it, then a percentage, then everyone.",
      "- Flags are per workspace, never per person, so everyone in a team sees the same product.\n- Percentage rollouts hash the workspace id, so a workspace doesn't flicker in and out.\n- Every change to a flag is in the audit log with who made it.",
      "A flag older than 90 days gets removed. Why we built our own: [[decisions/feature-flags-in-house]].",
    ],
    { age: 30 },
  ],
  [
    "deploys/canary",
    "N",
    "API releases go to 5% of traffic for ten minutes first",
    "The canary takes 5% of requests; errors above baseline stop the rollout.",
    [
      "Argo Rollouts shifts 5% of traffic to the new pods, waits ten minutes, then goes to 100% if the error rate and p95 latency hold.",
      "A failed canary rolls back on its own and posts in #deploys.",
      '**What "hold" means.** The analysis compares the canary pods with the stable pods over the same ten minutes, not with yesterday, so a traffic spike affects both alike.',
      "| Metric | Fails the canary when |\n| --- | --- |\n| 5xx rate | More than 0.5 points above stable |\n| p95 latency | More than 20% above stable |\n| Pod restarts | Any crash loop |",
      "- Only the API goes through the canary. Workers and the web app roll out at once, since their errors don't reach customers in the same way.\n- To skip the wait in an incident, the on-call engineer can promote by hand with `kubectl argo rollouts promote api`; say so in #incidents.\n- A canary at 5% during low traffic may see too few requests to judge; at night the analysis waits up to 30 minutes for 2,000 requests.",
      "When a release is already at 100% and goes wrong, use [[deploys/runbooks/rollback]].",
    ],
    { age: 18 },
  ],
  [
    "deploys/freeze-windows",
    "D",
    "No deploys from Dec 20 to Jan 3",
    "The holiday freeze: only fixes for customer-facing incidents ship.",
    [
      "**Context.** Half the team is away over the holidays, and so are many customers' engineers. A bad release in that window is noticed later, fixed more slowly, and lands on whoever is on call.",
      "**Decision.** No deploys from Dec 20 to Jan 3. Only fixes for customer-facing incidents ship.",
      "During the freeze a deploy needs the on-call engineer and an admin to agree in #deploys.",
      "The freeze is announced in the first week of December.",
      "**Consequences.**\n- The Deploy workflow refuses to run in the window unless the run is started with the `freeze-override` input and a link to the incident.\n- Merging to main is still allowed; changes wait and go out together on Jan 4, so that first deploy is watched closely.\n- Dependency updates and Renovate pull requests pause in the window ([[deploys/runbooks/dependency-updates]]).\n- Hotfixes follow [[deploys/runbooks/hotfix]].",
    ],
    { age: 6 },
  ],
  [
    "deploys/release-train",
    "D",
    "Mobile releases ship every second Tuesday",
    "The web deploys continuously; the mobile apps ride a two-week train.",
    [
      "**Context.** App store review takes from a few hours to three days, and a mobile release can't be rolled back once people install it. Continuous release, the way the web works ([[deploys/release-process]]), isn't possible.",
      "**Decision.** App store review makes continuous release impossible for mobile, so the train leaves every second Tuesday with whatever is merged.",
      "- The release branch is cut on Monday at noon Eastern from main.\n- Tuesday morning it goes to both stores, with a phased rollout over seven days on each.\n- Anything that misses the train waits two weeks. Nobody holds the train for a feature.\n- A crash fix may ship between trains as a hotfix release, with Priya's approval.",
      "**Consequences.** Mobile features ship behind flags like web ones ([[deploys/feature-flags]]), so a feature can ride the train switched off and be turned on later without a release. Release notes follow the same rhythm ([[product/release-notes]]).",
    ],
    { age: 48 },
  ],
  [
    "deploys/runbooks/rollback",
    "N",
    "Rolling back a bad release",
    "Redeploy the previous image from GitHub Actions; it takes under five minutes.",
    [
      "When to use: a release that just went out is causing errors, slowness or wrong data, and you can't ship a fix faster than undoing it. When in doubt, roll back first and investigate after.",
      "1. In GitHub Actions, open the last good run of Deploy and click Re-run all jobs.\n2. Watch the run: it skips the build and deploys the image that run made. The cluster rolls back to that image.\n3. Check /health and the API dashboard until the error rate and p95 latency are back to where they were before the release.\n4. Then tell #incidents what happened.",
      "Re-running an old run skips the canary, on purpose: the old image was already healthy in production. If the bad change is behind a flag, turning the flag off is faster still ([[deploys/feature-flags]]).",
      "**Migrations.** A rollback doesn't undo migrations, and doesn't need to: every migration is backward compatible with the release before it ([[deploys/runbooks/database-migration]]). Never run a down migration during an incident.",
      "**Check afterwards.**\n- Sentry's new issues for the bad release stop growing.\n- The Deploy workflow's latest successful run is the one you re-ran, so the next merge starts from a known state.\n- The pull request that caused it is reverted on main, or fixed, before anyone merges again.",
      "We keep the last ten images so a rollback never waits for a build: [[oncall/postmortems/2026-08-api-outage]].",
    ],
    { age: 12, tags: ["deploys", "kubernetes", "incident"] },
  ],
  [
    "deploys/runbooks/hotfix",
    "N",
    "A hotfix branches from the deployed tag",
    "Branch from the tag in production, fix, review, and merge back to main.",
    [
      "When to use: production needs a fix now, and main has other changes merged that aren't ready to ship, or the freeze is on. If main is safe to deploy, a normal pull request is simpler ([[deploys/release-process]]).",
      "1. `git switch -c hotfix/<issue> <deployed-tag>`.\n2. Fix with a test, open a pull request against main.\n3. Deploy from the branch with the Deploy workflow's ref input.",
      "Find the deployed tag on the Deploy workflow's latest successful run, or with `kubectl get deploy api -o jsonpath='{.spec.template.spec.containers[0].image}'`. Keep the fix to the smallest change that stops the harm; the cleanup can follow on main.",
      "**Check afterwards.**\n- The pull request still needs a review, even at 2 a.m.; the on-call engineer and one other person is enough.\n- Merge the pull request to main once the hotfix is out, so the next deploy from main doesn't undo it.\n- Delete the branch, and mention the hotfix in the incident's timeline.",
      "During a freeze, follow [[deploys/freeze-windows]].",
    ],
    { age: 25 },
  ],
  [
    "deploys/runbooks/database-migration",
    "N",
    "Migrations run before the deploy and must be backward compatible",
    "Expand, deploy, contract: never drop a column the running code reads.",
    [
      "When to use: any change to the database schema, from a new index to renaming a column.",
      "## The order",
      "1. Add the new column or table (expand).\n2. Deploy code that writes both and reads the new one.\n3. Backfill.\n4. Drop the old one in a later release (contract).",
      "The Deploy workflow runs migrations before the new pods start. For a few minutes the old code runs against the new schema, and after a rollback ([[deploys/runbooks/rollback]]) it may run there for hours, so every migration must work with the code before it.",
      "## Rules",
      "- Create indexes with `CREATE INDEX CONCURRENTLY`, in their own migration, so writes don't lock.\n- A new column is nullable or has a default; make it `NOT NULL` in a later release, after the backfill.\n- Renaming is adding a new column, copying, and dropping the old one: three releases.\n- A migration that takes more than a few seconds on staging's data gets reviewed by Priya.",
      "Large backfills run as jobs, a batch at a time, never in the migration. Why Postgres: [[decisions/postgres]].",
    ],
    { age: 37 },
  ],
  [
    "deploys/runbooks/cache-flush",
    "N",
    "Flush one tenant's cache, never the whole cluster",
    "`acme-cli cache flush --workspace <id>` drops one workspace's keys.",
    [
      "When to use: one workspace sees stale data after a fix, a rate limit is stuck for one customer, or support needs a workspace's settings re-read.",
      "A full flush sends every request to Postgres at once and has caused an outage. Flush by workspace or by key prefix.",
      "```sh\nacme-cli cache flush --workspace ws_123 --prefix ratelimit:\n```",
      "1. Find the workspace id in the admin panel.\n2. Run the flush with the narrowest prefix that fixes the problem: `ratelimit:` for limits ([[api/rate-limiting]]), `settings:` for workspace settings, or no prefix for everything of that workspace.\n3. The CLI prints how many keys it removed; zero usually means the wrong id.",
      "**Check afterwards.** Ask the customer to retry, and watch the database dashboard for a minute; a single workspace's flush shouldn't move it. If several workspaces need flushing, do them one at a time.",
      "The CLI refuses a flush without `--workspace` unless you pass `--all --i-know`, and even then asks the on-call engineer to confirm in #incidents first.",
    ],
    { age: 25, related: ["decisions/redis-cache"] },
  ],
  [
    "deploys/runbooks/rotate-secrets",
    "N",
    "Service secrets rotate every 90 days",
    "A scheduled job rotates them in the secrets manager; pods pick them up on restart.",
    [
      "When to use: the scheduled rotation failed, a secret has to rotate early (someone with access left, or it may have leaked), or you're adding a new secret and need it in the rotation.",
      "The job creates the new value, restarts the deployments that use it one at a time, and revokes the old value an hour later.",
      "1. To rotate one secret now, run the `rotate-secret` workflow in GitHub Actions with the secret's path, such as `stripe/live`.\n2. Watch the workflow: it lists each deployment it restarts and waits for each to be healthy.\n3. After the hour, it revokes the old value and posts in #deploys.",
      "Secrets from vendors (Stripe, the email provider) can't be created by our job; for those, make the new value in the vendor's dashboard, store it as the new version in the manager, then run the workflow with `--external`.",
      "**Check afterwards.**\n- No pod is still running from before the rotation (`kubectl get pods` ages).\n- The error rate didn't move; a spike of `401`s from a vendor means a pod has the old value.",
      "Where secrets live: [[decisions/security/secrets-manager]].",
    ],
    { age: 13 },
  ],
  [
    "deploys/environments/staging",
    "N",
    "Staging mirrors production with anonymized data",
    "staging.acme.test runs the same images, with a nightly copy of anonymized data.",
    [
      "Staging runs the same images as production on a smaller cluster. Its database is restored every night from an anonymized copy of production.",
      "**What anonymized means.** Names, emails, IP addresses and free text are replaced with generated values; ids, sizes and timestamps are kept, so queries behave as they do in production. API keys are replaced, so no production key works on staging.",
      "- Staging deploys from main automatically, a few minutes before production, with the same workflow.\n- Anything you make there is gone the next morning, when the restore runs at 04:00 UTC.\n- It is reachable only on the VPN and through SSO.\n- Upgrades to the cluster go to staging first and soak for two days ([[deploys/kubernetes/node-pools]]).\n- Game days break things here, never in production ([[oncall/game-days]]).",
      "Billing in staging uses Stripe's test mode: [[billing/stripe/test-mode]].",
    ],
    { age: 59, by: OMAR },
  ],
  [
    "deploys/environments/preview",
    "N",
    "Every pull request gets a preview environment",
    "A preview deploys the branch with a fresh database seeded from fixtures.",
    [
      "Previews live at pr-<number>.preview.acme.test and are deleted when the pull request closes.",
      "Each preview is its own namespace on the staging cluster, with the branch's images, a small Postgres seeded from the fixtures in `db/fixtures`, and the sample project loaded ([[product/onboarding/sample-project]]). It is ready about eight minutes after the build job finishes, and the link is posted on the pull request.",
      "- Previews use Stripe's test mode, like staging ([[billing/stripe/test-mode]]).\n- They sleep after two hours without a request and wake on the next one, which takes about 30 seconds.\n- Reviewers should click through a change that customers will see in its preview before approving.\n- No production data ever reaches a preview, anonymized or not.",
    ],
    { age: 43 },
  ],
  [
    "deploys/environments/production",
    "N",
    "Production runs in two regions, us-east and eu-west",
    "Each region serves its own customers; failover is manual.",
    [
      "A workspace lives in one region, chosen at sign-up. Cross-region failover is a runbook, not automatic.",
      "| | us-east | eu-west |\n| --- | --- | --- |\n| Serves | Workspaces created in the Americas and Asia | Workspaces created in Europe |\n| API pods | 4 to 40 | 4 to 40 |\n| Database | Primary, with a standby in eu-west | Primary, with a standby in us-east |",
      "A customer's data stays in its region except for the encrypted standby used for failover, which our terms describe. Moving a workspace between regions is a support request that takes a planned maintenance window.",
      "We keep failover manual because an automatic one can split a region's writes across two primaries, which is worse than an hour of downtime. The steps: [[oncall/runbooks/region-failover]].",
      "The cluster layout: [[deploys/kubernetes/node-pools]].",
    ],
    { age: 43 },
  ],
  [
    "deploys/ci/github-actions",
    "N",
    "CI runs lint, types, tests and build in parallel",
    "Four jobs run on every pull request; all must pass to merge.",
    [
      "```yaml\njobs:\n  lint: …\n  typecheck: …\n  test: …\n  build: …\n```",
      "| Job | Runs | Typical time (warm cache) |\n| --- | --- | --- |\n| lint | Biome and the accessibility checks (axe on the main screens) | 1 minute |\n| typecheck | `tsc` over every package | 2 minutes |\n| test | Unit and integration tests against a Postgres service container | 5 minutes |\n| build | The image, and `pnpm api:spec` compared with the committed spec | 6 minutes |",
      "Branch protection on main requires all four to pass and one approving review. Nobody can bypass it, admins included; that is one of our SOC 2 controls ([[decisions/soc2-controls]]).",
      "The build job pushes the image only on main. Slow runs: [[deploys/ci/build-cache]].",
      "A test that fails intermittently is quarantined, not retried until green ([[deploys/ci/flaky-tests]]). The workflows themselves live in `.github/workflows` and change through pull requests like any other code.",
    ],
    { age: 35 },
  ],
  [
    "deploys/ci/flaky-tests",
    "N",
    "A flaky test is quarantined within a day",
    "Mark it `.skip` with an issue link; the owner fixes it within a week.",
    [
      "A test that fails and then passes on retry is flaky. Quarantine it the same day so CI stays trusted, and file an issue with the failing run.",
      "When to use: CI failed on a test your change didn't touch, and re-running it passed.",
      "1. Open an issue titled `Flaky: <test name>` with a link to the failing run and the error.\n2. Change the test to `test.skip` with a comment that links the issue.\n3. Assign the issue to the test's owner (from CODEOWNERS) with a due date a week out.\n4. Merge the skip on its own, so it's easy to find and revert.",
      "**Why so strict.** When people learn that red sometimes means nothing, they start re-running until green, and a real failure slips through. A skipped test is visible and has an owner; a flaky one quietly erodes trust.",
      "The usual causes are timing (a fixed `sleep`), shared state between tests, and the order of results from Postgres without an `ORDER BY`. The weekly CI report in #eng-help lists every quarantined test and its age.",
    ],
    { age: 16 },
  ],
  [
    "deploys/ci/build-cache",
    "N",
    "Turborepo's remote cache cuts CI to six minutes",
    "Builds and tests hit the remote cache; a cold run takes about 20 minutes.",
    [
      "Turborepo hashes each package's inputs and skips any task whose hash it has seen before, replaying the output from the remote cache instead. A pull request that changes one package rebuilds and retests that package and what depends on it, nothing else.",
      "The cache key includes the lockfile and each package's inputs. Clear it with the Actions workflow `cache-reset` if a build looks stale.",
      "- A change to `pnpm-lock.yaml` touches every package, so dependency updates always run cold, about 20 minutes ([[deploys/runbooks/dependency-updates]]).\n- Environment variables that affect a build must be listed in `turbo.json`, or two builds with different values share one cache entry.\n- Pull requests from forks read the cache but can't write to it.\n- Locally, `pnpm turbo run build --summarize` shows which tasks hit the cache and why the others missed.",
      "Why one repository: [[decisions/monorepo]].",
    ],
    { age: 35 },
  ],
  [
    "deploys/kubernetes/autoscaling",
    "N",
    "The API scales on CPU between 4 and 40 pods",
    "The horizontal autoscaler targets 60% CPU; the minimum covers a region's base load.",
    [
      "Each region's API runs at least 4 pods and at most 40. The horizontal autoscaler adds pods when average CPU across them passes 60%, and removes them as it falls.",
      "Scale-up is fast (one minute), scale-down slow (ten), so a burst doesn't flap.",
      "**Why CPU.** The API is CPU-bound on JSON and auth checks; memory stays flat per pod. We tried scaling on request rate, but a slow database made pods busy without more requests, so CPU tracks real load better.",
      "- Four pods is what a region needs at night with one pod down for a deploy.\n- Forty is a ceiling to protect the database's connection limit: each pod holds a pool of 20 connections.\n- Workers scale on queue depth instead, with their own autoscaler ([[oncall/runbooks/queue-backlog]]).",
      "If pods are pending, the node pool is full: [[deploys/kubernetes/node-pools]].",
    ],
    { age: 10, sources: [cite("k8s-upgrade-notes")] },
  ],
  [
    "deploys/kubernetes/node-pools",
    "N",
    "Three node pools: api, workers, and system",
    "API pods and background workers never share nodes.",
    [
      "| Pool | Runs | Nodes |\n| --- | --- | --- |\n| api | API pods only | 3 to 12, autoscaled |\n| workers | Queue consumers, imports, scheduled jobs | 2 to 8, autoscaled |\n| system | Ingress, cert-manager, the OpenTelemetry collector, Argo | 3, fixed |",
      "Workers can spike memory on large imports; keeping them apart protects API latency.",
      "Pods choose their pool with a node selector, and each pool has a taint, so nothing lands on the wrong pool by accident. The cluster autoscaler adds nodes when pods are pending and removes empty ones after ten minutes.",
      "Upgrades drain one pool at a time, the API pool last.",
      "For the 1.31 upgrade we upgraded staging first and let it soak for two days, then drained system, workers and api in that order, and checked the ingress controller's release notes for removed annotations ([[deploys/kubernetes/ingress]]). How the API fills its pool: [[deploys/kubernetes/autoscaling]].",
    ],
    { age: 10, sources: [cite("k8s-upgrade-notes")] },
  ],
  [
    "deploys/kubernetes/ingress",
    "N",
    "The ingress terminates TLS with certificates from cert-manager",
    "Let's Encrypt certificates renew 30 days before expiry.",
    [
      "The NGINX ingress controller, on the system node pool, terminates TLS for api.acme.test, app.acme.test and the status page's custom domain. Traffic from the ingress to pods is inside the cluster network.",
      "cert-manager requests certificates from Let's Encrypt with DNS-01 challenges and renews each one 30 days before it expires. Certificates last 90 days, so a healthy certificate is never less than 30 days from expiry.",
      "- TLS 1.2 is the minimum; TLS 1.0 and 1.1 are refused.\n- HSTS is on with a one-year max age.\n- Ingress annotations changed in the 1.31 upgrade; check the controller's release notes before any upgrade ([[deploys/kubernetes/node-pools]]).",
      "If a certificate fails to renew, the alert fires 14 days out: [[oncall/runbooks/certificate-expiry]].",
    ],
    { age: 10 },
  ],
  // ---- oncall/ ----------------------------------------------------------------
  [
    "oncall/rotation",
    "N",
    "On call is one engineer a week, Monday to Monday",
    "One engineer a week, handed over at Monday standup.",
    [
      "Each engineer is on call one week in four, Monday to Monday. The handover happens at Monday standup: [[oncall/handover]].",
      "**What on call means.** You carry the pager (PagerDuty on your phone) day and night for the week, answer a page within 15 minutes, and lead any incident you're paged for until you hand it off ([[oncall/incident-checklist]]). During working hours you also watch #alerts and triage what lands there.",
      "- The schedule is in PagerDuty, a quarter ahead; the current person is pinned in #oncall.\n- New engineers shadow a full week before their first shift, and their first week has a named backup.\n- Swapping weeks is fine: change it in PagerDuty and say so in #oncall.\n- If you're sick or can't answer, page the ops lead to take over ([[oncall/escalation-contacts]]).",
      "Only customer impact pages, so a quiet week is the goal, not luck ([[oncall/pager-noise]]).",
      "On-call pay: [[decisions/oncall-pay]].",
    ],
    { age: 45, by: MAYA },
  ],
  [
    "oncall/handover",
    "N",
    "The on-call handover covers open incidents and noisy alerts",
    "Five minutes at standup: what's open, what's noisy, what's half done.",
    [
      "At Monday standup the outgoing engineer hands the pager to the next one ([[oncall/rotation]]). It takes five minutes and covers three things:",
      "- Open incidents and their leads\n- Alerts that fired without customer impact (tune or delete them)\n- Anything half done that the next person must know",
      '**Write it down.** The outgoing engineer posts the same three lists in #oncall before standup, so the handover can be read later and nobody depends on memory. A good note names the alert, how often it fired and what was done; "queue alert was noisy" is not enough.',
      "- Noisy alerts get an issue before the handover ends, owned by the outgoing engineer, who saw them.\n- Incidents still open keep their lead unless the lead hands off explicitly.\n- Postmortems due that week are listed with their authors ([[oncall/postmortem-template]]).",
      "The incoming engineer checks that the PagerDuty app on their phone shows them as on call before standup ends.",
    ],
    { age: 45 },
  ],
  [
    "oncall/escalation-contacts",
    "N",
    "Escalate to the ops lead, then the engineering manager",
    "Who to page after the on-call engineer, in order, with their hours.",
    [
      "1. The on-call engineer (PagerDuty).\n2. Ops lead: omar@example.com, 8 to 6 Eastern.\n3. Engineering manager: maya@example.com, any time for an outage.",
      "**When to escalate.** Page the next person when you're stuck for 30 minutes, when the incident is SEV1 ([[oncall/severity-levels]]), when you need a decision you can't make alone (failing over a region, taking a feature down), or when it involves customer data. Escalating early is never wrong.",
      "| Area | Owner | Reach them |\n| --- | --- | --- |\n| Infrastructure, cluster, database | Priya | PagerDuty, `infra` service |\n| API, webhooks, SDKs | Gabriella | Slack, then phone |\n| Billing and Stripe | Maya | Slack, then phone |\n| Operations and the status page | Omar | PagerDuty, `ops` service |",
      "Outside their hours, the ops lead is reached through the engineering manager. Vendor escalation (Stripe, the cloud provider) goes through the support contracts listed in the finance drive.",
      "How an incident runs: [[oncall/incident-checklist]].",
    ],
    { age: 54 },
  ],
  [
    "oncall/incident-checklist",
    "N",
    "Declare, lead, post, and keep a timeline",
    "Declare it, name a lead, open the status page, and keep a timeline.",
    [
      "When to use: anything that hurts customers (errors, slowness, or data that looks wrong), whether a page woke you or a customer told support. If you're unsure it's an incident, declare it; closing one is cheap.",
      "1. Declare it in #incidents with /incident.\n2. The first responder leads until they hand off.\n3. Open the status page within 15 minutes: [[oncall/status-page]].\n4. Keep a timeline as you go.",
      "**The lead's job** is to coordinate, not to fix everything: set the severity ([[oncall/severity-levels]]), ask for help by name, decide on rollbacks, and post updates. If the lead is also the best person to debug, hand the lead role to someone else.",
      "- /incident opens a channel named for the incident and pins the timeline document.\n- Update the status page every 30 minutes, even when nothing has changed.\n- Write the timeline in UTC, with what you saw and what you did, as it happens.\n- Close the incident when customers are no longer affected, not when the cause is known.",
      "**Afterwards.** The lead writes a blameless postmortem within five business days ([[oncall/postmortem-template]]).",
      "Who to call next: [[oncall/escalation-contacts]]. To undo a release: [[deploys/runbooks/rollback]].",
    ],
    { age: 3, sources: [cite("incident-handbook")] },
  ],
  [
    "oncall/severity-levels",
    "N",
    "Severity is set by customer impact, SEV1 to SEV3",
    "SEV1: most customers down; SEV2: a feature down or slow; SEV3: a few customers affected.",
    [
      "| Level | Impact | Response |\n| --- | --- | --- |\n| SEV1 | Most customers can't work | Page now, status page now |\n| SEV2 | A feature is down or slow | Page now, status page in 15 min |\n| SEV3 | A few customers affected | Next business day |",
      "Severity is about what customers feel, never about the cause. A crashed database replica that nobody notices is not an incident; a slow login for every user is a SEV2 even when every server looks healthy.",
      "- **SEV1** examples: the API returns errors for most requests; nobody can sign in; data is being lost.\n- **SEV2** examples: webhooks are hours late ([[oncall/postmortems/2026-10-webhook-delay]]); search is down; the dashboard is slow for everyone.\n- **SEV3** examples: one enterprise customer's SSO fails ([[oncall/postmortems/2026-11-login-errors]]); a report shows wrong totals for a few workspaces.",
      "The incident lead sets the level and may change it as more is known; raise it early and lower it later rather than the reverse. SEV1 always involves the engineering manager ([[oncall/escalation-contacts]]), and every SEV1 and SEV2 gets a postmortem.",
    ],
    { age: 49, sources: [cite("incident-handbook")] },
  ],
  [
    "oncall/status-page",
    "N",
    "Post on the status page within 15 minutes",
    "The incident lead posts and updates it every 30 minutes until resolved.",
    [
      "status.acme.test is where customers look first when something is wrong. Posting early, even with little to say, saves support dozens of tickets and tells customers we know.",
      "Say what customers see, not the cause: 'Some API requests are failing' beats 'Postgres replica lag'.",
      "1. Open the status page admin from the link pinned in #incidents.\n2. Create an incident, pick the affected components (API, Dashboard, Webhooks, Billing), and set Investigating.\n3. Update it every 30 minutes, and whenever the state changes: Identified, Monitoring, Resolved.\n4. When resolved, post a one-line summary and say a review will follow for SEV1 and SEV2.",
      "- Customers subscribe by email or RSS, so every update is sent; keep them short.\n- Never name a vendor or a customer, and never guess at a time to fix.\n- Planned maintenance goes up at least three days ahead.",
      "The full incident flow is in [[oncall/incident-checklist]].",
    ],
    { age: 49, sources: [cite("incident-handbook")] },
  ],
  [
    "oncall/postmortem-template",
    "N",
    "Postmortems cover impact, timeline, cause and follow-ups",
    "Impact, timeline, cause, and follow-ups with owners, written without blame.",
    [
      "Every SEV1 and SEV2 ([[oncall/severity-levels]]) gets a postmortem within five business days, written by the incident lead and reviewed at the next Thursday engineering meeting. Copy these sections into a new concept under oncall/postmortems/.",
      "## Impact\nWho was affected, and for how long. Use numbers: the share of requests that failed, the number of workspaces, minutes from start to end.",
      "## Timeline\nFrom the incident channel. In UTC, from the first sign of trouble (often before the first alert) to the all-clear.",
      "## Cause\nWhat let it happen, not who. Ask why until you reach something we can change: a missing alert, a step a runbook lacked, a default that was unsafe.",
      "## Follow-ups\nEach with an owner and a date.",
      "**Blameless means** people did what made sense with what they knew. If a person's action caused the outage, the question is why our tools let it.",
      "Follow-ups are tracked as issues with the `postmortem` label; the engineering manager reviews open ones every two weeks. Past examples: [[oncall/postmortems/2026-08-api-outage]].",
    ],
    { age: 53, sources: [cite("incident-handbook")] },
  ],
  [
    "oncall/pager-noise",
    "D",
    "Page only for customer impact",
    "Alerts that don't affect customers go to Slack, not to the pager.",
    [
      "**Context.** In early 2026 the pager fired about 40 times a week, most of it at night and most of it for things that fixed themselves. On-call engineers started sleeping through pages, which is how a real outage gets missed.",
      "**Decision.** The pager is for problems customers feel: errors, slowness, or data loss. Everything else (disk at 70%, a slow batch job) goes to #alerts and is looked at during the day.",
      "Alerts that page are built on SLOs: [[oncall/alerts/slo-burn]].",
      "**Consequences.**\n- Every paging alert names the customer impact in its title and links a runbook.\n- An alert that pages without customer impact is tuned or deleted at the next handover ([[oncall/handover]]).\n- Weekends are pager only, and only for outages, which matches our support hours ([[decisions/support-hours]]).\n- One exception pages without current impact: a disk at 90%, because a full disk stops writes ([[oncall/alerts/disk-space]]).",
      "By November 2026 the pager fired about four times a week.",
    ],
    { age: 51, sources: [cite("incident-handbook"), cite("support-call-2026-09-12")] },
  ],
  [
    "oncall/alerts/slo-burn",
    "N",
    "We page on a fast SLO burn, not on raw error counts",
    "A 2% error budget burn in an hour pages; a slow burn opens a ticket.",
    [
      "The API's SLO is 99.9% of requests under 500 ms without a 5xx, over 30 days.",
      "That leaves an error budget of 0.1% of requests, roughly 43 minutes of full outage a month. We alert on how fast the budget is being spent, not on raw counts, because 50 errors a minute is a disaster at night and noise at peak.",
      "| Burn | Window | Action |\n| --- | --- | --- |\n| 2% of the monthly budget | 1 hour | Page the on-call engineer |\n| 5% | 6 hours | Page |\n| 10% | 3 days | Open a ticket in #alerts |",
      "- Each alert links the API dashboard and [[oncall/runbooks/api-latency]].\n- Requests from our own health checks and from load tests are excluded.\n- When the budget for the month is spent, feature work on the API pauses until reliability work brings it back; Maya makes that call.",
      "Metrics come from OpenTelemetry: [[decisions/opentelemetry]].",
    ],
    { age: 22 },
  ],
  [
    "oncall/alerts/disk-space",
    "N",
    "Disk alerts go to Slack at 70% and page at 90%",
    "Postgres volumes grow on their own; workers' scratch disks are cleaned hourly.",
    [
      "At 70% the alert posts in #alerts. At 90% it pages, because a full disk stops writes.",
      "This is the one paging alert that fires before customers feel anything ([[oncall/pager-noise]]): by the time a full disk hurts, Postgres has already stopped accepting writes and recovery is slow.",
      "**What to do.**\n- **Postgres volume**: the volumes autogrow by 20% when they pass 85%, so a page at 90% means autogrow failed or the disk is growing faster than it can. Grow the volume from the cloud console; it doesn't need a restart. Then look for the cause, often a table bloated by a backfill.\n- **Worker scratch disk**: an hourly job cleans files older than an hour. A page means an import is writing more than expected; find it with `du` on the node and cancel it if needed.",
      "Disk growth is reviewed monthly by Priya, so a volume never gets near 70% by ordinary growth.",
    ],
    { age: 22 },
  ],
  [
    "oncall/runbooks/api-latency",
    "N",
    "High API latency: check the database first",
    "Nine times in ten, slow API means a slow query or an exhausted pool.",
    [
      "When to use: the SLO burn alert fired for latency ([[oncall/alerts/slo-burn]]), customers report a slow API, or p95 on the API dashboard is above 500 ms.",
      "1. Open the API dashboard: is p95 up for every route or one?\n2. One route: find its slow query in the database dashboard.\n3. Every route: check the connection pool and [[oncall/runbooks/database-cpu]].",
      "If a deploy just went out, roll back first and look later: [[deploys/runbooks/rollback]].",
      "**What else it can be.**\n- **Pool exhausted**: the pool use graph sits at 100% and requests wait for a connection. That was the Aug 21 outage ([[oncall/postmortems/2026-08-api-outage]]); the alert at 80% pool use should fire first.\n- **Pods pending**: the autoscaler wants more pods than the node pool holds ([[deploys/kubernetes/autoscaling]]).\n- **One noisy workspace**: the dashboard's top workspaces panel shows one making most of the calls; its rate limit should catch it ([[api/rate-limits]]).\n- **Redis down**: rate limiting fails open and caches miss, so the database takes every read.",
      "**Check afterwards.** p95 is back under 500 ms for 15 minutes, and the incident timeline says which of these it was.",
    ],
    { age: 8, sources: [cite("api-outage-review-2026-08")] },
  ],
  [
    "oncall/runbooks/database-cpu",
    "N",
    "Database CPU over 80%: find the query, then kill or index it",
    "pg_stat_statements names the query; a missing index is the usual cause.",
    [
      "When to use: the database CPU alert posts in #alerts, or you got here from [[oncall/runbooks/api-latency]].",
      "1. Find the query that costs the most:",
      "```sql\nselect query, calls, mean_exec_time from pg_stat_statements order by total_exec_time desc limit 5;\n```",
      "2. Look at what is running now with `select pid, now() - query_start as age, query from pg_stat_activity where state = 'active' order by age desc;`.\n3. If one query has run for minutes and blocks others, cancel it.\n4. If a common query got slow, run `explain analyze` on it in a read replica session and look for a sequential scan on a large table.",
      "Kill a runaway query with `pg_cancel_backend(pid)`. Add the index in a migration: [[deploys/runbooks/database-migration]].",
      "**Don't** create an index by hand in production during the incident unless the on-call engineer and Priya agree; if you do, use `CONCURRENTLY` and add the same index in a migration the next day so the schema matches.",
      "**Check afterwards.** CPU is under 60% for 15 minutes and the query's mean time has dropped. Reset nothing in `pg_stat_statements`; the history helps the postmortem.",
    ],
    { age: 8 },
  ],
  [
    "oncall/runbooks/queue-backlog",
    "N",
    "A growing queue backlog means a stuck worker or a poison message",
    "Check the oldest message's age; scale workers only after ruling out a poison message.",
    [
      "When to use: the queue age alert fires, webhooks arrive late, or usage reports and imports stop finishing.",
      "1. Open the queue dashboard and look at the age of the oldest message, per queue.\n2. If one partition is stuck and the others flow, look for a poison message: the same message id failing over and over in the worker logs.\n3. If every partition is slow, look at the workers: are they running, and are they erroring on a dependency (the database, Stripe, a customer endpoint)?\n4. Only if workers are healthy and simply outnumbered, scale them up.",
      "A message that fails every retry blocks its partition. Move it to the dead-letter queue and alert its owner.",
      "Since the Oct 14 delay ([[oncall/postmortems/2026-10-webhook-delay]]), messages move to the dead-letter queue on their own after five failures, so step 2 is rarer than it was. Check the dead-letter queue anyway: a sudden fill-up there is its own signal.",
      "**Check afterwards.** The oldest message's age falls back under a minute, and anything in the dead-letter queue has an issue and an owner.",
      "Why SQS: [[decisions/queue-sqs]]. Webhook delivery rides this queue: [[api/webhooks/retries]].",
    ],
    { age: 17 },
  ],
  [
    "oncall/runbooks/certificate-expiry",
    "N",
    "A certificate alert means cert-manager couldn't renew",
    "Usually a DNS challenge failing; renew by hand only as a last resort.",
    [
      "When to use: the certificate alert fired, which happens when a certificate is 14 days from expiry. cert-manager should have renewed it at 30 days, so something has failed for two weeks.",
      "1. `kubectl get certificates -A` and find the one that isn't Ready.\n2. `kubectl describe certificate <name>` and read the events.\n3. Follow the chain down: `kubectl get challenges -A` shows the DNS-01 challenge and why it fails.",
      "Check the Certificate resource's events. A failing DNS-01 challenge is the common cause after a DNS change.",
      "- **DNS credentials**: cert-manager's token for the DNS provider expired or lost permissions. Rotate it in the secrets manager.\n- **Zone moved**: a record was moved to another zone or provider. Update the issuer.\n- **Rate limited**: Let's Encrypt limits failed attempts; wait an hour after fixing the cause.",
      "Deleting the failed CertificateRequest makes cert-manager try again at once. Uploading a certificate by hand is a last resort, and needs a calendar reminder, since nothing will renew it.",
      "How certificates are issued: [[deploys/kubernetes/ingress]].",
    ],
    { age: 17 },
  ],
  [
    "oncall/runbooks/stripe-outage",
    "N",
    "When Stripe is down, we queue billing changes and wait",
    "Never grant or remove plans by hand during a Stripe outage; the webhook catches up.",
    [
      "When to use: checkout or the customer portal fails for many customers, Stripe's webhook deliveries stop, or status.stripe.com reports an incident.",
      "Check status.stripe.com. Post on our status page that upgrades may be delayed. When Stripe recovers, failed webhooks replay on their own.",
      "1. Confirm it's Stripe and not us: our webhook endpoint answers and our logs show no errors of our own.\n2. Declare an incident at SEV2 if checkout is down ([[oncall/incident-checklist]]).\n3. Post on the status page, under Billing: 'Upgrades and plan changes may be delayed. Your workspace keeps working.'\n4. Tell support to reassure customers that nothing is lost.",
      "**Why we wait.** Granting a plan by hand during the outage creates a workspace whose plan Stripe doesn't know about; when the webhook catches up, the two disagree and someone gets charged wrongly. Failed payments in the meantime simply join the normal retry schedule ([[billing/dunning]]).",
      "Afterwards, check for stuck events: [[billing/stripe/replaying-events]].",
    ],
    { age: 14 },
  ],
  [
    "oncall/postmortems/2026-08-api-outage",
    "N",
    "Aug 21 API outage: a pool exhausted by a deploy, rollback slowed by a pruned image",
    "43 minutes of errors for about 30% of API calls; two follow-ups shipped.",
    [
      "## Impact\nAbout 30% of API calls failed for 43 minutes.",
      "Errors were `503`s from pods that couldn't get a database connection. Customers in both regions were affected; webhooks and the dashboard were slow but working. Support received 61 tickets.",
      "## Timeline\n- 13:58 UTC: a deploy with a configuration change reaches 100%.\n- 14:02: the connection pool runs dry; the error rate climbs.\n- 14:09: the SLO burn alert pages Priya; she declares a SEV1.\n- 14:18: Omar starts a rollback; it waits eleven minutes for an image rebuild.\n- 14:41: the old image is back; errors fall to baseline by 14:45.",
      "## Cause\nA deploy halved the connection pool size. The rollback waited eleven minutes because the previous image had been pruned.",
      "The pool size came from an environment variable whose default changed in a library upgrade; nothing in CI or the canary looked at pool use. The image registry kept only the last three images, and a busy day of deploys had pruned the one we needed.",
      "## Follow-ups\n- Keep the last ten images (done)\n- Alert at 80% pool use (done)",
      "Both shipped within a week, owned by Priya. The rollback runbook now relies on the kept images ([[deploys/runbooks/rollback]]), and the latency runbook checks the pool early ([[oncall/runbooks/api-latency]]).",
    ],
    {
      age: 42,
      sources: [cite("api-outage-review-2026-08")],
      related: ["deploys/runbooks/rollback"],
    },
  ],
  [
    "oncall/postmortems/2026-10-webhook-delay",
    "N",
    "Oct 14 webhook delay: a poison message blocked a partition for two hours",
    "Webhooks to 12% of endpoints arrived up to two hours late.",
    [
      "## Impact\nWebhooks to 12% of customer endpoints arrived up to two hours late, for about two hours on Oct 14. No events were lost, and every one was delivered once the partition was cleared.",
      "## Cause\nOne malformed event failed every retry and blocked its queue partition. We added a dead-letter queue after five failures.",
      "The event carried a customer's display name with an invalid Unicode sequence that the serializer rejected. The worker retried it forever, and the partition, ordered for fairness, waited behind it. Nothing alerted, because the queue as a whole was moving.",
      "## Follow-ups\n- Dead-letter queue after five failures (done, Priya)\n- Alert on the oldest message's age per partition, not only on queue depth (done, Omar)\n- Sanitize display names on input (done, Gabriella)",
      "Webhook delivery is moving fully onto the job queue with these protections ([[api/webhooks/retries]]).",
      "Runbook updated: [[oncall/runbooks/queue-backlog]].",
    ],
    { age: 32 },
  ],
  [
    "oncall/postmortems/2026-11-login-errors",
    "N",
    "Nov 18 login errors: an SSO certificate rotated without notice",
    "One enterprise customer couldn't sign in for 25 minutes.",
    [
      "## Impact\nEvery member of one enterprise workspace using SAML SSO failed to sign in for 25 minutes. API keys and existing sessions kept working, so their integrations were unaffected. SEV3 ([[oncall/severity-levels]]).",
      "## Cause\nThe customer's identity provider rotated its signing certificate. We now accept the next certificate from the metadata URL ahead of time.",
      "We stored the certificate when the customer set up SSO and never refreshed it. Their identity provider published the new certificate in its metadata two weeks before switching, but we weren't reading the metadata after setup. The customer's admin noticed first and emailed support; Gabriella updated the certificate by hand.",
      "## Follow-ups\n- Read each workspace's metadata URL daily and trust the next certificate as soon as it appears (done)\n- Email the workspace's admins when a certificate is two weeks from expiry (done)",
      "See [[api/auth/sso]].",
    ],
    { age: 11 },
  ],
  // ---- decisions/ ---------------------------------------------------------------
  [
    "decisions/postgres",
    "D",
    "Postgres, not MongoDB",
    "Chosen in 2024 for transactions and joins across the billing tables.",
    [
      "**Context.** Billing needs transactions across invoices, seats, and credits, and reports need joins. The first prototype ran on MongoDB, and a seat change that updated the workspace and wrote an invoice line could half succeed, leaving the two out of step.",
      "**Decision.** Postgres gives both; we chose it over MongoDB in March 2024.",
      "We run the cloud provider's managed Postgres, one primary per region with a standby in the other ([[deploys/environments/production]]). Flexible data that really is a document, such as webhook payloads and integration settings, goes in `jsonb` columns rather than a second database.",
      "**Consequences.**\n- Schema changes need migrations, written to be backward compatible ([[deploys/runbooks/database-migration]]).\n- Reports run on a read replica so they never slow the API.\n- Redis is a cache in front of Postgres, never a second source of truth ([[decisions/redis-cache]]).\n- Slow queries are our most common cause of latency; the runbook starts there ([[oncall/runbooks/database-cpu]]).",
    ],
    { age: 60, related: ["deploys/runbooks/database-migration"] },
  ],
  [
    "decisions/monorepo",
    "D",
    "One monorepo with pnpm and Turborepo",
    "Every service and the web app live in one repository.",
    [
      "**Context.** In 2024 the API, the web app, the SDKs and shared types lived in five repositories. A change to an API response meant three pull requests merged in the right order, and the shared types package was always a version behind somewhere.",
      "**Decision.** One repository, pnpm workspaces, Turborepo for builds. A change that spans the API and the web app is one pull request.",
      "- `apps/` holds what deploys: the API, the web app, the workers.\n- `packages/` holds what is shared: types, the database client, the UI components, the SDK generators.\n- One lockfile, one set of lint and format rules, one CI pipeline.",
      "**Consequences.** Every pull request runs only what it touched, thanks to the cache. Without that, CI would take 20 minutes per change. Module boundaries are kept with lint rules on imports rather than repository walls, which also keeps a single deployable API viable ([[decisions/no-microservices]]).",
      "CI caching makes it fast enough: [[deploys/ci/build-cache]].",
    ],
    { age: 59, by: GABRIELLA },
  ],
  [
    "decisions/kubernetes",
    "D",
    "Run on managed Kubernetes",
    "We moved from VMs to managed Kubernetes in 2025 for autoscaling.",
    [
      "**Context.** Until 2025 the API ran on three VMs behind a load balancer, deployed by hand over SSH ([[deploys/manual-deploy]]). Traffic doubled at month ends when customers ran their reports, and we sized the VMs for the peak, paying for idle machines the rest of the month. A bad deploy took half an hour to undo.",
      "**Decision.** In May 2025 we moved from three VMs to a managed Kubernetes cluster, so the API scales with traffic: [[deploys/kubernetes/autoscaling]].",
      "We chose the cloud provider's managed control plane so nobody on the team runs etcd or upgrades masters. We considered a platform-as-a-service, but the workers' memory spikes and the two-region layout needed more control than it offered.",
      "**Consequences.**\n- Deploys are a GitHub Actions workflow and a rollback is a re-run ([[deploys/release-process]]).\n- Workloads are separated by node pool ([[deploys/kubernetes/node-pools]]).\n- Someone has to own the cluster: Priya does, and upgrades it twice a year, staging first.",
    ],
    { age: 58, tags: ["kubernetes", "k8s"], by: OMAR },
  ],
  [
    "decisions/support-hours",
    "D",
    "Support answers within one business day",
    "Support answers within one business day, 9 to 5 Eastern; weekends are pager only.",
    [
      "**Context.** Customers kept asking when they would hear back, and we had never written it down. Response times ranged from minutes to three days depending on who saw the ticket. The support planning call on Sep 12, 2026 settled it.",
      "**Decision.** We answer support within one business day, 9 to 5 Eastern. On weekends only outages are handled, through the pager: see [[oncall/pager-noise]].",
      '- "Answer" means a person replies with something useful, not an automatic acknowledgment.\n- Business days are Monday to Friday, excluding US federal holidays.\n- Enterprise contracts may include faster response times; those are listed in the contract and handled the same way, earlier.',
      "**Consequences.** The help desk shows each ticket's time to the deadline, and Gabriella reviews misses every Monday. The status page covers outages at any hour ([[oncall/status-page]]), so customers have somewhere to look on a weekend. The common questions have macros ([[product/support-macros]]).",
    ],
    { age: 5, sources: [cite("support-call-2026-09-12")] },
  ],
  [
    "decisions/soc2-controls",
    "N",
    "SOC 2 controls we committed to",
    "Quarterly access reviews, encrypted backups, and offboarding within a day.",
    [
      "From the 2026 report: production access is reviewed every quarter, departing people lose access within one business day, backups are encrypted and test-restored each quarter, and every change goes through a reviewed pull request ([[deploys/release-process]]).",
      "| Control | What we do | Who |\n| --- | --- | --- |\n| CC6.1 | Review production access every quarter | Engineering manager (Maya) |\n| CC6.2 | Remove a departing person's access within one business day | Maya, with IT |\n| CC7.2 | Encrypt backups at rest; restore one in a test each quarter | Priya |\n| CC8.1 | Every production change through a reviewed pull request | Everyone; enforced by branch protection |",
      "The report covers January 1 to June 30, 2026 and found no exceptions. The next audit period runs through the end of 2026.",
      "- Offboarding is one switch because every tool signs in through SSO ([[decisions/security/sso-required]]).\n- Branch protection on main can't be bypassed, by admins either ([[deploys/ci/github-actions]]).\n- Evidence (access review sign-offs, restore test logs) goes in the compliance folder of the shared drive the week it happens, not the week before the audit.",
    ],
    { age: 14, sources: [cite("soc2-report-2026")] },
  ],
  [
    "decisions/date-versioned-api",
    "D",
    "Date-based API versions over v1, v2",
    "Dated versions let us ship small breaking changes without a big-bang v2.",
    [
      "**Context.** By early 2025 we had a list of a dozen breaking changes we wanted in the API: renamed fields, stricter validation, a new error shape. The usual answer is a v2 with all of them.",
      "**Decision.** A v2 would bundle years of changes into one painful migration. Dated versions break one thing at a time: [[api/versioning]].",
      "**Why.** With a v2, customers face every change at once and many never move; we would then run v1 and v2 side by side for years. With dated versions, each change is small, documented on its own, and customers upgrade at their own pace by changing one header. Stripe works this way, and our customers already know the pattern from it.",
      "**Consequences.**\n- We maintain edge transforms for each live version instead of two code paths.\n- Each version's life is bounded by the deprecation policy ([[api/deprecation-policy]]).\n- The changelog becomes the source of truth for what each date changed, so writing it well is part of shipping.",
    ],
    { age: 57, by: GABRIELLA },
  ],
  [
    "decisions/redis-cache",
    "D",
    "Redis for cache and rate limits, never as a database",
    "Anything in Redis must be safe to lose; the source of truth is Postgres.",
    [
      "**Context.** Redis is fast and convenient, and it is tempting to keep sessions, job state or counters there for good. Twice in 2024 a Redis restart lost data someone had stored only there.",
      "**Decision.** Redis holds the rate-limit buckets ([[api/rate-limiting]]) and read caches. A Redis outage degrades speed, never correctness.",
      "- Every key has a TTL; nothing lives in Redis forever.\n- Sessions live in Postgres ([[api/auth/sessions]]); background jobs live in SQS ([[decisions/queue-sqs]]).\n- Code that reads from Redis must handle a miss and a connection error the same way: fall through to Postgres, or fail open for rate limits.\n- Keys are prefixed by purpose and workspace, so they can be flushed narrowly ([[deploys/runbooks/cache-flush]]).",
      "**Consequences.** We run Redis without persistence and without backups, which keeps it cheap and simple. A Redis outage shows up as slower responses and more database load, and the latency runbook covers it.",
    ],
    { age: 39 },
  ],
  [
    "decisions/queue-sqs",
    "D",
    "SQS for background jobs",
    "Managed, at-least-once, with dead-letter queues; we don't run our own broker.",
    [
      "**Context.** Webhook delivery, usage metering, imports and emails all run in the background. In 2024 they ran on a Postgres-backed job table, which locked under load and competed with API queries.",
      "**Decision.** We considered RabbitMQ and Kafka. SQS needs no operations and our throughput is modest. Every consumer is idempotent because delivery is at least once.",
      "| Option | Why not |\n| --- | --- |\n| RabbitMQ | A broker to run, patch and fail over ourselves |\n| Kafka | Built for far more throughput than we have, at a much higher cost to operate |\n| Postgres job table | What we were leaving: contention with the API's queries |",
      "**Consequences.**\n- Consumers deduplicate by message id or an idempotency key ([[api/idempotency]]).\n- Every queue has a dead-letter queue after five failures, since the Oct 14 delay ([[oncall/postmortems/2026-10-webhook-delay]]).\n- Workers scale on queue depth, on their own node pool.",
      "Running it: [[oncall/runbooks/queue-backlog]].",
    ],
    { age: 39, by: PRIYA },
  ],
  [
    "decisions/no-microservices",
    "D",
    "One API service until a team needs its own deploys",
    "We split a service out only when a separate team owns and deploys it.",
    [
      "**Context.** With four engineers, every new area (billing, webhooks, search) raised the question of whether it should be its own service.",
      "**Decision.** Splitting early costs network calls, versioning and on-call load. The monorepo keeps modules apart without separate services: [[decisions/monorepo]].",
      "We split a service out only when a separate team owns and deploys it. Until then the API is one deployable with clear internal modules, and background work runs in workers built from the same code.",
      "**Consequences.**\n- A function call between modules can't time out, and a refactor across modules is one pull request.\n- Modules may import each other only through their public `index.ts`; a lint rule enforces it, so a later split stays possible.\n- One deploy pipeline, one set of dashboards, one thing to page on.\n- If the API's build or test time becomes the bottleneck, we revisit; at six minutes it isn't.",
    ],
    { age: 28 },
  ],
  [
    "decisions/opentelemetry",
    "D",
    "OpenTelemetry for traces and metrics",
    "Vendor-neutral instrumentation; the backend can change without touching code.",
    [
      "**Context.** We changed observability vendors once in 2024, and it meant rewriting instrumentation across every service. The vendor's SDK had also crept into business code through custom metrics.",
      "**Decision.** Every service exports OTLP to a collector, which forwards to our current vendor. Alerts are built on these metrics: [[oncall/alerts/slo-burn]].",
      "- The collector runs on the system node pool ([[deploys/kubernetes/node-pools]]) and samples traces: every error, and 10% of everything else.\n- Code uses only the OpenTelemetry API; the vendor appears in the collector's configuration and nowhere else.\n- Product events travel through the same pipeline as logs ([[product/analytics/events]]).",
      "**Consequences.** Switching vendors is a collector change and a dashboard migration, not a code change. Errors still go to Sentry, which is better at grouping them ([[decisions/sentry]]).",
    ],
    { age: 30, by: PRIYA },
  ],
  [
    "decisions/sentry",
    "D",
    "Sentry for errors, with personal data scrubbed",
    "Exceptions go to Sentry; emails and tokens are scrubbed before they leave the process.",
    [
      "**Context.** Traces tell us how slow things are; they are poor at grouping thousands of exceptions into a few issues with owners. We also send error reports outside our infrastructure, so what they contain matters for SOC 2 and for customers' trust.",
      "**Decision.** Exceptions from the API, the workers and the web app go to Sentry.",
      "The SDK's `beforeSend` drops request bodies and masks emails. Release tracking ties each error to a deploy.",
      "- Headers are filtered to an allowlist; `Authorization` and cookies never leave ([[api/auth/keys/storage]]).\n- User context is the internal user id only, never a name or an email.\n- New issues in a release post in #deploys, so whoever merged sees them ([[deploys/release-process]]).",
      "**Consequences.** Debugging sometimes needs the request body Sentry dropped; for that, use the `request_id` to find the request in our own logs, which stay in our infrastructure.",
    ],
    { age: 30 },
  ],
  [
    "decisions/feature-flags-in-house",
    "D",
    "Our own feature flags, in Postgres",
    "A flags table and a cached lookup beat a vendor for our size.",
    [
      "**Context.** We wanted to merge unfinished work to main and turn features on for one customer at a time. We looked at three flag vendors.",
      "**Decision.** We need on/off per workspace and percentage rollouts, nothing more. A vendor would add a dependency to every request. How we use them: [[deploys/feature-flags]].",
      "A `flags` table holds each flag's default, its percentage and its list of workspaces. Each API pod caches the table for 30 seconds, so a check costs nothing per request and a change is live everywhere within half a minute.",
      "**Consequences.**\n- No per-seat vendor bill, and no outside service on the request path.\n- We built the admin page and the audit log ourselves, about a week of work.\n- We don't get experiments or analytics on flags; product analytics answers those questions ([[product/analytics/funnel]]).\n- If we ever need per-person targeting or experiments, we revisit.",
    ],
    { age: 44, by: GABRIELLA },
  ],
  [
    "decisions/oncall-pay",
    "D",
    "On call pays a flat $500 a week",
    "Plus a day off after any night page that lasts over an hour.",
    [
      "**Context.** On call was unpaid and voluntary in 2024, and the same two people carried it. A rotation everyone joins needs to be fair to the people giving up their evenings and weekends ([[oncall/rotation]]).",
      "**Decision.** Each week on call pays a flat $500, whether or not the pager fires. Any page between 10 p.m. and 7 a.m. that takes over an hour earns a day off, to be taken within two weeks.",
      "Paid with the next payroll. Swapping weeks is fine; tell the rotation channel: [[oncall/rotation]].",
      "**Consequences.**\n- A flat amount keeps the incentive on fewer pages, not more; per-page pay would reward noisy alerts ([[oncall/pager-noise]]).\n- Whoever covers a swapped week is paid for it; PagerDuty's schedule is the record payroll reads.\n- Maya reviews the amount each January.",
    ],
    { age: 19 },
  ],
  [
    "decisions/rfc-process",
    "D",
    "Big changes start as a one-page RFC",
    "Anything that takes over two weeks or changes an API gets an RFC first.",
    [
      "**Context.** Large changes were discussed in Slack threads and meetings, and the reasons were lost by the time someone asked why. Two projects in 2025 were half built before someone raised an objection that a page of writing would have surfaced.",
      "**Decision.** Anything that takes over two weeks of work or changes the public API gets a one-page RFC before work starts.",
      "The RFC says the problem, the options, and the choice. It's open for comments for three days, then the author decides.",
      "- One page means one page: link to details instead of including them.\n- Anyone may comment; the author answers every comment, but nobody holds a veto.\n- The author decides. Disagreement is noted in the RFC rather than blocking it.",
      "Decided RFCs are filed here, in decisions/.",
      "**Consequences.** Every 2027 roadmap theme starts with one ([[product/roadmap-2027]]), and a decision written here is not argued again without new information.",
    ],
    { age: 7 },
  ],
  [
    "decisions/holiday-freeze",
    "D",
    "Freeze deploys over the holidays",
    "From Dec 20 to Jan 3 only incident fixes ship.",
    [
      "**Context.** In December 2025 a release on Dec 23 broke CSV exports, and it took two days to find someone to fix it. Many customers close their books at year end and rely on those exports.",
      "**Decision.** From Dec 20 to Jan 3 only incident fixes ship.",
      "Fewer people are around to notice and fix a bad release, and customers close their year. Incident fixes still ship with the on-call engineer's say-so.",
      "**Consequences.**\n- The Deploy workflow enforces the window; an override needs a link to the incident.\n- Work merged during the freeze ships together on Jan 4, and the person on call that week watches it closely.\n- Planned work is scheduled so that nothing important needs to ship in the last two weeks of December.",
      "The day-to-day rules for the window are in [[deploys/freeze-windows]].",
    ],
    { age: 4, by: PRIYA },
  ],
  [
    "decisions/security/secrets-manager",
    "D",
    "Secrets live in the cloud secrets manager",
    "Never in the repository, never in environment files on laptops.",
    [
      "**Context.** In 2024 a staging database password was found in an old commit, and several engineers kept production values in `.env` files on their laptops. Rotating anything meant asking around who had a copy.",
      "**Decision.** Every secret, from database passwords to Stripe keys, lives in the cloud provider's secrets manager. Never in the repository, never in environment files on laptops.",
      "Pods read secrets at start from the manager. Locally, developers use the CLI to fetch staging values on demand.",
      "- Paths name the purpose and environment: `stripe/live`, `stripe/test`, `postgres/us-east`.\n- Access is by role: production secrets are readable only by production workloads and two admins.\n- A secret scanner runs in CI and blocks a pull request that contains one.\n- Concepts in this library say where a secret lives, never its value.",
      "**Consequences.** Rotation is a workflow, not a scavenger hunt.",
      "Rotation: [[deploys/runbooks/rotate-secrets]].",
    ],
    { age: 36, by: PRIYA },
  ],
  [
    "decisions/security/sso-required",
    "D",
    "Staff sign in to every tool with SSO and a hardware key",
    "No passwords for internal tools; offboarding is one switch.",
    [
      "**Context.** We use about 30 tools, from GitHub to the help desk. With separate passwords, offboarding meant a checklist that was never complete, and phishing one password could open one tool after another.",
      "**Decision.** Staff sign in to every tool through Google Workspace SSO, with a hardware security key as the second factor. No passwords for internal tools.",
      "Every vendor we buy must support SAML or OIDC. Offboarding disables the SSO account, which closes every tool within the day, as our SOC 2 controls require ([[decisions/soc2-controls]]).",
      "**Consequences.**\n- Each person gets two hardware keys on day one, one kept at home as a spare.\n- A vendor without SSO needs Maya's written exception and goes on the quarterly access review list.\n- Production access additionally requires the hardware key at the cloud console, which our vendor questionnaire answers rely on.\n- Customers get the same option for their own workspaces on Enterprise ([[api/auth/sso]]).",
    ],
    { age: 36, sources: [cite("soc2-report-2026")] },
  ],
  [
    "decisions/security/pen-test-yearly",
    "D",
    "An outside firm tests us once a year",
    "Each October, scoped to the API and the web app; findings fixed within 30 days.",
    [
      "**Context.** Enterprise customers' security reviews ask for a recent penetration test, and our own reviews miss what an outside tester with fresh eyes finds.",
      "**Decision.** An outside firm runs an external penetration test every October, scoped to api.acme.test and app.acme.test. Findings are fixed within 30 days; critical and high findings within seven.",
      "The 2026 test found two issues, both fixed: keys in query strings ([[api/auth/keys/scopes]]) and a cookie flag.",
      "| Finding | Severity | Fix |\n| --- | --- | --- |\n| API keys accepted in a query string | Medium | Headers only; query strings refused with `401` |\n| Admin session cookies without SameSite=Strict | Low | Flag set ([[api/auth/sessions]]) |",
      "**Consequences.** We rotate firms every three years so the testers don't get used to us. The report's summary is shared with customers under NDA on request; Priya owns the engagement.",
    ],
    { age: 26, sources: [cite("pen-test-2026")] },
  ],
  // ---- product/ -----------------------------------------------------------------
  [
    "product/roadmap-2027",
    "N",
    "2027 is about teams: roles, audit log, and SSO for Team",
    "The three themes for next year, in order.",
    [
      "Our customers are teams, and the gaps they report are about running a team: who can do what, who did what, and how people sign in. The three themes, in order:",
      "1. Roles beyond admin and member.\n2. An audit log customers can export.\n3. SSO on the Team plan, not only Enterprise ([[api/auth/sso]]).",
      "**Roles.** Admin and member are too coarse: customers ask for a billing-only role and a read-only role for contractors. We start with the four roles customers asked for most and custom roles later, if ever.",
      "**Audit log.** Customers' own SOC 2 audits ask who changed what. We already record most of it internally; the work is a customer-facing view, filters, and CSV and API export.",
      "**SSO for Team.** Enterprise-only SSO is the most common reason Team customers give for talking to sales. It moves to Team at no extra cost, without SCIM.",
      "Pausing a workspace instead of cancelling is a smaller item for the first quarter, from the churn survey ([[product/research/churn-survey]]).",
      "Each theme gets an RFC before work starts: [[decisions/rfc-process]].",
    ],
    { age: 1, by: MAYA },
  ],
  [
    "product/pricing-page",
    "N",
    "The pricing page shows three plans and a yearly toggle",
    "Free, Team and Enterprise; yearly is selected by default.",
    [
      "The page shows Free, Team and Enterprise side by side ([[billing/plans]]), with a monthly and yearly toggle above them. Yearly is selected by default, so Team reads as $12.50 a seat with the monthly $15 shown beside it.",
      "Prices come from one config file shared with billing, so the page can't drift from what we charge: [[billing/team-pricing]].",
      "- **The seat price comes first** on each card, in large type; buyers do the per-seat math before reading anything else ([[product/research/pricing-interviews]]).\n- **Trial**: Team's button says Start a 14-day trial, no card needed ([[billing/trials]]).\n- **Enterprise** shows Contact us, not a price.\n- **The feature grid** sits below the cards, collapsed to the ten rows people ask about.",
      "Changes to the page need Maya's review, and a change to a price needs 30 days' notice to existing customers before it takes effect.",
    ],
    { age: 2 },
  ],
  [
    "product/personas",
    "N",
    "We build for the team lead who sets up the tools",
    "Primary persona: an engineering lead at a 10-50 person company.",
    [
      "They pick the tool, invite the team, and pay with a company card. Secondary: the engineer who uses the API daily.",
      "| | The team lead (primary) | The engineer (secondary) |\n| --- | --- | --- |\n| Who | Engineering lead or manager, 10-50 person company | Developer on that team |\n| Wants | The team set up in an afternoon, a price they can expense | A clear API, good errors, working SDKs |\n| First hour | Signs up, invites the team, picks a plan | Makes a key, reads the docs, makes a first call |\n| Gets stuck on | Finding the invite button ([[product/onboarding/invite-flow]]) | Finding the API docs from the app |",
      "When the two conflict, the lead wins on the dashboard and the engineer wins on the API. Large companies with a procurement process are served by the Enterprise plan, but we don't design for them first.",
      "The personas come from the Q3 interviews ([[product/research/interviews-2026-q3]]) and are reviewed each year.",
    ],
    { age: 54 },
  ],
  [
    "product/release-notes",
    "N",
    "Release notes go out every other Thursday",
    "One email and one changelog page per release train, written for customers.",
    [
      "Every other Thursday, two days after the mobile train leaves, we send one email to subscribers and publish one page on the changelog covering everything released in those two weeks.",
      "Lead with what changed for the reader. Internal refactors don't make the notes. Mobile follows its own train: [[deploys/release-train]].",
      "- Each item is one or two sentences and a link to the docs.\n- Group by what people do (Billing, API, Dashboard), not by team.\n- Features still behind a flag for most customers are left out until they're on for everyone ([[deploys/feature-flags]]).\n- A new dated API version gets its own section with its breaking changes.\n- Major dependency changes customers can feel are mentioned ([[deploys/runbooks/dependency-updates]]).",
      "Gabriella writes the draft on Wednesday from the merged pull requests; Maya reviews it Thursday morning.",
    ],
    { age: 13 },
  ],
  [
    "product/naming",
    "D",
    "Features are named for what they do",
    "'Audit log', not 'Chronicle'; plain names are easier to find in search.",
    [
      '**Context.** In 2025 we shipped imports as "Beam" and saved filters as "Lenses". Support spent months explaining both, and search on the docs site didn\'t find them when people typed what they wanted.',
      "**Decision.** Every feature is named for what it does, in words a customer would type: Audit log, Saved filters, Import.",
      "Brand names for features confuse new customers and our own docs search.",
      "**Consequences.**\n- The name in the dashboard, the docs and the API are the same words.\n- Beam and Lenses were renamed to Import and Saved filters in early 2026, with redirects from the old docs pages.\n- Plain names follow the same rule as titles in this library ([[handbook/writing-style]]).",
    ],
    { age: 48 },
  ],
  [
    "product/accessibility",
    "D",
    "Every screen meets WCAG 2.2 AA",
    "Checked in review with axe and a keyboard pass before release.",
    [
      "**Context.** Two enterprise customers' procurement asked for an accessibility statement, and an audit of our own found the dashboard unusable without a mouse in several places.",
      "**Decision.** Every screen meets WCAG 2.2 at level AA, and no new screen ships without it.",
      "New components need a keyboard path and visible focus. The CI runs axe on the main screens: [[deploys/ci/github-actions]].",
      "- **In review**: the author does a keyboard-only pass of the change and notes it in the pull request.\n- **Contrast**: colors come from the design tokens, which already meet 4.5:1 for text.\n- **Screen readers**: one pass with VoiceOver for every new screen.\n- **Motion**: animations respect reduced-motion settings.",
      "**Consequences.** Some changes take longer to build. In exchange, the statement we give customers is true, and keyboard-heavy users (most engineers) get a faster product.",
    ],
    { age: 37 },
  ],
  [
    "product/support-macros",
    "N",
    "Support macros answer the ten most common questions",
    "Kept in the help desk; each links to the doc it summarizes.",
    [
      "A macro is a saved reply in the help desk. Ours cover the ten questions that make up about half of all tickets, so they can be answered well and quickly within our one business day ([[decisions/support-hours]]).",
      "The top three: resetting two-factor, changing the billing contact ([[billing/invoices/emails]]), and refund requests ([[billing/refunds/policy]]).",
      "- Each macro links to the doc or concept it summarizes, and says nothing the doc doesn't.\n- A macro is a starting point: personalize the first line and remove what doesn't apply.\n- When a policy changes, the concept changes first and the macro the same day; Gabriella reviews all ten each quarter.",
      "The rest of the ten: API rate limits ([[api/rate-limits]]), inviting a teammate, failed payments ([[billing/dunning]]), tax ids on invoices, rotating an API key, webhook retries, and SSO setup.",
    ],
    { age: 9 },
  ],
  [
    "product/onboarding/checklist",
    "N",
    "New workspaces see a five-step checklist",
    "Invite a teammate, connect an integration, make a key, try the API, pick a plan.",
    [
      "A new workspace shows a checklist at the top of the home screen until every step is done or an admin dismisses it.",
      "1. Invite a teammate.\n2. Connect an integration.\n3. Make an API key.\n4. Try the API.\n5. Pick a plan.",
      "Completion of the checklist is the best predictor of a paid conversion we have.",
      "Inviting comes first since the interviews: [[product/research/interviews-2026-q3]].",
      '- Each step links to the screen where it happens and checks itself off when done.\n- "Try the API" offers a copyable request with the key just made.\n- "Pick a plan" appears from day 10 of the trial, with the reminder email ([[billing/trials]]).\n- Workspaces that load the sample project get the integration step done for them ([[product/onboarding/sample-project]]).',
      "Completion rates per step are on the activation dashboard ([[product/analytics/dashboards]]).",
    ],
    { age: 16, sources: [cite("onboarding-research-q3")] },
  ],
  [
    "product/onboarding/invite-flow",
    "N",
    "Invites moved from Settings to the top bar",
    "Six of eight new customers couldn't find the invite button under Settings.",
    [
      "In the Q3 interviews, six of eight new customers got stuck inviting a teammate, because the button sat under Settings › Members ([[product/research/interviews-2026-q3]]).",
      "The top bar now has an Invite button for admins. Invites by link or by email; links expire after seven days.",
      "- **By email**: type one or more addresses and pick a role; each person gets an email with a button.\n- **By link**: copy a link anyone in the company can use; admins can restrict it to the workspace's email domain.\n- A pending invite doesn't take a seat until it's accepted ([[billing/seats]]).\n- Admins can resend or revoke any invite from Settings › Members, which still lists them.",
      "Since the move, the share of new workspaces that invite someone in their first day rose from 31% to 48%. Inviting is now the first step of the checklist ([[product/onboarding/checklist]]).",
    ],
    { age: 16, sources: [cite("onboarding-research-q3")] },
  ],
  [
    "product/onboarding/empty-states",
    "N",
    "Every empty screen says what to do next",
    "An empty list shows one sentence and one button, never a blank page.",
    [
      "A new workspace is mostly empty screens, and an empty screen is where people decide whether the product is for them. Each one says what will appear there, in one sentence, and offers the one action that fills it.",
      "| Screen | Sentence | Button |\n| --- | --- | --- |\n| API keys | Keys let your code call the API. | Make a key |\n| Webhooks | Get told when something changes. | Add an endpoint |\n| Members | Work on this with your team. | Invite |",
      "The sample project fills a new workspace on request, so people can try before importing their own.",
      "- No illustrations that push the button below the fold on a laptop.\n- A filtered list with no results says so and offers to clear the filters; that is not the same as empty.\n- The words follow our naming rule ([[product/naming]]).",
      "How to load and remove the sample: [[product/onboarding/sample-project]].",
    ],
    { age: 16 },
  ],
  [
    "product/analytics/events",
    "N",
    "Product events are named object_verb",
    "`workspace_created`, `invite_sent`: lowercase, past tense, no personal data.",
    [
      "Every event is defined in one file with its properties; CI rejects an event that isn't there.",
      "```ts\nexport const events = {\n  workspace_created: { plan: 'string', region: 'string' },\n  invite_sent: { method: 'email | link' },\n  api_key_created: { scope: 'read | write' },\n} as const;\n```",
      "- **Names** are the object, then the verb in the past tense: `plan_changed`, not `changePlan` or `upgrade_clicked`.\n- **Properties** are kinds and counts, never names, emails, free text or ids of people.\n- **Workspace** is attached to every event automatically, as an opaque id, so funnels can count workspaces rather than clicks.\n- A new event needs a line in the pull request saying which question it answers.",
      "We send them through OpenTelemetry's logs pipeline: [[decisions/opentelemetry]].",
      "The dashboards that read them: [[product/analytics/dashboards]].",
    ],
    { age: 29 },
  ],
  [
    "product/analytics/funnel",
    "N",
    "The sign-up funnel: created, invited, called the API, paid",
    "Weekly cohorts; the biggest drop is between sign-up and the first invite.",
    [
      "The funnel follows each week's new workspaces through four steps, built from product events ([[product/analytics/events]]):",
      "| Step | Event | Share of the cohort (Oct 2026) |\n| --- | --- | --- |\n| Created | `workspace_created` | 100% |\n| Invited a teammate | `invite_sent` | 48% |\n| Called the API | first `api_request` | 39% |\n| Paid | `plan_changed` to Team | 11% |",
      "The biggest drop is between sign-up and the first invite, which is why inviting moved to the top bar and leads the checklist ([[product/onboarding/invite-flow]]). A workspace counts at each step once, within 30 days of creation.",
      "The funnel is reviewed every Monday. Trial length changes are judged on it: [[billing/trials]].",
    ],
    { age: 7 },
  ],
  [
    "product/research/interviews-2026-q3",
    "N",
    "Q3 interviews: inviting a teammate is the hardest step",
    "Eight new customers interviewed; three changes came out of it.",
    [
      "In August and September 2026 Gabriella interviewed eight customers who had signed up in the previous month, for 30 minutes each, watching them share their screen while they did their first tasks again.",
      "**What we heard.**\n- Six of eight got stuck inviting a teammate: the button sat under Settings.\n- Five wanted a sample project to try before importing their own data.\n- Everyone found the API docs from search, not from the app.",
      "**What changed.**",
      "- Move invites to the top bar ([[product/onboarding/invite-flow]])\n- Offer a sample project\n- Link the API docs from the app",
      "The sample project shipped in November ([[product/onboarding/sample-project]]), and the API docs are now linked from the API keys screen and the help menu. The notes and recordings are in the research folder; the summary is the kept file this concept cites.",
    ],
    { age: 33, sources: [cite("onboarding-research-q3")] },
  ],
  [
    "product/research/churn-survey",
    "N",
    "Most churn is a project ending, not a competitor",
    "Of 40 cancellations this year, 24 said their project ended.",
    [
      "Every cancellation shows a one-question survey with a free-text box. Of the 40 cancellations from January to October 2026:",
      "| Reason | Count |\n| --- | --- |\n| The project ended | 24 |\n| Too expensive | 7 |\n| Moved to a competitor | 6 |\n| Missing a feature | 3 |",
      "Only six named a competitor. Pausing a workspace instead of cancelling is on the roadmap: [[product/roadmap-2027]].",
      "Projects that end often come back: nine of the 24 asked within six months whether their old data was still there (it was, on Free). A pause would keep the workspace, stop billing, and make returning one click.",
      "Of the seven who said too expensive, five were on monthly Team; the yearly price would have saved them two months ([[billing/team-pricing]]).",
    ],
    { age: 24 },
  ],
  [
    "product/research/pricing-interviews",
    "N",
    "Buyers compare us on price per seat, not per feature",
    "Ten buyers interviewed in October; all ten did the per-seat math first.",
    [
      "Before the pricing review, Maya and Gabriella interviewed ten people who had bought a tool like ours in the last year, from companies of 10 to 50 people. Each was shown our pricing page and two competitors' and asked to think aloud.",
      "Nobody read the feature grid before the price. Seat price drives the decision: [[billing/team-pricing]].",
      "- All ten multiplied the seat price by their team size within the first minute.\n- Seven expected a yearly discount and looked for it; most assumed two months free.\n- Eight said a card at the start of a trial made them postpone trying it, which fed the trial change ([[billing/trials]]).\n- Usage-based prices confused everyone: they couldn't predict the bill.",
      "The findings shaped the pricing page's layout ([[product/pricing-page]]) and kept Team at a round per-seat price.",
    ],
    { age: 47, sources: [cite("pricing-review-2026")] },
  ],
  [
    "product/analytics/dashboards",
    "N",
    "Three product dashboards, reviewed every Monday",
    "Activation, retention by cohort, and API usage by plan.",
    [
      "Three dashboards answer the questions we ask every week. They are reviewed at the Monday product meeting, after the funnel ([[product/analytics/funnel]]).",
      "- **Activation**: sign-up to first API call\n- **Retention**: weekly cohorts, 12 weeks out\n- **API usage**: calls per workspace by plan",
      "**How to read them.** Activation shows the median hours from sign-up to the first API call and the share that get there in a week, with the checklist's step completion beside it ([[product/onboarding/checklist]]). Retention counts a workspace as active in a week if any member signed in or any key made a call. API usage helps spot workspaces near their plan's limits, which is where overage and upgrades come from ([[billing/usage-metering]]).",
      "Anyone on the team can build more charts, but these three stay as they are so weeks can be compared.",
      "The numbers behind them: [[product/analytics/events]].",
    ],
    { age: 18 },
  ],
  [
    "product/onboarding/sample-project",
    "N",
    "New workspaces can load a sample project",
    "One click fills a workspace with example data; one more removes it.",
    [
      "Five of eight interviewees asked to try before importing their own data ([[product/research/interviews-2026-q3]]).",
      "The home screen of an empty workspace offers Load a sample project. It creates a project with realistic example data, two webhook endpoints pointing at a test receiver, and a read API key, so every screen has something to show.",
      "- Everything the sample creates is tagged, and Remove sample data deletes exactly that and nothing a person added.\n- The sample doesn't count toward usage or limits.\n- Preview environments load it automatically ([[deploys/environments/preview]]).\n- It shipped behind a flag in November 2026 and is now on for everyone.",
      "Since launch, about a third of new workspaces load it, and those workspaces make their first API call sooner. Empty screens point to it ([[product/onboarding/empty-states]]).",
    ],
    { age: 10 },
  ],
  [
    "billing/plans",
    "D",
    "Three plans: Free, Team, and Enterprise",
    "Free for one person, Team per seat, Enterprise by contract with SSO and an SLA.",
    [
      "**Context.** Sales asked for a Starter plan between Free and Team, and an Individual plan existed until 2025. Each plan added rows to the pricing page and questions to support's queue.",
      "**Decision.** Keep three plans. Every added plan doubles the questions support gets. Team's price: [[billing/team-pricing]].",
      "| Plan | For | Price |\n| --- | --- | --- |\n| Free | One person trying things out | $0 |\n| Team | Teams of any size | $15 a seat a month, or $12.50 yearly |\n| Enterprise | Companies that need SSO, an SLA and invoices | By contract |",
      "**Consequences.**\n- Differences between plans are limits and a few features, never separate products.\n- Trials are always of Team ([[billing/trials]]).\n- Enterprise includes SAML SSO ([[api/auth/sso]]), raised API limits and net-30 invoices for large contracts ([[billing/invoices/net-terms]]).\n- SSO comes to Team in 2027, which narrows the gap without adding a plan.",
    ],
    { age: 52 },
  ],
  [
    "billing/stripe/tax",
    "N",
    "Stripe Tax computes sales tax and VAT",
    "We collect where we're registered; Stripe files nothing, our accountant does.",
    [
      "Stripe Tax works out the tax on every invoice from the customer's address and tax id: US sales tax in the states where we're registered, and VAT or GST abroad ([[billing/invoices/tax-ids]]). We set `automatic_tax` on every subscription.",
      "Registrations are listed in the finance drive. A new country needs a registration first.",
      "- Stripe monitors thresholds and warns when we approach the point where a new state or country requires registration; the warnings go to Maya.\n- Stripe collects and reports, but doesn't file: our accountant files returns monthly or quarterly from Stripe's tax reports.\n- Prices are shown before tax; tax is added at checkout and on invoices, all in USD ([[billing/currency]]).",
      "If a customer disputes the tax on an invoice, check their address and tax id in the customer portal first; most disputes are a missing or invalid VAT id.",
    ],
    { age: 27 },
  ],
  [
    "api/auth/keys/leaked",
    "N",
    "A leaked API key is revoked first, asked about later",
    "Revoke at once, tell the workspace's admins, then look at what the key did.",
    [
      "When to use: a key shows up somewhere public (a repository, a paste site, a screenshot), GitHub's secret scanning notifies us, or a customer tells us they exposed one.",
      "1. Revoke the key in the admin panel.\n2. Email the workspace's admins with the key's prefix.\n3. Export the key's calls for the last 30 days.",
      "Don't wait to confirm the leak or to reach the customer before revoking: a revoked key breaks an integration for an hour, a leaked one can do damage for weeks. The customer makes a new key in the dashboard ([[api/auth/keys/rotation]]).",
      "**Looking at what the key did.** Compare the exported calls with the workspace's normal pattern: new IP addresses, unusual hours, endpoints the integration never used. A read key that only read is usually the end of it ([[api/auth/keys/scopes]]).",
      "Treat it as an incident if it wrote anything: [[oncall/incident-checklist]].",
      "**Check afterwards.** The key list shows it revoked, its last-used time stops, and the admins' email names the prefix and what we found.",
    ],
    { age: 9 },
  ],
  [
    "api/webhooks/testing",
    "N",
    "Test webhooks locally with the CLI's forwarder",
    "`acme-cli listen` forwards events from your workspace to localhost.",
    [
      "When to use: you're writing or debugging a webhook handler and want real events without deploying it somewhere public.",
      "```sh\nacme-cli listen --forward-to localhost:3000/webhooks\n```",
      "1. Sign in with `acme-cli login`; it opens the browser and stores a token for your user.\n2. Run `acme-cli listen` with the address of your local handler. It prints a temporary signing secret; put it in your local configuration.\n3. Trigger events by using the dashboard or the API in the same workspace, or send a sample with `acme-cli trigger invoice.paid`.\n4. Each event and your handler's response code print in the terminal.",
      "Signatures are real, so your check runs as in production: [[api/webhooks/signing]].",
      "- Use a staging or test workspace, not a customer's.\n- `--events invoice.paid,member.added` limits what is forwarded.\n- Payloads carry ids, not whole objects, so your handler will call the API too ([[api/webhooks/events]]).",
    ],
    { age: 6 },
  ],
  [
    "oncall/runbooks/region-failover",
    "N",
    "Failing a region over is a manual, 30-minute runbook",
    "Promote the replica, switch DNS, and scale the other region's pods.",
    [
      "When to use: a whole region is down or unusable (the cloud provider's region outage, a lost database primary that won't recover) and is expected to stay down for more than an hour. For anything smaller, fix the region in place.",
      "1. Promote the standby database in the healthy region.\n2. Point the region's DNS at the healthy cluster.\n3. Scale its API pods to double: [[deploys/kubernetes/autoscaling]].",
      "Only the incident lead with an admin decides to fail over.",
      "**Details.**\n- Promotion takes about five minutes; writes in the last seconds before the outage may be lost, which is why this is a decision and not automatic ([[deploys/environments/production]]).\n- DNS records for the region have a 60-second TTL; most clients follow within five minutes.\n- Workers in the healthy region pick up the failed region's queues once their configuration points there.\n- Post on the status page before you start and when you're done ([[oncall/status-page]]).",
      "**Check afterwards.** The failed region's workspaces can sign in and call the API, and the error rate is back under the SLO. Failing back is a planned maintenance window, not an incident step.",
      "The last game day found a missing DNS step, now step 2 ([[oncall/game-days]]).",
    ],
    { age: 23, by: PRIYA },
  ],
  [
    "oncall/game-days",
    "D",
    "A game day every quarter, on staging",
    "We break something on purpose and run the runbook as written.",
    [
      "**Context.** Runbooks rot. The region failover runbook had never been run end to end, and the first real use of a runbook during an outage is the worst time to find a missing step.",
      "**Decision.** Once a quarter, for an afternoon, we break something on staging on purpose ([[deploys/environments/staging]]) and whoever is next on call fixes it by following the runbook exactly as written, while someone else takes notes.",
      "Last quarter we failed a region on staging; the runbook was missing the DNS step. Next: [[oncall/runbooks/queue-backlog]].",
      "- The person running the drill picks the failure; the responder doesn't know it in advance.\n- Every gap found becomes an edit to the runbook the same week ([[oncall/runbooks/region-failover]]).\n- Production is never touched, and the drill is announced in #eng-help so nobody mistakes it for a real incident.",
      "**Consequences.** About half a day of the team's time each quarter, and runbooks that have been used at least once by someone who didn't write them.",
    ],
    { age: 15, by: PRIYA },
  ],
  [
    "deploys/runbooks/dependency-updates",
    "N",
    "Dependency updates merge weekly, grouped by Renovate",
    "Renovate opens one grouped pull request on Mondays; CI decides.",
    [
      "When to use: it's Monday and Renovate's grouped pull request is open, or a security advisory needs a dependency updated today.",
      "1. Open Renovate's pull request for the week; it groups every minor and patch update.\n2. Read the list of packages and skim the changelogs of anything that touches the API, auth or billing.\n3. Let CI run in full; dependency changes miss the cache and take about 20 minutes ([[deploys/ci/build-cache]]).\n4. If CI passes, approve and merge. If one package breaks it, remove that package from the group and file an issue.",
      "Security updates open at once and merge the same day. Major versions get their own pull request and a note in [[product/release-notes]].",
      "- Whoever is on call owns the Monday pull request ([[oncall/rotation]]).\n- Lockfile-only changes need no review beyond CI.\n- Renovate pauses during the holiday freeze ([[deploys/freeze-windows]]).",
      "**Check afterwards.** Watch the deploy as usual ([[deploys/release-process]]); a dependency update can change behavior without changing our code.",
    ],
    { age: 4 },
  ],
  // ---- handbook: the start page and the pages about the team and this library. Nothing is
  // left at the root: every concept sits in a folder.
  [
    "handbook/welcome",
    "N",
    "Start here: how this library is organized",
    "Seven folders by area of work; decisions in decisions/, runbooks next to what they run.",
    [
      "This is what Acme's engineering team knows, written down once so that people and their agents don't have to ask twice.",
      "Each folder is an area: api, billing, deploys, oncall, decisions, product, and handbook for how the team and this library work. Every page lives in a folder. Runbooks live beside what they run ([[deploys/runbooks/rollback]], [[oncall/runbooks/api-latency]]).",
      "| Folder | What's in it |\n| --- | --- |\n| api | How the public API behaves: limits, errors, auth, webhooks, SDKs |\n| billing | Plans, Stripe, invoices and refunds |\n| deploys | Releasing, environments, CI and the cluster |\n| oncall | The rotation, incidents, alerts, runbooks and postmortems |\n| decisions | Choices we made and why |\n| product | What we build, for whom, and what we learned |\n| handbook | Who owns what, the words we use, and how to write here |",
      "Good places to begin: the incident checklist ([[oncall/incident-checklist]]), how a change reaches production ([[deploys/release-process]]), and the words we use ([[handbook/glossary]]). Who owns each area is in [[handbook/team-directory]].",
      "Ask your agent before you write: it searches here first.",
      "When you add something, follow [[handbook/writing-style]]: the title is the claim, one idea a page, and links instead of repeats.",
    ],
    { age: 60 },
  ],
  [
    "handbook/glossary",
    "N",
    "Acme terms in one place",
    "Workspace, seat, key, region: what each word means here.",
    [
      "The words below mean one thing each, in the product, the docs and this library. Use them that way.",
      "- **Workspace**: a customer account; it belongs to one region.\n- **Seat**: a paid member of a workspace.\n- **Key**: an API key, read or write.",
      "- **Region**: where a workspace's data lives, us-east or eu-west ([[deploys/environments/production]]).\n- **Plan**: Free, Team or Enterprise ([[billing/plans]]).\n- **Event**: something that changed in a workspace, sent to webhook endpoints ([[api/webhooks/events]]).\n- **Flag**: a switch that turns a feature on per workspace ([[deploys/feature-flags]]).\n- **SEV1, SEV2, SEV3**: how badly an incident hurts customers ([[oncall/severity-levels]]).\n- **Version**: a dated API version, such as `2026-06-01` ([[api/versioning]]).",
      '"Account" is ambiguous, so we avoid it: say workspace for the customer and user for the person. "Tenant" appears in some old code and means workspace.',
    ],
    { age: 46 },
  ],
  [
    "handbook/team-directory",
    "N",
    "Who owns what on the engineering team",
    "Maya runs the team; Priya owns infrastructure; Gabriella owns the API; Omar owns operations.",
    [
      "| Person | Role | Owns |\n| --- | --- | --- |\n| Maya | Engineering manager | The team, billing and Stripe, hiring, SOC 2 |\n| Priya | Infrastructure | The cluster, the database, CI, secrets, the job queue |\n| Gabriella | API | The public API, webhooks, the SDKs, product research |\n| Omar | Operations | The status page, incident handling, escalation |",
      "Owning an area means reviewing changes to it, keeping its concepts here current, and being the first person to ask. It doesn't mean doing all the work in it.",
      "Ask the owner first, then the channel: #eng-help.",
      "Who to page in an incident, and when, is in [[oncall/escalation-contacts]]; who is on call this week is in PagerDuty ([[oncall/rotation]]).",
    ],
    { age: 34 },
  ],
  [
    "handbook/writing-style",
    "N",
    "Write titles as claims and keep one idea a page",
    "'Sessions last 30 days', not 'Sessions'; split a page that says two things.",
    [
      "A reader should learn the answer from the title alone. Link to the details instead of repeating them.",
      "- **Titles are claims**: 'Dashboard sessions last 30 days and roll on use', not 'Sessions'. A title that could head a whole chapter is too broad.\n- **One idea a page**: if a page needs two titles, it is two pages. Split it and link them.\n- **Say what, why and how**, in that order; a runbook starts with when to use it.\n- **Link, don't repeat**: when a fact lives elsewhere, link to it. Two copies of a fact drift apart.\n- **Plain words**: features are named for what they do ([[product/naming]]).",
      "Decisions follow a short shape: context, the decision, and its consequences, so the next person can tell whether it still applies.",
      "When a page is wrong, fix it then, or tell its owner ([[handbook/team-directory]]). An out-of-date page is worse than none.",
    ],
    { age: 21 },
  ],
];

/**
 * Each demo folder's scope note: one sentence on what belongs on that shelf,
 * the gray line under its name in the explorer (folders.ts ABOUT_MAX).
 */
export const DEMO_FOLDERS: Record<string, string> = {
  api: "How the public API behaves, and how clients sign in, call it, and hear back.",
  "api/auth": "Who a request is from: tokens, sessions, and the checks before any handler runs.",
  "api/auth/keys": "API keys: how they are issued, scoped, rotated, and revoked.",
  "api/sdk": "The client libraries: what each supports and how they are released.",
  "api/webhooks": "Events sent to customers: signing, retries, and what each event carries.",
  billing: "How customers are charged, and how money is corrected when a charge is wrong.",
  "billing/invoices": "What an invoice shows, when it is issued, and how it is fixed.",
  "billing/refunds": "When a refund is given, who approves it, and how it is made.",
  "billing/stripe": "The Stripe integration: its webhooks, its ids, and where they are reconciled.",
  decisions: "Choices the team made and why, kept so nobody has to argue them again.",
  "decisions/security":
    "Security choices: what was weighed, what was accepted, and when to revisit.",
  deploys: "How releases reach production, and how to undo one.",
  "deploys/ci": "What runs on every pull request, and what must pass before a merge.",
  "deploys/environments":
    "Each environment: what runs there, who can reach it, and how it differs.",
  "deploys/kubernetes": "The cluster: how services are laid out, scaled, and given their secrets.",
  "deploys/runbooks": "Step-by-step procedures for releasing, rolling back, and migrating.",
  handbook: "How the team and this library work: who owns what, and the words we use.",
  oncall: "Who answers when something breaks, and what they do first.",
  "oncall/alerts": "What each alert means, how urgent it is, and when it pages someone.",
  "oncall/postmortems": "What went wrong in past incidents, and what changed afterwards.",
  "oncall/runbooks": "What to do, step by step, for the failures seen before.",
  product: "What is being built and for whom, and what was learned from the people using it.",
  "product/analytics": "What is measured, how each number is defined, and where to read it.",
  "product/onboarding": "A new customer's first hour: the steps, and where people get stuck.",
  "product/research": "Interviews and studies: who was asked, and what they said.",
};

const AGENT_OF = (i: number): DemoAgent => DEMO_AGENTS[i % DEMO_AGENTS.length] as DemoAgent;
const titleOf = new Map(ROWS.map((r) => [r[0], r[2]]));

/** A body's `[[id]]` written out as a Markdown link to that concept, with its title. Pure. */
export function linked(body: string): string {
  return body.replace(
    /\[\[([^\]]+)\]\]/g,
    (_, id: string) => `[${titleOf.get(id) ?? id}](/${id}.md)`,
  );
}

/** The concepts `[[id]]` in a body names. Pure. */
export const linksIn = (body: string) =>
  [...body.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1] as string);

export const DEMO_CONCEPTS: DemoConcept[] = ROWS.map(
  ([id, t, title, description, blocks, o], i) => {
    const folder = id.includes("/") ? (id.split("/")[0] as string) : "";
    return {
      id,
      type: t === "D" ? "Decision" : "Note",
      title,
      description,
      tags: o?.tags ?? [folder || "handbook", ...(t === "D" ? ["decision"] : [])],
      body: blocks.join("\n\n"),
      by: o?.by ?? FOLDER_BY[folder] ?? MAYA,
      agent: AGENT_OF(i),
      age: o?.age ?? 30,
      ...(o?.sources ? { sources: o.sources } : {}),
      ...(o?.related ? { related: o.related } : {}),
    };
  },
);

/** A demo concept's body as written, with its `[[id]]` links. */
const bodyOf = (id: string) => DEMO_CONCEPTS.find((c) => c.id === id)?.body ?? "";

/**
 * `text` with each `[old, new]` replaced once: how the later edits below
 * change a few lines of a body. Throws when an old text isn't there, so an
 * edit can't silently stop applying when a body is rewritten. Pure.
 */
function swap(text: string, ...pairs: [string, string][]): string {
  let out = text;
  for (const [from, to] of pairs) {
    if (!out.includes(from)) throw new Error(`demo edit: "${from}" is not in the text`);
    out = out.replace(from, to);
  }
  return out;
}

/**
 * What the team's agents searched the library for this week
 * (convex/reference.ts): `found` is the concepts each search found (none:
 * a question no concept answers, waiting for an agent), `opened` the one
 * the agent read next.
 */
export const DEMO_QUESTIONS: { text: string; found: string[]; opened?: string }[] = [
  {
    text: "How do we deploy to production?",
    found: ["deploys/release-process"],
    opened: "deploys/release-process",
  },
  {
    text: "roll back a bad deploy",
    found: ["deploys/runbooks/rollback"],
    opened: "deploys/runbooks/rollback",
  },
  {
    text: "Stripe webhook failed, how to replay",
    found: ["billing/stripe/replaying-events", "billing/stripe/webhooks"],
    opened: "billing/stripe/replaying-events",
  },
  { text: "refund policy", found: ["billing/refunds/policy"], opened: "billing/refunds/policy" },
  { text: "Team plan price per seat", found: ["billing/team-pricing"] },
  { text: "who is on call this week", found: ["oncall/rotation"], opened: "oncall/rotation" },
  {
    text: "API rate limit",
    found: ["api/rate-limits", "api/rate-limiting"],
    opened: "api/rate-limits",
  },
  { text: "why did we pick Postgres", found: ["decisions/postgres"], opened: "decisions/postgres" },
  {
    text: "database CPU high",
    found: ["oncall/runbooks/database-cpu"],
    opened: "oncall/runbooks/database-cpu",
  },
  { text: "VPN setup", found: [] },
  { text: "SSO for staging", found: [] },
  { text: "laptop setup", found: [] },
  { text: "VPN setup", found: [] },
];

export type DemoProposal = {
  kind: "supersede" | "merge" | "deprecate" | "synonym" | "stale" | "date" | "related" | "shelve";
  subject: string;
  target?: string;
  reason: string;
  by: "libro" | "agent";
  agent?: DemoAgent;
  person?: DemoPerson;
  draft?: { title: string; description: string; tags: string[]; body: string };
  support?: number;
  sure?: boolean;
  /** An agent took it (review_shelf `take`), this many minutes ago. */
  taken?: { person: DemoPerson; agent: DemoAgent; minutes: number };
  /** An agent did its part, this many hours ago. */
  done?: { agent: DemoAgent; hours: number };
};

/**
 * Libro's and agents' proposals: every group of Needs you (check a merge,
 * confirm, retire), two that Libro is sure of (see-alsos), and some an
 * agent works first (a pair that may need a merge, a review date passed,
 * taken by an agent). The date proposal is on a concept no other proposal
 * would replace or retire (libro.ts aboutToGo).
 */
export const DEMO_PROPOSALS: DemoProposal[] = [
  {
    kind: "merge",
    subject: "api/rate-limits",
    target: "api/rate-limiting",
    reason: "Both say how the API limits requests per key. One concept is easier to keep right.",
    by: "agent",
    agent: "Codex",
    person: GABRIELLA,
    support: 0.93,
    done: { agent: "Codex", hours: 2 },
    draft: {
      title: "API keys get 100 requests a minute, as a token bucket",
      description:
        "100 requests a minute per API key, as a token bucket; 429 with Retry-After past it.",
      tags: ["api", "limits"],
      body: linked(
        [
          "Each API key has a token bucket that holds 100 requests and refills over one minute, so a client can burst and then settle at the rate. Past it, the API answers `429 Too Many Requests` with a `Retry-After` header in seconds.",
          "The limit is per key, not per workspace: a workspace with three keys can make 300 requests a minute in total. Every response carries `X-RateLimit-Limit` and `X-RateLimit-Remaining`, so a client can slow down before it hits the wall. Clients should back off for the seconds `Retry-After` gives; our SDKs do this for you ([[api/sdk/typescript]]).",
          "Tokens come back continuously, about one every 0.6 seconds, so there is no rush of retries at the top of the minute. The buckets live in Redis ([[decisions/redis-cache]]); a Redis outage fails open, so customers are never locked out by our cache.",
          "Enterprise contracts can raise the limit per key; support sets it in the admin panel. The error body is described in [[api/errors]].",
        ].join("\n\n"),
      ),
    },
  },
  {
    kind: "supersede",
    subject: "deploys/manual-deploy",
    target: "deploys/release-process",
    reason:
      "The release process now deploys through GitHub Actions; these SSH steps are from before Kubernetes.",
    by: "libro",
    sure: true,
  },
  {
    kind: "deprecate",
    subject: "billing/coupon-codes-2025",
    reason: "The codes expired on Dec 1, 2025, and no agent has read this since.",
    by: "libro",
  },
  {
    kind: "synonym",
    subject: "k8s",
    target: "kubernetes",
    reason: '"k8s" reads as "kubernetes": 2 concepts use one, 3 the other.',
    by: "libro",
  },
  {
    kind: "related",
    subject: "oncall/runbooks/stripe-outage",
    target: "billing/dunning",
    reason: "During a Stripe outage, readers also need what happens to failed payments.",
    by: "libro",
    sure: true,
  },
  {
    kind: "related",
    subject: "api/webhooks/signing",
    target: "decisions/security/secrets-manager",
    reason: "The signing secret is stored as every other secret is.",
    by: "libro",
    sure: true,
  },
  {
    kind: "related",
    subject: "api/webhooks/events",
    target: "handbook/glossary",
    reason: "The event's words (workspace, seat, key) are defined once, in the glossary.",
    by: "libro",
  },
  // An agent's first: the pair may say the same thing, and Libro isn't sure the newer says it all.
  {
    kind: "supersede",
    subject: "deploys/freeze-windows",
    target: "decisions/holiday-freeze",
    reason: "Both set the holiday deploy freeze; the decision may say everything the note does.",
    by: "libro",
  },
  // The stale and date proposals' dates, and so their reasons, are set when
  // seeding (dev.ts seedDemo): three weeks ago, and 90 days out.
  {
    kind: "stale",
    subject: "oncall/escalation-contacts",
    reason: "",
    by: "libro",
    taken: { person: PRIYA, agent: "Claude Code", minutes: 12 },
  },
  { kind: "date", subject: "billing/team-pricing", reason: "", by: "libro" },
];

/**
 * A teammate's agent's edit, held while the library approves changes
 * (convex/changes.ts): it waits in Needs you for an Admin.
 */
export const DEMO_CHANGE = {
  id: "deploys/runbooks/rollback",
  by: GABRIELLA,
  agent: "Codex",
  body: linked(
    swap(
      bodyOf("deploys/runbooks/rollback"),
      [
        "The cluster rolls back to that image.",
        "The cluster rolls back to that image in about three minutes.",
      ],
      [
        "4. Then tell #incidents what happened.",
        "4. Then post in #incidents what happened and which run you re-ran.",
      ],
    ),
  ),
} as const satisfies { id: string; by: DemoPerson; agent: DemoAgent; body: string };

/** A request of three changes, with the agent's own title and message. */
export const DEMO_REQUEST = {
  by: PRIYA,
  agent: "Claude Code",
  title: "Move webhook retries onto the job queue",
  message:
    "Webhook delivery now runs on SQS with a dead-letter queue (after the Oct 14 delay). This updates the retry note and the Stripe note, and records the decision.",
  changes: [
    {
      kind: "edit",
      id: "api/webhooks/retries",
      change: {
        body: linked(
          swap(bodyOf("api/webhooks/retries"), [
            "Delivery runs on the job queue: [[decisions/queue-sqs]].",
            "Delivery runs on the job queue, with a dead-letter queue after five failures: [[decisions/queue-sqs]].",
          ]),
        ),
      },
    },
    {
      kind: "edit",
      id: "billing/stripe/webhooks",
      change: {
        description:
          "Checkout only starts a subscription; the webhook, processed from the job queue, sets the plan.",
      },
    },
    {
      kind: "add",
      change: {
        id: "decisions/webhook-queue",
        type: "Decision",
        title: "Webhooks are delivered from the job queue",
        description: "Outgoing webhooks go through SQS so one bad endpoint never blocks the rest.",
        tags: ["decisions", "decision"],
        body: linked(
          [
            "**Context.** On Oct 14 one malformed event failed every retry and blocked its queue partition, and webhooks to 12% of endpoints arrived up to two hours late ([[oncall/postmortems/2026-10-webhook-delay]]). Delivery ran partly in the API process, so a slow customer endpoint could also hold up others.",
            "**Decision.** After the Oct 14 delay, delivery moved onto SQS with a dead-letter queue after five failures. Each attempt is one message; a failure schedules the next attempt with the backoff in [[api/webhooks/retries]].",
            "**Consequences.**\n- One bad endpoint or one bad event never blocks the rest.\n- The queue's oldest-message age is the delivery delay, and it pages ([[oncall/runbooks/queue-backlog]]).\n- Receivers may get an event twice, as before, and deduplicate on its id.",
            "See [[api/webhooks/retries]].",
          ].join("\n\n"),
        ),
      },
    },
  ],
} as const;

/** A request sent back with a reviewer's note, for its agent to fix. */
export const DEMO_SENT_BACK = {
  id: "billing/refunds/policy",
  by: GABRIELLA,
  agent: "Grok Build",
  change: {
    description: "A new subscription is refunded in full within 30 days, no questions asked.",
  },
  note: "Keep the 14 days: legal signed off on it. Only the wording of the second paragraph needed fixing.",
  reviewer: MAYA,
} as const;

/** A request out of date: the concept changed after it was filed. */
export const DEMO_OUT_OF_DATE = {
  id: "api/versioning",
  by: GABRIELLA,
  agent: "Claude Code",
  change: { tags: ["api", "versioning", "decision"] },
  // What changed the concept after: someone else's agent.
  after: {
    by: MAYA,
    agent: "Grok Build",
    change: {
      description:
        "Each breaking change gets a dated version; old versions keep working for 12 months after the next.",
    },
  },
} as const;

/** The release process after its first later edit (DEMO_HISTORY): the smoke tests must all pass. */
const RELEASE_40 = swap(bodyOf("deploys/release-process"), [
  "3. Watch the smoke tests in the Actions run, then check /health.",
  "3. Watch the smoke tests in the Actions run; they must all pass.\n4. Check /health on production.",
]);

/**
 * Later edits, oldest first, `days` ago, so concepts have two to four
 * revisions and History spreads over two months. Each is a revision by a
 * teammate's agent; one went through Approve changes (approved by
 * `approvedBy`).
 */
export const DEMO_HISTORY: {
  id: string;
  by: DemoPerson;
  agent: DemoAgent;
  days: number;
  approvedBy?: DemoPerson;
  change: { body?: string; description?: string; tags?: string[]; title?: string };
}[] = [
  {
    id: "deploys/release-process",
    by: PRIYA,
    agent: "Codex",
    days: 40,
    change: {
      tags: ["deploys", "ci", "kubernetes", "smoke-tests"],
      body: linked(RELEASE_40),
    },
  },
  {
    id: "deploys/release-process",
    by: MAYA,
    agent: "Claude Code",
    days: 22,
    change: {
      description:
        "Merge to main; GitHub Actions builds, deploys, and runs the smoke tests before /health is checked.",
    },
  },
  {
    id: "deploys/release-process",
    by: GABRIELLA,
    agent: "Codex",
    days: 1,
    approvedBy: MAYA,
    change: {
      body: linked(
        swap(RELEASE_40, [
          "4. Check /health on production.",
          "4. Check /health on production, then post the release in #deploys.",
        ]),
      ),
    },
  },
  {
    id: "oncall/incident-checklist",
    by: PRIYA,
    agent: "Claude Code",
    days: 2,
    change: { tags: ["oncall", "incident", "checklist"] },
  },
  {
    id: "api/auth/keys/rotation",
    by: GABRIELLA,
    agent: "Grok Build",
    days: 6,
    change: {
      description: "Make the new key, deploy it, then revoke the old one; both work for 24 hours.",
    },
  },
  {
    id: "api/auth/keys/rotation",
    by: PRIYA,
    agent: "Codex",
    days: 3,
    approvedBy: MAYA,
    change: { tags: ["api", "security", "keys"] },
  },
  {
    id: "billing/dunning",
    by: MAYA,
    agent: "Claude Code",
    days: 11,
    change: { title: "Failed payments retry for 21 days, then drop to Free" },
  },
  {
    id: "oncall/runbooks/api-latency",
    by: PRIYA,
    agent: "Grok Build",
    days: 5,
    change: {
      description:
        "Nine times in ten, slow API means a slow query or an exhausted connection pool.",
    },
  },
  {
    id: "product/roadmap-2027",
    by: GABRIELLA,
    agent: "Codex",
    days: 0,
    approvedBy: PRIYA,
    change: { tags: ["product", "roadmap"] },
  },
];

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** Some hour of a day `days` ago, the same each run; never later than a minute before `now`. Pure. */
export const demoWhen = (now: number, days: number, n: number) =>
  Math.min(now - 60_000, now - days * DAY - (((n * 37) % 9) + 1) * HOUR);

/**
 * One write of the seed's two months, in time order (dev.ts seedDemoSteps):
 * a concept written (`create`, DEMO_CONCEPTS[n]), its see-also set
 * (`related`), or a later edit (`edit`, DEMO_HISTORY[n]).
 */
export type DemoStep = { at: number; kind: "create" | "related" | "edit"; id: string; n: number };

/**
 * The seed's writes in the order they're made, each at its time. A see-also
 * comes after its concept and every concept it names (an update refuses a
 * missing one); an edit after its concept. Pure; tests/demo.test.ts checks
 * no step names a concept an earlier one didn't write.
 */
export function demoSteps(now: number): DemoStep[] {
  const written = new Map(DEMO_CONCEPTS.map((c, n) => [c.id, demoWhen(now, c.age, n)]));
  const steps: DemoStep[] = DEMO_CONCEPTS.map((c, n) => ({
    at: written.get(c.id) as number,
    kind: "create",
    id: c.id,
    n,
  }));
  for (const [n, c] of DEMO_CONCEPTS.entries()) {
    if (!c.related) continue;
    const last = Math.max(...[c.id, ...c.related].map((r) => written.get(r) ?? now));
    steps.push({ at: Math.min(now - 30_000, last + 2 * HOUR), kind: "related", id: c.id, n });
  }
  for (const [n, h] of DEMO_HISTORY.entries()) {
    const at = Math.max(demoWhen(now, h.days, n + 7), (written.get(h.id) ?? now) + HOUR);
    steps.push({ at: Math.min(now - 20_000, at), kind: "edit", id: h.id, n });
  }
  // Ties keep the order above: a concept before its see-also before its edits.
  return steps
    .map((s, i) => ({ s, i }))
    .sort((a, b) => a.s.at - b.s.at || a.i - b.i)
    .map(({ s }) => s);
}
