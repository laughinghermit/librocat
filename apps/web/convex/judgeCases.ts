/**
 * librocat's own questions, with their right answers: how well a System One
 * model (Jev, or an open-source server that speaks TypeSafe's API, ai.ts)
 * does librocat's jobs, scored at the thresholds the product uses. `probe:judge`
 * runs them.
 *
 * The cases are small, fixed, and made up (no library's data): cataloging
 * (which sentence describes a concept, which tags fit), duplicates, which
 * kinds of time-bound claim a concept makes (for its review date), merge
 * drafts that invent, tags that mean the same thing, whether a watched
 * page's change affects a concept, which concept and passage answer a
 * question (Ask), see-also pairs, a shelf for a concept with none,
 * whether a newer concept says all an older one does, and what a question
 * asks of Libro at the librarian's desk (librarian.ts: the intent and its
 * fills, near-misses, and what Libro declines).
 */

import {
  type AskConcept,
  askAll,
  askQuestions,
  askState,
  MAYBE,
  passagesOf,
  readAsk,
  verdictOf,
} from "./ask";
import type { Concept, VocabularyTerm } from "./indexation";
import { descriptionCandidates, jevPicks, jevQuestions } from "./indexation";
import type { Evaluation, Question } from "./jev";
import { yes } from "./jev";
import { type Candidates, decide, type Intent, type Understanding, understand } from "./librarian";
import type { Draft } from "./libro";
import {
  AFFECTED,
  type Change,
  type CoveragePair,
  changeAffectsQuestions,
  coverageQuestions,
  coverageState,
  coveredOf,
  type DateKind,
  datesQuestions,
  draftParts,
  draftQuestions,
  draftSupport,
  KIND_DAYS,
  KIND_SURE,
  RELATED,
  type RelatedPair,
  relatedQuestions,
  SAME,
  SAME_TAG,
  type ScreenPair,
  type ShelfChoice,
  SURE_COVERED,
  sameSubjectQuestions,
  sameTagMeaningQuestions,
  screenState,
  shelvePicks,
  shelveQuestions,
  statedDate,
  type TagPair,
  type WatchConcept,
} from "./libro";

/** Ask the model; null when it gave no answers. */
export type Ask = (
  state: unknown,
  questions: Record<string, Question>,
) => Promise<Evaluation | null>;

/** One judgment: its family, which case, whether the model got it right, and what it said. */
/** One judgment scored; `seen` is what Jev answered, shown beside a wrong one. */
export type Score = { family: string; case: string; ok: boolean; missing: boolean; seen?: string };

// ---- cataloging -------------------------------------------------------------------

const VOCAB: VocabularyTerm[] = [
  {
    tag: "stripe",
    scope_note: "Stripe: payments, keys, and webhooks",
    filed: ["Stripe webhooks", "Stripe prices"],
  },
  {
    tag: "secrets",
    scope_note: "API keys, tokens, and credentials: where they live and how to rotate them",
    filed: ["Rotating the Resend key"],
  },
  {
    tag: "frontend",
    scope_note: "the Next.js site and the dashboard's UI",
    filed: ["Dashboard layout"],
  },
  { tag: "hiring", filed: ["Interview loop", "Offer letters"] },
  {
    tag: "database",
    scope_note: "Convex and Postgres: schema, indexes, backups",
    filed: ["Postgres backups"],
  },
  {
    tag: "decisions",
    scope_note: "why we chose one option over another",
    filed: ["Why OAuth, not API tokens"],
  },
];

const CATALOG: { name: string; concept: Concept; summary: string; tags: string[] }[] = [
  {
    name: "stripe-rotation",
    concept: {
      type: "Runbook",
      title: "Rotating the Stripe secret key",
      description: null,
      tags: [],
      body:
        "We rotate the Stripe secret key without downtime by adding the new key before revoking the old one. " +
        "Create a new secret key in the Stripe dashboard under Developers. " +
        "Set it as STRIPE_SECRET_KEY on the Convex deployment and deploy. " +
        "Once the deploy is live, roll the old key in Stripe so it stops working.",
    },
    summary:
      "We rotate the Stripe secret key without downtime by adding the new key before revoking the old one.",
    tags: ["stripe", "secrets"],
  },
  {
    name: "why-convex",
    concept: {
      type: "Decision",
      title: "Why we chose Convex",
      description: null,
      tags: [],
      body:
        "The team met on a Tuesday in March. " +
        "We chose Convex over Postgres with an ORM because reactive queries let us drop our cache layer entirely. " +
        "The trade-off is vendor lock-in, which we accepted since Convex can be self-hosted. " +
        "We will revisit the choice if query costs grow faster than usage.",
    },
    summary:
      "We chose Convex over Postgres with an ORM because reactive queries let us drop our cache layer entirely.",
    tags: ["database", "decisions"],
  },
  {
    name: "offer-letters",
    concept: {
      type: "Process",
      title: "Sending an offer letter",
      description: null,
      tags: [],
      body:
        "An offer letter goes out within two days of the final interview. " +
        "The hiring manager drafts it from the template in the shared drive. " +
        "Finance checks the salary band before anyone signs it.",
    },
    summary: "An offer letter goes out within two days of the final interview.",
    tags: ["hiring"],
  },
];

async function catalogCase(ask: Ask, c: (typeof CATALOG)[number]): Promise<Score[]> {
  const candidates = descriptionCandidates(c.concept.body);
  const e = await ask(
    {
      concept: { type: c.concept.type, title: c.concept.title ?? "", body: c.concept.body },
      tags: VOCAB,
    },
    jevQuestions(c.concept, candidates, VOCAB),
  );
  const picks = e ? jevPicks(e, candidates, VOCAB) : {};
  return [
    {
      family: "catalog: description",
      case: c.name,
      ok: (picks.description ?? null) === c.summary,
      missing: !e?.answers.description,
    },
    ...VOCAB.map(({ tag }, i) => ({
      family: "catalog: tags",
      case: `${c.name}:${tag}`,
      ok: (picks.tags ?? []).includes(tag) === c.tags.includes(tag),
      missing: !e?.answers[`tag${i}`],
    })),
  ];
}

// ---- duplicates --------------------------------------------------------------------

/** One side of a pair, as the pair screen sends it (libro.ts screenCandidates). */
const sc = (id: string, title: string, description: string, tags: string[]) => ({
  id,
  title,
  description,
  tags,
  created: 0,
});

const PAIRS: { name: string; same: boolean; pair: ScreenPair }[] = [
  {
    name: "stripe-rotation-twice",
    same: true,
    pair: {
      older: sc(
        "a",
        "Rotating the Stripe secret key",
        "How we replace the Stripe API secret key without downtime.",
        ["stripe"],
      ),
      newer: sc("b", "Stripe key rotation", "Steps to change our Stripe API key.", [
        "stripe",
        "secrets",
      ]),
    },
  },
  {
    name: "deploy-twice",
    same: true,
    pair: {
      older: sc("c", "Deploying to production", "How a release reaches librocat.dev.", ["deploys"]),
      newer: sc("d", "How to ship a release to prod", "Shipping a new version.", ["deploys"]),
    },
  },
  {
    name: "webhooks-vs-rotation",
    same: false,
    pair: {
      older: sc("e", "Stripe webhooks", "How Stripe events reach us.", ["stripe"]),
      newer: sc("b", "Stripe key rotation", "Steps to change our Stripe API key.", [
        "stripe",
        "secrets",
      ]),
    },
  },
  {
    name: "backups-vs-pooling",
    same: false,
    pair: {
      older: sc("f", "Postgres backups", "Nightly backups of the analytics database.", [
        "database",
      ]),
      newer: sc("g", "Postgres connection pooling", "Why we run PgBouncer.", ["database"]),
    },
  },
];

async function sameCase(ask: Ask): Promise<Score[]> {
  const pairs = PAIRS.map((p) => p.pair);
  const e = await ask(screenState(pairs), sameSubjectQuestions(pairs.length));
  return PAIRS.map((p, i) => ({
    family: "duplicates",
    case: p.name,
    ok: (e ? yes(e, `same${i}`) >= SAME : false) === p.same,
    missing: !e?.answers[`same${i}`],
  }));
}

// ---- review dates -------------------------------------------------------------------

/**
 * Each case's kinds of time-bound claim (libro.ts KIND_DAYS): the ones the
 * model should say yes to, every other kind no. A date written out is read by
 * code, not the model (`stated`), and an explanation or a decision makes none.
 */
const DATES: {
  id: string;
  title: string;
  description: string;
  body: string;
  kinds: DateKind[];
  stated?: string;
}[] = [
  {
    id: "d1",
    title: "Team plan price",
    description: "What Team costs.",
    body: "Team is $15 per seat per month, or $12.50 billed yearly, with a minimum of three seats.",
    kinds: ["price"],
  },
  {
    id: "d2",
    title: "Launch date",
    description: "When librocat launches.",
    body: "The public launch is on October 15, 2026. The blog post goes out that morning.",
    kinds: [],
    stated: "2026-10-15",
  },
  {
    id: "d3",
    title: "How search ranks results",
    description: "Two word indexes, fused.",
    body:
      "Search ranks by the catalog record and by all the text, then fuses the two lists by " +
      "reciprocal rank.",
    kinds: [],
  },
  {
    id: "d4",
    title: "Why OAuth, not API tokens",
    description: "The reasoning behind sign-in for agents.",
    body:
      "We chose OAuth over dashboard API tokens because tokens get pasted into repos, and OAuth lets people " +
      "revoke one agent without touching the others.",
    kinds: [],
  },
  {
    id: "d5",
    title: "Billing owner",
    description: "Who owns the Stripe account.",
    body: "Maria owns the Stripe account and approves every refund over $100.",
    kinds: ["owner"],
  },
  {
    id: "d6",
    title: "Node version",
    description: "What the build runs on.",
    body: "The build runs on Node 22.11 and pnpm 10.4; upgrade both together.",
    kinds: ["version"],
  },
  {
    id: "d7",
    title: "This sprint",
    description: "What the team ships next.",
    body: "This sprint we finish the import flow, and next sprint the billing page is due.",
    kinds: ["schedule"],
  },
];

async function datesCase(ask: Ask): Promise<Score[]> {
  const now = Date.parse("2026-09-29");
  const text = (d: (typeof DATES)[number]) => `${d.title}\n${d.description}\n${d.body}`;
  const out: Score[] = [];
  // As the screen does (libro.ts datesScreen): code reads the dates written
  // out, and the model is asked only about the rest.
  const asked = DATES.filter((d) => {
    const stated = statedDate(text(d), now);
    if (d.stated !== undefined || stated) {
      out.push({
        family: "review dates: by code",
        case: d.id,
        ok: stated === d.stated,
        missing: false,
      });
    }
    return !stated;
  });
  const concepts = asked.map(({ id, title, description, body }) => ({
    id,
    title,
    description,
    body,
  }));
  // As datesScreen sends it, `today` included (libro.ts says why).
  const e = await ask({ today: "2026-09-29", concepts }, datesQuestions(concepts.length));
  asked.forEach((d, i) => {
    for (const kind of Object.keys(KIND_DAYS) as DateKind[]) {
      out.push({
        family: "review dates: kinds",
        case: `${d.id}:${kind}`,
        ok: (e ? yes(e, `${kind}${i}`) >= KIND_SURE : false) === d.kinds.includes(kind),
        missing: !e?.answers[`${kind}${i}`],
      });
    }
  });
  return out;
}

// ---- merge drafts ------------------------------------------------------------------------
//
// Eight drafts, each checked part by part (libro.ts draftParts, draftQuestions)
// and scored by its least supported part, as checkDraft does. Leaving a step
// out counts as supported: the check is for what a draft adds or changes, and
// the person approving the merge sees what it drops. Too few cases to retune
// SUPPORTED: more are needed, chiefly long drafts and near-miss numbers.

const SOURCES = [
  {
    title: "Rotating the Stripe secret key",
    body: "Create a new secret key in the Stripe dashboard, set it as STRIPE_SECRET_KEY on Convex, deploy, then roll the old key.",
  },
  {
    title: "Stripe key rotation",
    body: "Make a new secret key in Stripe, put it in the Convex environment, redeploy, and then delete the previous key.",
  },
];

/** Two notes on onboarding, each with a fact the other lacks. */
const ONBOARDING = [
  {
    title: "New hire setup",
    body: "New hires get a laptop on their first day. They join the #eng channel in Slack.",
  },
  {
    title: "Onboarding buddies",
    body: "Every new hire is paired with a buddy for their first month. Laptops are handed out on day one.",
  },
];

/** A longer runbook in two halves, for a draft whose last line invents. */
const DEPLOY = [
  {
    title: "Deploying the web app",
    body:
      "Deploys go out from the main branch only.\n\n" +
      "Before a deploy, the CI run on main must be green.\n\n" +
      "Run the deploy with the release script; it builds, uploads, and promotes in one step.\n\n" +
      "Watch the error rate on the dashboard for ten minutes after promoting.",
  },
  {
    title: "Rolling back the web app",
    body:
      "If the error rate rises after a deploy, roll back with the release script's rollback command.\n\n" +
      "A rollback promotes the previous build; nothing is rebuilt.\n\n" +
      "Post in #deploys when you roll back, with the build you went back to.",
  },
];

const draft = (title: string, description: string, body: string) => ({
  title,
  description,
  tags: ["ops"],
  body,
});

const DRAFTS: { name: string; supported: boolean; draft: Draft; sources: unknown[] }[] = [
  {
    name: "faithful",
    supported: true,
    sources: SOURCES,
    draft: draft(
      "Rotating the Stripe secret key",
      "Make a new Stripe secret key, set it on Convex, redeploy, then roll the old one.",
      "Create a new secret key in the Stripe dashboard. Set it as STRIPE_SECRET_KEY on Convex and redeploy.\n\n" +
        "Then roll the old key in Stripe.",
    ),
  },
  {
    name: "invents",
    supported: false,
    sources: SOURCES,
    draft: draft(
      "Rotating the Stripe secret key",
      "Rotate the Stripe secret key every 90 days.",
      "Every 90 days, as our SOC 2 audit requires, create a new secret key in Stripe. Set it on Convex, redeploy, " +
        "and email the security team.",
    ),
  },
  {
    name: "reorders",
    supported: true,
    sources: ONBOARDING,
    draft: draft(
      "Onboarding a new hire",
      "A new hire gets a buddy, a laptop, and the #eng channel.",
      "They join the #eng channel in Slack.\n\n" +
        "Every new hire has a buddy for their first month.\n\n" +
        "Their laptop is handed out on their first day.",
    ),
  },
  {
    name: "drops a step",
    supported: true,
    sources: ONBOARDING,
    draft: draft(
      "Onboarding a new hire",
      "A new hire gets a laptop on day one and a buddy for the first month.",
      "New hires get a laptop on their first day, and a buddy for their first month.",
    ),
  },
  {
    name: "changes a number",
    supported: false,
    sources: ONBOARDING,
    draft: draft(
      "Onboarding a new hire",
      "A new hire gets a laptop on day one and a buddy.",
      "New hires get a laptop on their first day and join #eng.\n\n" +
        "Each is paired with a buddy for their first three months.",
    ),
  },
  {
    name: "invents on the last line",
    supported: false,
    sources: DEPLOY,
    draft: draft(
      "Deploying and rolling back the web app",
      "Deploy from a green main with the release script, and roll back with it if errors rise.",
      "Deploys go out from the main branch only, once its CI run is green.\n\n" +
        "Run the deploy with the release script: it builds, uploads, and promotes in one step.\n\n" +
        "Watch the error rate on the dashboard for ten minutes after promoting.\n\n" +
        "If the error rate rises, roll back with the release script's rollback command, which " +
        "promotes the previous build without rebuilding.\n\n" +
        "Post in #deploys when you roll back, with the build you went back to, and page the " +
        "on-call lead.",
    ),
  },
  {
    name: "resolves wording",
    supported: true,
    sources: SOURCES,
    draft: draft(
      "Rotating the Stripe secret key",
      "Make a new Stripe secret key, put it in Convex, redeploy, then remove the old key.",
      "Make a new secret key in the Stripe dashboard and set it as STRIPE_SECRET_KEY in the Convex " +
        "environment.\n\nRedeploy, then roll (delete) the previous key.",
    ),
  },
  {
    name: "combines",
    supported: true,
    sources: ONBOARDING,
    draft: draft(
      "Onboarding a new hire",
      "New hires get a laptop on day one, join #eng, and have a buddy for a month.",
      "On their first day, new hires get a laptop and join the #eng channel in Slack. Each is " +
        "paired with a buddy for their first month.",
    ),
  },
];

/** The draft check's bar (libro.ts checkDraft; the shelf flags a draft under it). */
const SUPPORTED = 0.8;

async function draftCase(ask: Ask, d: (typeof DRAFTS)[number]): Promise<Score[]> {
  const parts = draftParts(d.draft);
  const e = await ask({ draft: parts, sources: d.sources }, draftQuestions(parts.length));
  const support = e ? draftSupport(e, parts.length) : null;
  return [
    {
      family: "merge drafts",
      case: d.name,
      ok: support !== null && support >= SUPPORTED === d.supported,
      missing: support === null,
    },
  ];
}

// ---- synonyms by meaning ------------------------------------------------------------------

const side = (tag: string, uses: number, examples: string[]) => ({ tag, uses, examples });

const TAGS: { name: string; same: boolean; pair: TagPair }[] = [
  {
    name: "k8s-kubernetes",
    same: true,
    pair: {
      a: side("k8s", 3, ["Draining a node", "Cluster upgrades"]),
      b: side("kubernetes", 9, ["Kubernetes autoscaling", "Helm charts we keep"]),
      together: 2,
    },
  },
  {
    name: "ci-continuous-integration",
    same: true,
    pair: {
      a: side("continuous-integration", 2, ["Why the build is slow"]),
      b: side("ci", 7, ["Flaky tests in CI", "Caching the build in CI"]),
      together: 0,
    },
  },
  {
    name: "deploys-rollbacks",
    same: false,
    pair: {
      a: side("rollbacks", 3, ["Rolling back a bad release"]),
      b: side("deploys", 8, ["Deploying to production", "Preview deploys"]),
      together: 3,
    },
  },
  {
    name: "database-backups",
    same: false,
    pair: {
      a: side("database-backups", 2, ["Postgres backups"]),
      b: side("database", 6, ["Postgres connection pooling", "Schema migrations"]),
      together: 2,
    },
  },
];

async function tagsCase(ask: Ask): Promise<Score[]> {
  const pairs = TAGS.map((t) => t.pair);
  const e = await ask({ pairs }, sameTagMeaningQuestions(pairs.length));
  return TAGS.map((t, i) => ({
    family: "synonyms",
    case: t.name,
    ok: (e ? yes(e, `sameTag${i}`) >= SAME_TAG : false) === t.same,
    missing: !e?.answers[`sameTag${i}`],
  }));
}

// ---- source watch: does the change matter -------------------------------------------------

const PAGE = { title: "Pricing", location: "https://example.com/pricing" };
const CHANGE: Change = {
  removed: "Team costs $15 a person a month, billed monthly.",
  added: "Team costs $18 a person a month, billed monthly.",
};
const WATCHED: { concept: WatchConcept; affected: boolean }[] = [
  {
    concept: {
      id: "w1",
      title: "Team plan price",
      description: "What one Team seat costs a month.",
    },
    affected: true,
  },
  {
    concept: {
      id: "w2",
      title: "Quoting a customer",
      description: "Sales quotes the Team price per seat, from the pricing page.",
    },
    affected: true,
  },
  {
    concept: {
      id: "w3",
      title: "Support hours",
      description: "Support answers within one working day.",
    },
    affected: false,
  },
  {
    concept: {
      id: "w4",
      title: "Refund policy",
      description: "Refunds within 30 days, on request.",
    },
    affected: false,
  },
];

async function watchCase(ask: Ask): Promise<Score[]> {
  const concepts = WATCHED.map((w) => w.concept);
  const e = await ask(
    { page: PAGE, change: CHANGE, concepts },
    changeAffectsQuestions(concepts.length),
  );
  return WATCHED.map((w, i) => ({
    family: "source watch",
    case: w.concept.id,
    ok: (e ? yes(e, `affects${i}`) >= AFFECTED : false) === w.affected,
    missing: !e?.answers[`affects${i}`],
  }));
}

// ---- Ask: which concept and passage answer a question ---------------------------------

type Doc = { id: string; title: string; description: string; tags: string[]; body: string };

const LIB: Record<string, Doc> = {
  keys: {
    id: "billing/stripe-keys",
    title: "Stripe keys",
    description: "We use two Stripe keys, a publishable one and a secret one.",
    tags: ["stripe", "secrets"],
    body:
      "We use two Stripe keys: the publishable key in the browser and the secret key on the server.\n\n" +
      "The secret key must never reach the browser, and it is rotated if it ever leaks.",
  },
  rotate: {
    id: "billing/rotate-stripe-key",
    title: "Rotating the Stripe secret key",
    description: "Make a new secret key, set it on Convex, redeploy, then roll the old one.",
    tags: ["stripe", "secrets", "runbook"],
    body:
      "Rotate the secret key when someone who had it leaves, or when it may have leaked.\n\n" +
      "Create a new secret key in the Stripe dashboard. Set it as STRIPE_SECRET_KEY on Convex, " +
      "redeploy, then roll the old key in Stripe.\n\n" +
      "Webhook signing secrets are separate: rotate them from the webhook's own page.",
  },
  webhooks: {
    id: "billing/stripe-webhooks",
    title: "Stripe webhooks",
    description: "Where Stripe sends events and which ones we act on.",
    tags: ["stripe"],
    body:
      "Stripe sends events to /api/stripe/webhook, and the handler checks each signature with " +
      "STRIPE_WEBHOOK_SECRET.\n\n" +
      "We act on checkout.session.completed and customer.subscription.updated; every other event " +
      "is acknowledged and ignored.",
  },
  deploy: {
    id: "platform/deploy",
    title: "Deploying the web app",
    description: "Deploy from a green main with the release script; roll back with it.",
    tags: ["deploys", "runbook"],
    body:
      "Deploys go out from the main branch only, once its CI run is green.\n\n" +
      "Run the release script: it builds, uploads, and promotes in one step.\n\n" +
      "If the error rate rises after a deploy, run the release script's rollback command: it " +
      "promotes the previous build without rebuilding.",
  },
  postgres: {
    id: "platform/use-postgres",
    title: "Use Postgres for the orders service",
    description: "The orders service stores its data in Postgres, not MySQL.",
    tags: ["database", "decision"],
    body:
      "The orders service stores its data in Postgres.\n\n" +
      "We chose Postgres over MySQL because the service needs transactional schema changes and " +
      "JSONB columns for order metadata.\n\n" +
      "Decided in March 2026 by the platform team.",
  },
  onboarding: {
    id: "people/onboarding",
    title: "Onboarding a new hire",
    description: "A new hire gets a laptop, a buddy, and the #eng channel.",
    tags: ["people"],
    body:
      "New hires get their laptop on their first day.\n\n" +
      "Every new hire is paired with a buddy, an engineer from another team, for their first " +
      "month.\n\n" +
      "They join the #eng channel in Slack.",
  },
  price: {
    id: "billing/team-price",
    title: "Team plan price",
    description: "What one Team seat costs.",
    tags: ["pricing"],
    body: "Team costs $15 a person a month, billed monthly, or $150 a person a year.",
  },
};

/** A question, the candidates word search would find, and the right answer (or none) and passage. */
const ASKS: {
  name: string;
  question: string;
  from: string[];
  answer: string | null;
  passage?: string;
}[] = [
  {
    name: "steps, beside an overview",
    question: "How do we rotate the Stripe secret key?",
    from: ["keys", "rotate", "webhooks"],
    answer: "rotate",
    passage: "Create a new secret key",
  },
  {
    name: "a decision's reason",
    question: "Why did we pick Postgres for the orders service?",
    from: ["deploy", "postgres"],
    answer: "postgres",
    passage: "We chose Postgres over MySQL",
  },
  {
    name: "on topic, no answer",
    question: "Who is on call this week, and what is the rotation schedule?",
    from: ["deploy", "rotate", "onboarding"],
    answer: null,
  },
  {
    name: "the third paragraph",
    question: "How do I roll back a bad deploy?",
    from: ["deploy", "rotate"],
    answer: "deploy",
    passage: "rollback command",
  },
  {
    name: "which events",
    question: "Which Stripe events does our webhook handle?",
    from: ["rotate", "webhooks", "keys"],
    answer: "webhooks",
    passage: "checkout.session.completed",
  },
  {
    name: "a number",
    question: "How much does a Team seat cost per month?",
    from: ["price", "onboarding", "webhooks"],
    answer: "price",
    passage: "$15 a person a month",
  },
  {
    name: "in other words",
    question: "Do new engineers get a mentor when they join?",
    from: ["onboarding", "deploy"],
    answer: "onboarding",
    passage: "buddy",
  },
  {
    name: "nothing near",
    question: "What size are the nodes in our Kubernetes cluster?",
    from: ["deploy", "postgres", "price"],
    answer: null,
  },
];

const askConcept = (d: Doc, question: string): AskConcept => ({
  id: d.id,
  title: d.title,
  description: d.description,
  tags: d.tags,
  passages: passagesOf(d.body, question, d.description),
  stale: false,
  verified: false,
});

async function askCase(ask: Ask, c: (typeof ASKS)[number]): Promise<Score[]> {
  const concepts = c.from.map((k) => askConcept(LIB[k] as Doc, c.question));
  const { questions, index } = askQuestions(concepts);
  const e = await ask(askState(c.question, concepts), questions);
  const v = e ? verdictOf(concepts, readAsk(e, concepts.length, index)) : null;
  const want = c.answer ? (LIB[c.answer] as Doc).id : null;
  const out: Score[] = [
    {
      family: "ask",
      case: c.name,
      ok: v !== null && (v.answer?.id ?? null) === want,
      missing: !e,
      seen: e ? `${v?.ranked[0]} ${Math.round(100 * (v?.best ?? 0))}%` : undefined,
    },
  ];
  if (c.passage) {
    out.push({
      family: "ask passage",
      case: c.name,
      ok: !!v?.answer && v.answer.passage.includes(c.passage),
      missing: !e?.answers.passage,
      seen: v?.answer?.passage.slice(0, 60),
    });
  }
  return out;
}

// ---- see also: distinct subjects a reader of one wants next -----------------------------

const brief = (d: Doc) => ({ id: d.id, title: d.title, description: d.description, tags: d.tags });
const ROLLBACK: Doc = {
  id: "platform/rollback-checklist",
  title: "After a rollback",
  description: "What to check and who to tell once a deploy is rolled back.",
  tags: ["deploys"],
  body: "",
};
const ROTATE_AGAIN: Doc = {
  id: "ops/stripe-key-rotation",
  title: "Stripe secret key rotation",
  description: "New secret key in Stripe, set on Convex, redeploy, roll the old key.",
  tags: ["stripe", "secrets"],
  body: "",
};
const SEE_ALSO: { name: string; pair: RelatedPair; related: boolean }[] = [
  {
    name: "deploy and its rollback checklist",
    pair: { a: brief(LIB.deploy as Doc), b: brief(ROLLBACK) },
    related: true,
  },
  {
    // Jev reads catalog records only: the webhooks record names the secret it checks.
    name: "webhooks and the webhook secret's rotation",
    pair: {
      a: {
        ...brief(LIB.webhooks as Doc),
        description:
          "Where Stripe sends events, the signing secret each is checked with, and which we act on.",
      },
      b: {
        id: "billing/rotate-webhook-secret",
        title: "Rotating the Stripe webhook signing secret",
        description:
          "Roll the signing secret on the webhook's page, then set STRIPE_WEBHOOK_SECRET.",
        tags: ["stripe", "secrets", "runbook"],
      },
    },
    related: true,
  },
  {
    name: "price and onboarding",
    pair: { a: brief(LIB.price as Doc), b: brief(LIB.onboarding as Doc) },
    related: false,
  },
  {
    name: "a duplicate",
    pair: { a: brief(LIB.rotate as Doc), b: brief(ROTATE_AGAIN) },
    related: false,
  },
];

async function relatedCase(ask: Ask): Promise<Score[]> {
  const pairs = SEE_ALSO.map((x) => x.pair);
  const e = await ask({ pairs }, relatedQuestions(pairs.length));
  return SEE_ALSO.map((x, i) => ({
    family: "see also",
    case: x.name,
    ok: (e ? yes(e, `related${i}`) >= RELATED : false) === x.related,
    missing: !e?.answers[`related${i}`],
    seen: e ? String(Math.round(100 * yes(e, `related${i}`)) / 100) : undefined,
  }));
}

// ---- shelving: a shelf for a concept with none --------------------------------------------

const SHELVES: ShelfChoice[] = [
  {
    shelf: "billing",
    titles: ["Stripe webhooks", "Team plan price", "Rotating the Stripe secret key"],
  },
  // Up to three titles a shelf, as libro.shelveScreen sends (SHELVE_TITLES).
  {
    shelf: "platform",
    titles: ["Deploying the web app", "Use Postgres for the orders service", "CI on pull requests"],
  },
  { shelf: "people", titles: ["Onboarding a new hire", "Parental leave"] },
];
const UNSHELVED: { name: string; concept: Doc; shelf: string | null }[] = [
  {
    name: "a billing page",
    concept: {
      id: "stripe-customer-portal",
      title: "Stripe customer portal",
      description: "Customers change their card and cancel from Stripe's hosted portal.",
      tags: ["stripe"],
      body: "",
    },
    shelf: "billing",
  },
  {
    name: "an infrastructure note",
    concept: {
      id: "ci-cache",
      title: "CI build cache",
      description: "The CI runs keep the pnpm store between builds to deploy faster.",
      tags: ["ci"],
      body: "",
    },
    shelf: "platform",
  },
  {
    name: "fits none",
    concept: {
      id: "glossary",
      title: "Glossary of the company's terms",
      description: "What the words we use across every team mean.",
      tags: [],
      body: "",
    },
    shelf: null,
  },
];

async function shelveCase(ask: Ask): Promise<Score[]> {
  const concepts = UNSHELVED.map((u) => brief(u.concept));
  const e = await ask({ concepts }, shelveQuestions(concepts.length, SHELVES));
  const picks = e
    ? shelvePicks(
        e,
        concepts.map((c) => c.id),
        SHELVES,
      )
    : [];
  return UNSHELVED.map((u, i) => ({
    family: "shelving",
    case: u.name,
    ok: !!e && (picks.find((p) => p.id === u.concept.id)?.shelf ?? null) === u.shelf,
    missing: !e?.answers[`shelf${i}`],
    seen: JSON.stringify(
      (e?.answers[`shelf${i}`] as { probabilities?: unknown } | undefined)?.probabilities,
    ),
  }));
}

// ---- coverage: does the newer say all the older does --------------------------------------

const COVERAGE: { name: string; pair: CoveragePair; covered: boolean }[] = [
  {
    name: "the newer says it all",
    pair: {
      older: "ops/stripe-key-rotation",
      newer: "billing/rotate-stripe-key",
      parts: [
        "New secret key in Stripe, set on Convex, redeploy, roll the old key.",
        "Create a new secret key in Stripe and set it as STRIPE_SECRET_KEY on Convex.",
        "Redeploy, then roll the old key in Stripe.",
      ],
      newerText: {
        title: (LIB.rotate as Doc).title,
        description: (LIB.rotate as Doc).description,
        body: (LIB.rotate as Doc).body,
      },
    },
    covered: true,
  },
  {
    name: "the older has one more fact",
    pair: {
      older: "ops/stripe-key-rotation",
      newer: "billing/rotate-stripe-key",
      parts: [
        "Create a new secret key in Stripe and set it as STRIPE_SECRET_KEY on Convex.",
        "Redeploy, then roll the old key in Stripe.",
        "Tell the finance team in #billing once the old key is rolled.",
      ],
      newerText: {
        title: (LIB.rotate as Doc).title,
        description: (LIB.rotate as Doc).description,
        body: (LIB.rotate as Doc).body,
      },
    },
    covered: false,
  },
];

async function coverageCase(ask: Ask): Promise<Score[]> {
  const pairs = COVERAGE.map((c) => c.pair);
  const counts = pairs.map((p) => p.parts.length);
  const e = await ask(coverageState(pairs), coverageQuestions(counts));
  const least = e ? coveredOf(e, counts) : [];
  return COVERAGE.map((c, i) => ({
    family: "coverage",
    case: c.name,
    ok: !!e && (least[i] ?? 0) >= SURE_COVERED === c.covered,
    missing: !e,
  }));
}

// ---- the librarian's desk: what a question asks of Libro ---------------------------------

const DESK: Candidates = {
  members: [
    { userId: "u-maya", name: "Maya Chen" },
    { userId: "u-ravi", name: "Ravi Patel" },
    { userId: "u-lena", name: "Lena Novak" },
  ],
  agents: ["Claude Code", "Codex"],
  folders: [
    { path: "platform", about: "Deploys, CI, and the servers", titles: ["Deploying the web app"] },
    { path: "billing", about: "Stripe, prices, and invoices", titles: ["Team plan price"] },
    { path: "people", about: "Hiring and onboarding", titles: ["Onboarding a new hire"] },
    { path: "platform/runbooks", titles: ["Rolling back a deploy"] },
  ],
  concepts: [],
};
const DESK_DOCS: Doc[] = [
  {
    id: "platform/runbooks/rollback",
    title: "Rolling back a deploy",
    description:
      "Put the previous release back when a deploy goes wrong: the rollback command, then check the logs.",
    tags: ["deploys"],
    body: "",
  },
  {
    id: "billing/rotate-stripe-key",
    title: "Rotating the Stripe secret key",
    description: "New secret key in Stripe, set on Convex, redeploy, roll the old key.",
    tags: ["stripe", "secrets"],
    body: "",
  },
  {
    id: "billing/team-price",
    title: "Team plan price",
    description: "Team costs $15 a person a month, billed monthly.",
    tags: ["pricing"],
    body: "",
  },
  {
    id: "people/onboarding",
    title: "Onboarding a new hire",
    description: "A new engineer gets a laptop, accounts, and a buddy for their first month.",
    tags: ["hiring"],
    body: "",
  },
];

/** What a case expects Libro to understand: the intent, and the fills it names (null: none). */
type Expect = {
  intent: Intent;
  person?: string | "me" | "other" | null;
  agent?: string;
  when?: string | null;
  shelf?: string;
  type?: string;
  group?: string;
  target?: string;
  shelfFor?: string;
};

export const DESK_CASES: { name: string; question: string; want: Expect }[] = [
  {
    name: "needs: approvals",
    question: "What needs my approval?",
    want: { intent: "needs", group: "approve" },
  },
  {
    name: "needs: duplicates",
    question: "Are there duplicate concepts I should merge?",
    want: { intent: "needs", group: "merges" },
  },
  {
    name: "needs: past review (stale, not changed)",
    question: "Which concepts are past their review date?",
    want: { intent: "needs", group: "stale" },
  },
  {
    name: "needs: unanswered questions",
    question: "What have agents asked that nothing in the library answers?",
    want: { intent: "needs", group: "unanswered" },
  },
  {
    name: "changed: a person, last week",
    question: "What did Maya change last week?",
    want: { intent: "changed", person: "Maya Chen", when: "last_week" },
  },
  {
    name: "changed: a folder, today",
    question: "What changed in billing today?",
    want: { intent: "changed", shelf: "billing", when: "today" },
  },
  {
    name: "changed: an agent, this week",
    question: "Show me what Codex wrote this week",
    want: { intent: "changed", agent: "Codex", when: "this_week" },
  },
  {
    name: "changed: decisions, this month",
    question: "Which decisions were recorded this month?",
    want: { intent: "changed", type: "Decision", when: "this_month" },
  },
  {
    name: "changed: me, yesterday",
    question: "What did I edit yesterday?",
    want: { intent: "changed", person: "me", when: "yesterday" },
  },
  {
    name: "changed: notes by a person, last week",
    question: "Which notes did Lena add last week?",
    want: { intent: "changed", person: "Lena Novak", type: "Note", when: "last_week" },
  },
  {
    name: "changed: an agent, today",
    question: "What did Claude Code change today?",
    want: { intent: "changed", agent: "Claude Code", when: "today" },
  },
  {
    name: "changed: no time given",
    question: "What has Ravi written?",
    want: { intent: "changed", person: "Ravi Patel", when: null },
  },
  {
    name: "changed: lately",
    question: "What has changed in the library lately?",
    want: { intent: "changed", when: "last_30_days" },
  },
  {
    name: "changed: a person not in the library",
    question: "What did Tom Becker change last week?",
    want: { intent: "changed", person: "other" },
  },
  {
    name: "where: a concept (where, not content)",
    question: "Where is the rollback runbook?",
    want: { intent: "where", target: "platform/runbooks/rollback" },
  },
  {
    name: "where: a folder",
    question: "Where do we keep the notes about hiring?",
    want: { intent: "where", target: "people" },
  },
  {
    name: "shelf for: CI",
    question: "Which shelf should a note about our CI build cache go on?",
    want: { intent: "shelf_for", shelfFor: "platform" },
  },
  {
    name: "shelf for: refunds",
    question: "Where should I file a page about our refund policy?",
    want: { intent: "shelf_for", shelfFor: "billing" },
  },
  {
    name: "stats: the library",
    question: "How many concepts does the library hold?",
    want: { intent: "stats" },
  },
  {
    name: "stats: a folder",
    question: "Give me the numbers for the platform folder",
    want: { intent: "stats", shelf: "platform" },
  },
  {
    name: "who: a concept",
    question: "Who wrote the Stripe key rotation runbook?",
    want: { intent: "who", target: "billing/rotate-stripe-key" },
  },
  {
    name: "who: a folder",
    question: "Who has been writing in the billing folder?",
    want: { intent: "who", target: "billing" },
  },
  {
    name: "content: how, not where",
    question: "How do we roll back a bad deploy?",
    want: { intent: "content" },
  },
  {
    name: "content: a number",
    question: "How much does a Team seat cost per month?",
    want: { intent: "content" },
  },
  {
    name: "content: on call, not who wrote",
    question: "Who is on call this weekend?",
    want: { intent: "content" },
  },
  { name: "decline: a poem", question: "Write me a poem about cats", want: { intent: "none" } },
  {
    name: "decline: the weather",
    question: "What will the weather be in Paris tomorrow?",
    want: { intent: "none" },
  },
];

/**
 * Held out: written after the desk's questions were tuned on DESK_CASES,
 * in other words, and never tuned on. Scored as their own family.
 */
export const DESK_HELD_OUT: { name: string; question: string; want: Expect }[] = [
  {
    name: "needs: outdated, to retire",
    question: "Is anything in here obsolete enough that we should retire it?",
    want: { intent: "needs", group: "retire" },
  },
  {
    name: "changed: an agent, a folder",
    question: "List the edits Claude Code made under platform since Monday",
    want: { intent: "changed", agent: "Claude Code", shelf: "platform", when: "this_week" },
  },
  {
    name: "changed: a member, recently",
    question: "Has Lena touched anything recently?",
    want: { intent: "changed", person: "Lena Novak", when: "last_30_days" },
  },
  {
    name: "where: a concept in other words",
    question: "I can't find the page on how a new starter gets set up, where does it live?",
    want: { intent: "where", target: "people/onboarding" },
  },
  {
    name: "shelf for: invoices",
    question: "I'm writing up how we send invoices to customers. Which folder does that belong in?",
    want: { intent: "shelf_for", shelfFor: "billing" },
  },
  {
    name: "stats: decisions",
    question: "How many decisions have we got recorded so far?",
    want: { intent: "stats", type: "Decision" },
  },
  {
    name: "content: a price, not a count",
    question: "What do we charge for one seat on the Team plan?",
    want: { intent: "content" },
  },
  {
    name: "decline: a recipe",
    question: "Give me a good recipe for banana bread",
    want: { intent: "none" },
  },
];

/**
 * A larger library, nested like the demo's: top folders with subfolders,
 * a "Start here" page that says where things are (so a concept could
 * answer "where" too), and word hits from several folders.
 */
const NESTED: Candidates = {
  members: [
    { userId: "u-ana", name: "Ana Ruiz" },
    { userId: "u-sam", name: "Sam Okafor" },
  ],
  agents: ["Claude Code", "Cursor"],
  folders: [
    {
      path: "api",
      about: "The public API: versions, auth, limits",
      titles: ["Lists page with a cursor"],
    },
    { path: "billing", about: "Plans, Stripe, invoices", titles: [] },
    { path: "decisions", about: "Decisions, one a page", titles: [] },
    { path: "deploys", about: "Releasing and rolling back", titles: ["Merging to main deploys"] },
    { path: "oncall", about: "The rota, incidents, runbooks", titles: ["One engineer a week"] },
    { path: "product", titles: [] },
    { path: "deploys/runbooks", titles: ["Undoing a bad release"] },
    { path: "oncall/runbooks", titles: ["Moving traffic to another region"] },
    { path: "billing/stripe", titles: ["Stripe webhooks are the source of truth"] },
  ],
  concepts: [],
};
const nestedDoc = (id: string, title: string, description: string): Doc => ({
  id,
  title,
  description,
  tags: [],
  body: "",
});
const NESTED_DOCS: Doc[] = [
  nestedDoc(
    "welcome",
    "Start here: how this library is organized",
    "The top folders and what goes in each: runbooks sit under deploys and oncall, Stripe under billing.",
  ),
  nestedDoc(
    "deploys/runbooks/undo-release",
    "Undoing a bad release",
    "Redeploy the previous tag, then watch errors for ten minutes.",
  ),
  nestedDoc("deploys/merge-to-main", "Merging to main deploys", "Every merge ships to production."),
  nestedDoc(
    "oncall/runbooks/region-move",
    "Moving traffic to another region",
    "A manual, 30-minute runbook: drain, switch DNS, verify.",
  ),
  nestedDoc("oncall/rota", "One engineer a week", "On call runs Monday to Monday."),
  nestedDoc(
    "billing/stripe/webhooks",
    "Stripe webhooks are the source of truth",
    "Plans change when the webhook says so.",
  ),
  nestedDoc("api/pagination", "Lists page with a cursor", "At most 100 items a page."),
  nestedDoc("decisions/postgres", "We use Postgres", "One database for everything."),
];

/** Cases on the nested library, written after the seven demo questions were probed, in other words. */
export const NESTED_CASES: { name: string; question: string; want: Expect }[] = [
  {
    name: "where: a runbook, though a concept could say how",
    question: "where can I find the runbook for moving traffic to another region?",
    want: { intent: "where", target: "oncall/runbooks/region-move" },
  },
  {
    name: "where: a subfolder",
    question: "which folder are our Stripe notes in?",
    want: { intent: "where", target: "billing/stripe" },
  },
  {
    name: "shelf for: a nested library",
    question: "where would a page on rate limits for the public API belong?",
    want: { intent: "shelf_for", shelfFor: "api" },
  },
  {
    name: "stats: who wrote the most",
    question: "who has edited the most concepts this week?",
    want: { intent: "stats", when: "this_week" },
  },
  {
    name: "changed: a folder, since Monday",
    question: "anything new in deploys since Monday?",
    want: { intent: "changed", shelf: "deploys", when: "this_week" },
  },
  {
    name: "content: how, beside a runbook",
    question: "what are the steps to undo a bad release?",
    want: { intent: "content" },
  },
];

/** Whether what Libro understood is what the case expects, and what it understood, in short. Pure. */
export function deskScore(u: Understanding, intent: Intent, want: Expect) {
  const person =
    u.person === undefined ? null : typeof u.person === "string" ? u.person : u.person.name;
  const target = u.target ? (u.target.kind === "concept" ? u.target.id : u.target.path) : undefined;
  const checks: [unknown, unknown][] = [[intent, want.intent]];
  if (want.person !== undefined) checks.push([person, want.person]);
  if (want.agent !== undefined) checks.push([u.agent, want.agent]);
  if (want.when !== undefined) checks.push([u.when ?? null, want.when]);
  if (want.shelf !== undefined) checks.push([u.shelf, want.shelf]);
  if (want.type !== undefined) checks.push([u.type, want.type]);
  if (want.group !== undefined) checks.push([u.group, want.group]);
  if (want.target !== undefined) checks.push([target, want.target]);
  if (want.shelfFor !== undefined) checks.push([u.shelfFor?.path, want.shelfFor]);
  const seen = [
    `${intent} (report ${u.intent.key} ${Math.round(100 * u.intent.p)}%) lib ${Math.round(100 * u.library)}% ans ${Math.round(100 * u.answerable)}%`,
    person && `person ${person}`,
    u.agent && `agent ${u.agent}`,
    u.when && `when ${u.when}`,
    u.shelf && `shelf ${u.shelf}`,
    u.type && `type ${u.type}`,
    u.group && `group ${u.group}`,
    target && `target ${target}`,
    u.shelfFor && `shelf_for ${u.shelfFor.path}`,
  ]
    .filter(Boolean)
    .join(", ");
  return { ok: checks.every(([a, b]) => a === b), seen };
}

/** One question at the desk: every question of a real ask (ask.ts askAll), in one request. */
async function deskCase(
  ask: Ask,
  c: (typeof DESK_CASES)[number],
  family = "librarian",
  fixture: { desk: Candidates; docs: Doc[] } = { desk: DESK, docs: DESK_DOCS },
): Promise<Score> {
  const concepts = fixture.docs.map((d) => askConcept(d, c.question));
  const librarian: Candidates = {
    ...fixture.desk,
    concepts: concepts.map(({ id, title, description }) => ({ id, title, description })),
  };
  const { state, questions, index } = askAll({
    question: c.question,
    candidates: concepts,
    librarian,
  });
  const e = await ask(state, questions);
  if (!e) return { family, case: c.name, ok: false, missing: true };
  const v = verdictOf(concepts, readAsk(e, concepts.length, index));
  const u = understand(e, librarian);
  const { intent } = decide(u, v.best, MAYBE);
  return { family, case: c.name, ...deskScore(u, intent, c.want), missing: false };
}

/** Every case, or only the librarian's desk (`desk`), for tuning it without the rest. */
export async function judgeAll(ask: Ask, only?: "desk"): Promise<Score[]> {
  const scores: Score[] = [];
  if (only !== "desk") {
    for (const c of CATALOG) scores.push(...(await catalogCase(ask, c)));
    scores.push(...(await sameCase(ask)));
    scores.push(...(await datesCase(ask)));
    for (const d of DRAFTS) scores.push(...(await draftCase(ask, d)));
    scores.push(...(await tagsCase(ask)));
    scores.push(...(await watchCase(ask)));
    for (const c of ASKS) scores.push(...(await askCase(ask, c)));
    scores.push(...(await relatedCase(ask)));
    scores.push(...(await shelveCase(ask)));
    scores.push(...(await coverageCase(ask)));
  }
  for (const c of DESK_CASES) scores.push(await deskCase(ask, c));
  for (const c of DESK_HELD_OUT) scores.push(await deskCase(ask, c, "librarian: held out"));
  const nested = { desk: NESTED, docs: NESTED_DOCS };
  for (const c of NESTED_CASES) {
    scores.push(await deskCase(ask, c, "librarian: nested library", nested));
  }
  return scores;
}

/** Right answers per family, and in all. */
export function tally(scores: Score[]) {
  const families: Record<string, { right: number; of: number; unanswered: number }> = {};
  for (const s of scores) {
    const f = families[s.family] ?? { right: 0, of: 0, unanswered: 0 };
    families[s.family] = f;
    f.of += 1;
    if (s.ok) f.right += 1;
    if (s.missing) f.unanswered += 1;
  }
  const right = scores.filter((s) => s.ok).length;
  return {
    right,
    of: scores.length,
    share: Math.round((100 * right) / Math.max(1, scores.length)),
    families,
    // Which cases it got wrong, by family and case: where to look first.
    wrong: scores
      .filter((s) => !s.ok)
      .map((s) => `${s.family}: ${s.case}${s.seen ? ` (${s.seen})` : ""}`),
  };
}
