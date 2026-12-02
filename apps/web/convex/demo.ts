/**
 * The demo library `dev:seedDemo` builds: one believable team's knowledge at
 * a realistic size, so the explorer reads like a real one. Acme's
 * engineering team, four people (fictional, at example.com; one per role:
 * the owner, an Admin, an Editor, a Reader), their agents, about 120
 * concepts in six folders (three of them two or three deep) and a few at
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
      "Declare it in #incidents with /incident. The first responder is the lead until they hand off.",
      "The lead opens the status page within 15 minutes and updates it every 30 minutes.",
      "Within five business days, write a blameless postmortem with follow-ups and owners.",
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
    text: para(
      "SOC 2 Type II report for Acme, Inc. Period: January 1 to June 30, 2026.",
      "CC6.1 Access to production is reviewed every quarter by the engineering manager.",
      "CC6.2 Departing employees lose access within one business day.",
      "CC7.2 Backups are encrypted at rest and restored in a test once a quarter.",
      "CC8.1 Every change to production goes through a reviewed pull request.",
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
      "Maya: Customers keep asking when we answer. Let's write it down.",
      "Gabriella: We answer within one business day now, nine to five Eastern.",
      "Omar: Weekends are pager only, and only for outages.",
      "Maya: Agreed. One business day, nine to five Eastern, and the pager for outages.",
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
      "Subscriptions are created by checkout; the webhook is the source of truth for the plan.",
      "Every webhook handler is idempotent: Stripe may deliver an event more than once.",
      "Failed payments retry on Stripe's smart schedule for up to three weeks.",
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
    text: para(
      "External penetration test of api.acme.test and app.acme.test, October 2026.",
      "Finding 1 (medium): API keys were accepted in a query string. Fixed: headers only.",
      "Finding 2 (low): session cookies lacked SameSite=strict on the admin app. Fixed.",
      "No critical or high findings.",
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
      "Priya: The connection pool ran dry at 14:02 after the deploy.",
      "Omar: Rolling back took eleven minutes because the old image had been pruned.",
      "Maya: Keep the last ten images, and alert when the pool is above 80 percent.",
      "Priya: I'll own both follow-ups.",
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
      "Upgrade staging first and let it soak for two days.",
      "Drain one node pool at a time; the API pool last.",
      "Check the ingress controller's release notes for removed annotations.",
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
      "Six of eight got stuck inviting a teammate: the button sits under Settings.",
      "Five wanted a sample project to try before importing their own.",
      "Everyone found the API docs from search, not from the app.",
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
      "Maya: Team stays at fifteen a seat. Yearly gets two months free.",
      "Gabriella: Trials go from 30 days to 14; most people decide in the first week.",
      "Priya: And no card needed for the trial.",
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
      "Day one: IT ships the laptop. Sign in with your Acme Google account, then install the VPN client.",
      "Week one: shadow the on-call engineer for a day, and ship one small change to production.",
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
    text: para(
      "Acme's answers to the standard vendor security questionnaire, 2026 edition.",
      "Data is encrypted in transit with TLS 1.2 or later and at rest with AES-256.",
      "Production access requires SSO with a hardware key.",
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
      "We post an incident within 15 minutes of knowing about it.",
      "Subscribe by email or RSS from the top of the page.",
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
      "Clients should back off for the number of seconds the header gives, not retry at once. Our SDKs do this for you: see [[api/sdk/typescript]].",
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
      "The buckets live in Redis ([[decisions/redis-cache]]); a Redis outage fails open, so customers are never locked out by our cache.",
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
      "## Decision",
      "A client pins a version with the `Acme-Version` header, such as `2026-06-01`. A breaking change ships as a new dated version, and each old one keeps working for 12 months.",
      "## Consequences",
      "Every handler checks the version once, at the edge. Retiring a version follows [[api/deprecation-policy]].",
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
      "We email every workspace that called the version in the last 90 days, twice: at the announcement and a month before removal.",
      "Responses from a deprecated version carry a `Sunset` header with the date.",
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
    ],
    { age: 44, sources: [cite("pen-test-2026")] },
  ],
  [
    "api/auth/oauth-clients",
    "N",
    "Third-party apps use OAuth with PKCE",
    "Apps register a client and use the authorization code flow with PKCE; no client secrets in browsers.",
    [
      "1. Register the app in Settings › Developer.\n2. Send the user to /oauth/authorize with a PKCE challenge.\n3. Exchange the code at /oauth/token.",
      "Access tokens last an hour; refresh tokens 30 days. Scopes match API key scopes: [[api/auth/keys/scopes]].",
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
    ],
    { age: 47, sources: [cite("pen-test-2026")] },
  ],
  [
    "api/auth/keys/rotation",
    "N",
    "Rotate an API key with a 24-hour overlap",
    "Make the new key, deploy it, then revoke the old one; both work for a day.",
    [
      "1. Create a new key with the same scope.\n2. Deploy it to every client.\n3. Watch the old key's last-used time; revoke it once it stops.",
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
      "A leaked database must not leak working keys, so the key is hashed on creation and compared by hash.",
      "The first eight characters are kept in clear as a prefix, so a person can tell keys apart.",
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
      "Adding or removing a seat is prorated and billed at once: [[billing/seats]].",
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
    ],
    { age: 31 },
  ],
  [
    "billing/trials",
    "D",
    "Trials last 14 days and need no card",
    "We moved from 30 to 14 days in October 2026; no card is asked until the trial ends.",
    [
      "## Why",
      "Most trials decided in the first week, and a card at sign-up halved trial starts.",
      "## What changes",
      "Day 10 sends a reminder; day 14 drops to Free unless a card is added. See [[product/onboarding/checklist]].",
    ],
    { age: 58, sources: [cite("pricing-review-2026")] },
  ],
  [
    "billing/dunning",
    "N",
    "Failed payments retry for three weeks before downgrade",
    "Stripe retries on its smart schedule; we email on the first failure and on the last try.",
    [
      "1. First failure: email the billing contact.\n2. Stripe retries for up to 21 days.\n3. Last failure: the workspace drops to Free; nothing is deleted.",
      "The webhook drives every step: [[billing/stripe/webhooks]].",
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
    ],
    { age: 23 },
  ],
  [
    "billing/currency",
    "D",
    "We bill in USD only",
    "One currency keeps prices, refunds and reports simple; cards convert at the bank.",
    ["Customers abroad see their bank's conversion. We revisit when non-US revenue passes 40%."],
    { age: 56 },
  ],
  [
    "billing/stripe/webhooks",
    "N",
    "The Stripe webhook is the source of truth for plans",
    "Checkout only starts a subscription; the webhook sets the workspace's plan.",
    [
      "Every handler is idempotent by event id: Stripe may deliver an event twice.",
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
      "1. In Stripe, open Developers › Events and filter by failed deliveries.\n2. Open the event and click Resend.\n3. Check the customer's plan in the admin panel.",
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
    ],
    { age: 40, sources: [cite("support-call-2026-09-12")] },
  ],
  [
    "billing/refunds/partial-refunds",
    "N",
    "Partial refunds are prorated from the day of the request",
    "Support issues them from the admin panel; they show as a credit note on the invoice.",
    [
      "Pick the invoice, choose Partial, and the panel computes the unused days. A refund over $500 needs an admin's approval.",
    ],
    { age: 40 },
  ],
  [
    "billing/refunds/chargebacks",
    "N",
    "Answer a chargeback within five days with the evidence pack",
    "Stripe gives seven days; we answer in five with logs, invoices and the terms.",
    [
      "1. Export the workspace's sign-ins and API calls for the period.\n2. Attach the invoice and the terms the customer accepted.\n3. Submit in Stripe's dispute page.",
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
      "A customer who wants them elsewhere changes the contact in the billing portal ([[billing/stripe/customer-portal]]); we don't forward invoices by hand.",
    ],
    { age: 55 },
  ],
  [
    "billing/invoices/tax-ids",
    "N",
    "A tax id on the account shows on every invoice",
    "Customers add VAT or GST ids in the portal; Stripe validates them.",
    [
      "EU customers with a valid VAT id are invoiced with reverse charge. Stripe Tax computes the rest.",
    ],
    { age: 55 },
  ],
  [
    "billing/invoices/net-terms",
    "D",
    "Net-30 invoices only for yearly plans over $10,000",
    "Smaller customers pay by card; large yearly contracts may pay by invoice within 30 days.",
    [
      "Net terms need an admin's approval and a signed order form. Collections follow [[billing/dunning]] after day 30.",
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
      "1. Merge the pull request to main.\n2. GitHub Actions builds the image and deploys it to the cluster.\n3. Watch the smoke tests in the Actions run, then check /health.",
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
      "`ssh deploy@app1.acme.test`, then `git pull` and `sudo systemctl restart acme`. Written before we moved to Kubernetes.",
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
    ],
    { age: 18 },
  ],
  [
    "deploys/freeze-windows",
    "D",
    "No deploys from Dec 20 to Jan 3",
    "The holiday freeze: only fixes for customer-facing incidents ship.",
    [
      "During the freeze a deploy needs the on-call engineer and an admin to agree in #deploys.",
      "The freeze is announced in the first week of December.",
    ],
    { age: 6 },
  ],
  [
    "deploys/release-train",
    "D",
    "Mobile releases ship every second Tuesday",
    "The web deploys continuously; the mobile apps ride a two-week train.",
    [
      "App store review makes continuous release impossible for mobile, so the train leaves every second Tuesday with whatever is merged.",
    ],
    { age: 48 },
  ],
  [
    "deploys/runbooks/rollback",
    "N",
    "Rolling back a bad release",
    "Redeploy the previous image from GitHub Actions; it takes under five minutes.",
    [
      "In GitHub Actions, open the last good run of Deploy and click Re-run all jobs. The cluster rolls back to that image. Then tell #incidents what happened.",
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
      "1. `git switch -c hotfix/<issue> <deployed-tag>`.\n2. Fix with a test, open a pull request against main.\n3. Deploy from the branch with the Deploy workflow's ref input.",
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
      "## The order",
      "1. Add the new column or table (expand).\n2. Deploy code that writes both and reads the new one.\n3. Backfill.\n4. Drop the old one in a later release (contract).",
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
      "A full flush sends every request to Postgres at once and has caused an outage. Flush by workspace or by key prefix.",
      "```sh\nacme-cli cache flush --workspace ws_123 --prefix ratelimit:\n```",
    ],
    { age: 25, related: ["decisions/redis-cache"] },
  ],
  [
    "deploys/runbooks/rotate-secrets",
    "N",
    "Service secrets rotate every 90 days",
    "A scheduled job rotates them in the secrets manager; pods pick them up on restart.",
    [
      "The job creates the new value, restarts the deployments that use it one at a time, and revokes the old value an hour later.",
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
      "The build job pushes the image only on main. Slow runs: [[deploys/ci/build-cache]].",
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
    ],
    { age: 16 },
  ],
  [
    "deploys/ci/build-cache",
    "N",
    "Turborepo's remote cache cuts CI to six minutes",
    "Builds and tests hit the remote cache; a cold run takes about 20 minutes.",
    [
      "The cache key includes the lockfile and each package's inputs. Clear it with the Actions workflow `cache-reset` if a build looks stale.",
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
      "Scale-up is fast (one minute), scale-down slow (ten), so a burst doesn't flap.",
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
      "Workers can spike memory on large imports; keeping them apart protects API latency.",
      "Upgrades drain one pool at a time, the API pool last.",
    ],
    { age: 10, sources: [cite("k8s-upgrade-notes")] },
  ],
  [
    "deploys/kubernetes/ingress",
    "N",
    "The ingress terminates TLS with certificates from cert-manager",
    "Let's Encrypt certificates renew 30 days before expiry.",
    [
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
      "- Open incidents and their leads\n- Alerts that fired without customer impact (tune or delete them)\n- Anything half done that the next person must know",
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
    ],
    { age: 54 },
  ],
  [
    "oncall/incident-checklist",
    "N",
    "Declare, lead, post, and keep a timeline",
    "Declare it, name a lead, open the status page, and keep a timeline.",
    [
      "1. Declare it in #incidents with /incident.\n2. The first responder leads until they hand off.\n3. Open the status page within 15 minutes: [[oncall/status-page]].\n4. Keep a timeline as you go.",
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
    ],
    { age: 49, sources: [cite("incident-handbook")] },
  ],
  [
    "oncall/status-page",
    "N",
    "Post on the status page within 15 minutes",
    "The incident lead posts and updates it every 30 minutes until resolved.",
    [
      "Say what customers see, not the cause: 'Some API requests are failing' beats 'Postgres replica lag'.",
    ],
    { age: 49, sources: [cite("incident-handbook")] },
  ],
  [
    "oncall/postmortem-template",
    "N",
    "Postmortems cover impact, timeline, cause and follow-ups",
    "Impact, timeline, cause, and follow-ups with owners, written without blame.",
    [
      "## Impact\nWho was affected, and for how long.",
      "## Timeline\nFrom the incident channel.",
      "## Cause\nWhat let it happen, not who.",
      "## Follow-ups\nEach with an owner and a date.",
    ],
    { age: 53, sources: [cite("incident-handbook")] },
  ],
  [
    "oncall/pager-noise",
    "D",
    "Page only for customer impact",
    "Alerts that don't affect customers go to Slack, not to the pager.",
    [
      "The pager is for problems customers feel: errors, slowness, or data loss. Everything else (disk at 70%, a slow batch job) goes to #alerts and is looked at during the day.",
      "Alerts that page are built on SLOs: [[oncall/alerts/slo-burn]].",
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
      "Metrics come from OpenTelemetry: [[decisions/opentelemetry]].",
    ],
    { age: 22 },
  ],
  [
    "oncall/alerts/disk-space",
    "N",
    "Disk alerts go to Slack at 70% and page at 90%",
    "Postgres volumes grow on their own; workers' scratch disks are cleaned hourly.",
    ["At 70% the alert posts in #alerts. At 90% it pages, because a full disk stops writes."],
    { age: 22 },
  ],
  [
    "oncall/runbooks/api-latency",
    "N",
    "High API latency: check the database first",
    "Nine times in ten, slow API means a slow query or an exhausted pool.",
    [
      "1. Open the API dashboard: is p95 up for every route or one?\n2. One route: find its slow query in the database dashboard.\n3. Every route: check the connection pool and [[oncall/runbooks/database-cpu]].",
      "If a deploy just went out, roll back first and look later: [[deploys/runbooks/rollback]].",
    ],
    { age: 8, sources: [cite("api-outage-review-2026-08")] },
  ],
  [
    "oncall/runbooks/database-cpu",
    "N",
    "Database CPU over 80%: find the query, then kill or index it",
    "pg_stat_statements names the query; a missing index is the usual cause.",
    [
      "```sql\nselect query, calls, mean_exec_time from pg_stat_statements order by total_exec_time desc limit 5;\n```",
      "Kill a runaway query with `pg_cancel_backend(pid)`. Add the index in a migration: [[deploys/runbooks/database-migration]].",
    ],
    { age: 8 },
  ],
  [
    "oncall/runbooks/queue-backlog",
    "N",
    "A growing queue backlog means a stuck worker or a poison message",
    "Check the oldest message's age; scale workers only after ruling out a poison message.",
    [
      "A message that fails every retry blocks its partition. Move it to the dead-letter queue and alert its owner.",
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
      "Check the Certificate resource's events. A failing DNS-01 challenge is the common cause after a DNS change.",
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
      "Check status.stripe.com. Post on our status page that upgrades may be delayed. When Stripe recovers, failed webhooks replay on their own.",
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
      "## Cause\nA deploy halved the connection pool size. The rollback waited eleven minutes because the previous image had been pruned.",
      "## Follow-ups\n- Keep the last ten images (done)\n- Alert at 80% pool use (done)",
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
      "One malformed event failed every retry and blocked its queue partition. We added a dead-letter queue after five failures.",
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
      "The customer's identity provider rotated its signing certificate. We now accept the next certificate from the metadata URL ahead of time.",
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
      "## Context",
      "Billing needs transactions across invoices, seats, and credits, and reports need joins.",
      "## Decision",
      "Postgres gives both; we chose it over MongoDB in March 2024.",
    ],
    { age: 60, related: ["deploys/runbooks/database-migration"] },
  ],
  [
    "decisions/monorepo",
    "D",
    "One monorepo with pnpm and Turborepo",
    "Every service and the web app live in one repository.",
    [
      "One repository, pnpm workspaces, Turborepo for builds. A change that spans the API and the web app is one pull request.",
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
      "In May 2025 we moved from three VMs to a managed Kubernetes cluster, so the API scales with traffic: [[deploys/kubernetes/autoscaling]].",
    ],
    { age: 58, tags: ["kubernetes", "k8s"], by: OMAR },
  ],
  [
    "decisions/support-hours",
    "D",
    "Support answers within one business day",
    "Support answers within one business day, 9 to 5 Eastern; weekends are pager only.",
    [
      "We answer support within one business day, 9 to 5 Eastern. On weekends only outages are handled, through the pager: see [[oncall/pager-noise]].",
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
    ],
    { age: 14, sources: [cite("soc2-report-2026")] },
  ],
  [
    "decisions/date-versioned-api",
    "D",
    "Date-based API versions over v1, v2",
    "Dated versions let us ship small breaking changes without a big-bang v2.",
    [
      "A v2 would bundle years of changes into one painful migration. Dated versions break one thing at a time: [[api/versioning]].",
    ],
    { age: 57, by: GABRIELLA },
  ],
  [
    "decisions/redis-cache",
    "D",
    "Redis for cache and rate limits, never as a database",
    "Anything in Redis must be safe to lose; the source of truth is Postgres.",
    [
      "Redis holds the rate-limit buckets ([[api/rate-limiting]]) and read caches. A Redis outage degrades speed, never correctness.",
    ],
    { age: 39 },
  ],
  [
    "decisions/queue-sqs",
    "D",
    "SQS for background jobs",
    "Managed, at-least-once, with dead-letter queues; we don't run our own broker.",
    [
      "We considered RabbitMQ and Kafka. SQS needs no operations and our throughput is modest. Every consumer is idempotent because delivery is at least once.",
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
      "Splitting early costs network calls, versioning and on-call load. The monorepo keeps modules apart without separate services: [[decisions/monorepo]].",
    ],
    { age: 28 },
  ],
  [
    "decisions/opentelemetry",
    "D",
    "OpenTelemetry for traces and metrics",
    "Vendor-neutral instrumentation; the backend can change without touching code.",
    [
      "Every service exports OTLP to a collector, which forwards to our current vendor. Alerts are built on these metrics: [[oncall/alerts/slo-burn]].",
    ],
    { age: 30, by: PRIYA },
  ],
  [
    "decisions/sentry",
    "D",
    "Sentry for errors, with personal data scrubbed",
    "Exceptions go to Sentry; emails and tokens are scrubbed before they leave the process.",
    [
      "The SDK's `beforeSend` drops request bodies and masks emails. Release tracking ties each error to a deploy.",
    ],
    { age: 30 },
  ],
  [
    "decisions/feature-flags-in-house",
    "D",
    "Our own feature flags, in Postgres",
    "A flags table and a cached lookup beat a vendor for our size.",
    [
      "We need on/off per workspace and percentage rollouts, nothing more. A vendor would add a dependency to every request. How we use them: [[deploys/feature-flags]].",
    ],
    { age: 44, by: GABRIELLA },
  ],
  [
    "decisions/oncall-pay",
    "D",
    "On call pays a flat $500 a week",
    "Plus a day off after any night page that lasts over an hour.",
    [
      "Paid with the next payroll. Swapping weeks is fine; tell the rotation channel: [[oncall/rotation]].",
    ],
    { age: 19 },
  ],
  [
    "decisions/rfc-process",
    "D",
    "Big changes start as a one-page RFC",
    "Anything that takes over two weeks or changes an API gets an RFC first.",
    [
      "The RFC says the problem, the options, and the choice. It's open for comments for three days, then the author decides.",
      "Decided RFCs are filed here, in decisions/.",
    ],
    { age: 7 },
  ],
  [
    "decisions/holiday-freeze",
    "D",
    "Freeze deploys over the holidays",
    "From Dec 20 to Jan 3 only incident fixes ship.",
    [
      "Fewer people are around to notice and fix a bad release, and customers close their year. Incident fixes still ship with the on-call engineer's say-so.",
    ],
    { age: 4, by: PRIYA },
  ],
  [
    "decisions/security/secrets-manager",
    "D",
    "Secrets live in the cloud secrets manager",
    "Never in the repository, never in environment files on laptops.",
    [
      "Pods read secrets at start from the manager. Locally, developers use the CLI to fetch staging values on demand.",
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
      "Every vendor we buy must support SAML or OIDC. Offboarding disables the SSO account, which closes every tool within the day, as our SOC 2 controls require ([[decisions/soc2-controls]]).",
    ],
    { age: 36, sources: [cite("soc2-report-2026")] },
  ],
  [
    "decisions/security/pen-test-yearly",
    "D",
    "An outside firm tests us once a year",
    "Each October, scoped to the API and the web app; findings fixed within 30 days.",
    [
      "The 2026 test found two issues, both fixed: keys in query strings ([[api/auth/keys/scopes]]) and a cookie flag.",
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
      "1. Roles beyond admin and member.\n2. An audit log customers can export.\n3. SSO on the Team plan, not only Enterprise ([[api/auth/sso]]).",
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
      "Prices come from one config file shared with billing, so the page can't drift from what we charge: [[billing/team-pricing]].",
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
    ],
    { age: 54 },
  ],
  [
    "product/release-notes",
    "N",
    "Release notes go out every other Thursday",
    "One email and one changelog page per release train, written for customers.",
    [
      "Lead with what changed for the reader. Internal refactors don't make the notes. Mobile follows its own train: [[deploys/release-train]].",
    ],
    { age: 13 },
  ],
  [
    "product/naming",
    "D",
    "Features are named for what they do",
    "'Audit log', not 'Chronicle'; plain names are easier to find in search.",
    ["Brand names for features confuse new customers and our own docs search."],
    { age: 48 },
  ],
  [
    "product/accessibility",
    "D",
    "Every screen meets WCAG 2.2 AA",
    "Checked in review with axe and a keyboard pass before release.",
    [
      "New components need a keyboard path and visible focus. The CI runs axe on the main screens: [[deploys/ci/github-actions]].",
    ],
    { age: 37 },
  ],
  [
    "product/support-macros",
    "N",
    "Support macros answer the ten most common questions",
    "Kept in the help desk; each links to the doc it summarizes.",
    [
      "The top three: resetting two-factor, changing the billing contact ([[billing/invoices/emails]]), and refund requests ([[billing/refunds/policy]]).",
    ],
    { age: 9 },
  ],
  [
    "product/onboarding/checklist",
    "N",
    "New workspaces see a five-step checklist",
    "Invite a teammate, connect an integration, make a key, try the API, pick a plan.",
    [
      "Completion of the checklist is the best predictor of a paid conversion we have.",
      "Inviting comes first since the interviews: [[product/research/interviews-2026-q3]].",
    ],
    { age: 16, sources: [cite("onboarding-research-q3")] },
  ],
  [
    "product/onboarding/invite-flow",
    "N",
    "Invites moved from Settings to the top bar",
    "Six of eight new customers couldn't find the invite button under Settings.",
    [
      "The top bar now has an Invite button for admins. Invites by link or by email; links expire after seven days.",
    ],
    { age: 16, sources: [cite("onboarding-research-q3")] },
  ],
  [
    "product/onboarding/empty-states",
    "N",
    "Every empty screen says what to do next",
    "An empty list shows one sentence and one button, never a blank page.",
    [
      "The sample project fills a new workspace on request, so people can try before importing their own.",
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
      "We send them through OpenTelemetry's logs pipeline: [[decisions/opentelemetry]].",
    ],
    { age: 29 },
  ],
  [
    "product/analytics/funnel",
    "N",
    "The sign-up funnel: created, invited, called the API, paid",
    "Weekly cohorts; the biggest drop is between sign-up and the first invite.",
    [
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
      "- Move invites to the top bar ([[product/onboarding/invite-flow]])\n- Offer a sample project\n- Link the API docs from the app",
    ],
    { age: 33, sources: [cite("onboarding-research-q3")] },
  ],
  [
    "product/research/churn-survey",
    "N",
    "Most churn is a project ending, not a competitor",
    "Of 40 cancellations this year, 24 said their project ended.",
    [
      "Only six named a competitor. Pausing a workspace instead of cancelling is on the roadmap: [[product/roadmap-2027]].",
    ],
    { age: 24 },
  ],
  [
    "product/research/pricing-interviews",
    "N",
    "Buyers compare us on price per seat, not per feature",
    "Ten buyers interviewed in October; all ten did the per-seat math first.",
    [
      "Nobody read the feature grid before the price. Seat price drives the decision: [[billing/team-pricing]].",
    ],
    { age: 47, sources: [cite("pricing-review-2026")] },
  ],
  [
    "product/analytics/dashboards",
    "N",
    "Three product dashboards, reviewed every Monday",
    "Activation, retention by cohort, and API usage by plan.",
    [
      "- **Activation**: sign-up to first API call\n- **Retention**: weekly cohorts, 12 weeks out\n- **API usage**: calls per workspace by plan",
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
    ],
    { age: 10 },
  ],
  [
    "billing/plans",
    "D",
    "Three plans: Free, Team, and Enterprise",
    "Free for one person, Team per seat, Enterprise by contract with SSO and an SLA.",
    [
      "## Decision",
      "Keep three plans. Every added plan doubles the questions support gets. Team's price: [[billing/team-pricing]].",
    ],
    { age: 52 },
  ],
  [
    "billing/stripe/tax",
    "N",
    "Stripe Tax computes sales tax and VAT",
    "We collect where we're registered; Stripe files nothing, our accountant does.",
    ["Registrations are listed in the finance drive. A new country needs a registration first."],
    { age: 27 },
  ],
  [
    "api/auth/keys/leaked",
    "N",
    "A leaked API key is revoked first, asked about later",
    "Revoke at once, tell the workspace's admins, then look at what the key did.",
    [
      "1. Revoke the key in the admin panel.\n2. Email the workspace's admins with the key's prefix.\n3. Export the key's calls for the last 30 days.",
      "Treat it as an incident if it wrote anything: [[oncall/incident-checklist]].",
    ],
    { age: 9 },
  ],
  [
    "api/webhooks/testing",
    "N",
    "Test webhooks locally with the CLI's forwarder",
    "`acme-cli listen` forwards events from your workspace to localhost.",
    [
      "```sh\nacme-cli listen --forward-to localhost:3000/webhooks\n```",
      "Signatures are real, so your check runs as in production: [[api/webhooks/signing]].",
    ],
    { age: 6 },
  ],
  [
    "oncall/runbooks/region-failover",
    "N",
    "Failing a region over is a manual, 30-minute runbook",
    "Promote the replica, switch DNS, and scale the other region's pods.",
    [
      "1. Promote the standby database in the healthy region.\n2. Point the region's DNS at the healthy cluster.\n3. Scale its API pods to double: [[deploys/kubernetes/autoscaling]].",
      "Only the incident lead with an admin decides to fail over.",
    ],
    { age: 23, by: PRIYA },
  ],
  [
    "oncall/game-days",
    "D",
    "A game day every quarter, on staging",
    "We break something on purpose and run the runbook as written.",
    [
      "Last quarter we failed a region on staging; the runbook was missing the DNS step. Next: [[oncall/runbooks/queue-backlog]].",
    ],
    { age: 15, by: PRIYA },
  ],
  [
    "deploys/runbooks/dependency-updates",
    "N",
    "Dependency updates merge weekly, grouped by Renovate",
    "Renovate opens one grouped pull request on Mondays; CI decides.",
    [
      "Security updates open at once and merge the same day. Major versions get their own pull request and a note in [[product/release-notes]].",
    ],
    { age: 4 },
  ],
  // ---- the root, in no folder -------------------------------------------------
  [
    "welcome",
    "N",
    "Start here: how this library is organized",
    "Six folders by area of work; decisions in decisions/, runbooks next to what they run.",
    [
      "Each folder is an area: api, billing, deploys, oncall, decisions, product. Runbooks live beside what they run ([[deploys/runbooks/rollback]], [[oncall/runbooks/api-latency]]).",
      "Ask your agent before you write: it searches here first.",
    ],
    { age: 60 },
  ],
  [
    "glossary",
    "N",
    "Acme terms in one place",
    "Workspace, seat, key, region: what each word means here.",
    [
      "- **Workspace**: a customer account; it belongs to one region.\n- **Seat**: a paid member of a workspace.\n- **Key**: an API key, read or write.",
    ],
    { age: 46 },
  ],
  [
    "team-directory",
    "N",
    "Who owns what on the engineering team",
    "Maya runs the team; Priya owns infrastructure; Gabriella owns the API; Omar owns operations.",
    ["Ask the owner first, then the channel: #eng-help."],
    { age: 34 },
  ],
  [
    "writing-style",
    "N",
    "Write titles as claims and keep one idea a page",
    "'Sessions last 30 days', not 'Sessions'; split a page that says two things.",
    [
      "A reader should learn the answer from the title alone. Link to the details instead of repeating them.",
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
      body: "Each API key has a token bucket that holds 100 requests and refills over one minute, so a client can burst and then settle at the rate. Past it, the API answers 429 Too Many Requests with a Retry-After header in seconds.",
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
    kind: "shelve",
    subject: "writing-style",
    target: "product",
    reason: "It's about how product docs are written; product/ holds the rest.",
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
  body: "In GitHub Actions, open the last good run of Deploy and click Re-run all jobs. The cluster rolls back to that image in about three minutes. Then post in #incidents what happened and which run you re-ran.\n\nWe keep the last ten images so a rollback never waits for a build: [Aug 21 API outage: a pool exhausted by a deploy, rollback slowed by a pruned image](/oncall/postmortems/2026-08-api-outage.md).",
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
        body: "Retries back off from one minute to six hours. After 72 hours of failures we pause the endpoint and email the workspace's admins.\n\nDelivery runs on the job queue, with a dead-letter queue after five failures: [SQS for background jobs](/decisions/queue-sqs.md).",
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
        body: "After the Oct 14 delay, delivery moved onto SQS with a dead-letter queue after five failures. See [Failed webhooks retry for three days](/api/webhooks/retries.md).",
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
      body: "1. Merge the pull request to main.\n2. GitHub Actions builds the image and deploys it to the cluster.\n3. Watch the smoke tests in the Actions run; they must all pass.\n4. Check /health on production.\n\nIf it goes wrong: [Rolling back a bad release](/deploys/runbooks/rollback.md). The pipeline itself: [CI runs lint, types, tests and build in parallel](/deploys/ci/github-actions.md).",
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
      body: "1. Merge the pull request to main.\n2. GitHub Actions builds the image and deploys it to the cluster.\n3. Watch the smoke tests in the Actions run; they must all pass.\n4. Check /health on production, then post the release in #deploys.\n\nIf it goes wrong: [Rolling back a bad release](/deploys/runbooks/rollback.md). The pipeline itself: [CI runs lint, types, tests and build in parallel](/deploys/ci/github-actions.md).",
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
