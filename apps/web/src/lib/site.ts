export const site = {
  name: "librocat",
  tagline: "The Open-Source Shared Knowledge Base for AI Agents",
  description:
    "One knowledge base every AI agent shares over MCP, managed by Libro, an AI librarian (and a cat): an LLM wiki in Google's Open Knowledge Format, cataloged, cross-referenced, and kept current with library and information science. librocat is free to start at librocat.com/mcp. Open source (Apache-2.0): self-host it with one command, no Docker.",
  // The landing page's meta description: what a search result shows, in
  // the 160 characters it shows. `description` stays the long one.
  summary:
    "Memory that lives outside your agents. Switch agents and keep your context, keep your team in sync, and let an AI librarian flag what's gone stale.",
  // Any other agent, every one on this computer at once (add-mcp, a
  // third-party helper): the four coding agents each have their own way.
  install: "npx add-mcp https://librocat.com/mcp --name librocat -g",
  // The public repository: this monorepo.
  repo: "https://github.com/laughinghermit/librocat",
  // GitHub Releases is the public changelog; a page here would only copy it.
  changelog: "https://github.com/laughinghermit/librocat/releases",
  contact: "support@librocat.com",
  // The legal entity that operates librocat and appears on Terms, Privacy,
  // invoices, and Stripe. The product is librocat; the company stays behind it.
  company: "Laughing Hermit, Inc.",
  jurisdiction: "the State of Delaware, USA",
  // The date at the top of Terms, Privacy, Security, and Disclaimer. Change it
  // whenever one of them changes.
  legalUpdated: "December 2, 2026",
  productLine: "librocat is a Laughing Hermit, Inc. product.",
  // The one-line footer/disclaimer truth: what this is at its core.
  atItsCore:
    "At its core, librocat is a library and information science tool for organizing knowledge for AI agents. It stores, catalogs, and retrieves what you put in it. It does not make decisions and is not responsible for the content of your concepts or for actions your agents take. Export or delete your data anytime.",
};

/** librocat.com's MCP endpoint. A self-hosted librocat has its own. */
export const MCP_URL = "https://librocat.com/mcp";

/** A URL as one shell word: zsh reads a second library's `?library=` as a pattern, so it's quoted. */
export const shellWord = (url: string) => (url.includes("?") ? `"${url}"` : url);

/**
 * The Agent Skills as files (vercel-labs/skills), for an agent whose host
 * doesn't load them from the MCP server.
 */
export const SKILLS_COMMAND = "npx skills add laughinghermit/librocat -g";

// Connect, the hero, and the README, in three parts: the four coding agents
// (each adds the MCP server its own native way), the desktop agents that work on
// your computer (Claude Desktop, the ChatGPT app, Grok Bot: the address as a
// connector), and every agent at once with a package manager. The server
// serves librocat's Agent Skills itself (the MCP Skills extension): Claude,
// Claude Code, and VS Code load them with the connection; other agents get
// the tools and the instructions, and can add the skills as files.

/** The standards librocat installs with: Connect links each where it names it. */
export const STANDARDS = {
  MCP: "https://modelcontextprotocol.io",
  "Agent Skills": "https://agentskills.io",
} as const;

/**
 * One coding agent's way in, the agent's own (no third-party helper):
 * - `command`: a shell command (Claude Code, Codex, Grok Build).
 * - `config`: the entry to paste into its config file (Copilot).
 * - `alt`: another way, shown on Connect only (Grok Build's desktop app,
 *   which reads its own config file).
 * - `skills`: the command that adds the skills as files, for an agent that
 *   doesn't load them from the MCP server; absent, they come with the server.
 */
export type CodingAgent = {
  agent: string;
  method: "Claude Code" | "Codex" | "Grok Build" | "GitHub Copilot";
  where: string;
  command?: string;
  config?: { file: string; json: string };
  alt?: { where: string; config: { file: string; json: string } };
  skills?: string;
};

/** What each agent says about the skills: a line each. */
export const skillsLines = {
  bundled: "The skills come with the server: nothing else to install.",
  separate: (agent: string) =>
    `Then add the skills: ${agent} doesn't load them from MCP servers yet, so they go in as files.`,
};

/**
 * The four coding agents librocat focuses on, where the paying teams are:
 * every 2026 survey puts them far ahead of the rest (Stack Overflow's:
 * Claude Code 65.5%, GitHub Copilot 58.7%, Codex 29.5%, Cursor 25.5%, then
 * 16%; Cursor is now Grok Build). Each adds the MCP server at `url`
 * (librocat.com's, or a self-hosted librocat's own) its own documented way
 * (checked 2026-12-01):
 * - Claude Code, Codex, and Grok Build: their own CLI (`claude mcp add`,
 *   `codex mcp add`, `grok mcp add --transport http`,
 *   docs.grok.com/build/features/mcp-servers). Grok Build's desktop app
 *   (the Agents Window) reads `~/.cursor/mcp.json` instead
 *   (docs.grok.com/build/agents-window/mcp), Connect's alternative.
 * - Copilot in VS Code: the entry in Copilot's own user file,
 *   `~/.copilot/mcp-config.json`
 *   (code.visualstudio.com/docs/agents/reference/mcp-configuration).
 * Codex and Grok Build don't load skills from MCP yet, so they add them as
 * files too. In the order the hero names the labs: Claude's, ChatGPT's,
 * Grok's, then GitHub's.
 */
export function codingAgents(url: string = MCP_URL): CodingAgent[] {
  const at = shellWord(url);
  return [
    {
      agent: "Claude Code",
      method: "Claude Code",
      where: "In a terminal:",
      command: `claude mcp add --transport http --scope user librocat ${at}`,
    },
    {
      agent: "Codex",
      method: "Codex",
      where: "In a terminal:",
      command: `codex mcp add librocat --url ${at}`,
      skills: SKILLS_COMMAND,
    },
    {
      agent: "Grok Build",
      method: "Grok Build",
      where: "In a terminal:",
      command: `grok mcp add --transport http librocat ${at}`,
      alt: {
        where: "Or in the Grok Build desktop app, add this to ~/.cursor/mcp.json:",
        config: {
          file: "~/.cursor/mcp.json",
          json: JSON.stringify({ mcpServers: { librocat: { url } } }),
        },
      },
      skills: SKILLS_COMMAND,
    },
    {
      agent: "GitHub Copilot",
      method: "GitHub Copilot",
      where: "Add this to ~/.copilot/mcp-config.json:",
      config: {
        file: "~/.copilot/mcp-config.json",
        json: JSON.stringify({ mcpServers: { librocat: { type: "http", url } } }),
      },
    },
  ];
}

/**
 * Connect's choices, one thing to copy each (connect-panel.tsx): the four
 * coding agents' own command or config entry, as `codingAgents` has them,
 * and any other agent that uses MCP, with the entry most of them take in
 * their MCP config (the address is in its line). `skills`: the command
 * that adds the skills as files, where the agent doesn't load them from
 * the server.
 */
export function connectChoices(url: string = MCP_URL) {
  const coding = codingAgents(url).map((c) => ({
    agent: c.agent as string,
    method: c.method as CodingAgent["method"] | "mcp",
    where: c.where,
    copy: c.command ?? c.config?.json ?? url,
    command: c.command !== undefined,
    skills: c.skills,
  }));
  return [
    ...coding,
    {
      agent: "Any other agent",
      method: "mcp" as const,
      where: `Any agent that uses MCP: add the server at ${url}. Most take this in their MCP config:`,
      copy: JSON.stringify({ mcpServers: { librocat: { type: "http", url } } }),
      command: false,
      skills: undefined,
    },
  ];
}

/** How each package manager runs a package without installing it. */
export const runners = { npm: "npx", pnpm: "pnpm dlx", yarn: "yarn dlx", bun: "bunx" } as const;

/**
 * Any other agent, all at once, one entry per package manager (never the
 * lead for the four above, which each have their own way): add-mcp
 * (neon-solutions/add-mcp) writes the server at `url` into every agent it
 * finds, then skills (vercel-labs/skills) adds the skills as files, for the
 * agents that don't load them from the server.
 */
export function everyAgentCommands(url: string = MCP_URL) {
  return Object.entries(runners).map(([pm, run]) => ({
    pm,
    mcp: `${run} add-mcp ${shellWord(url)} --name librocat -g`,
    skills: `${run} skills add laughinghermit/librocat -g`,
  }));
}

/**
 * The desktop agents that work on your computer, each its own app: each
 * takes the MCP address as a connector (checked 2026-10-22):
 * - Claude Desktop and Cowork: Customize › Connectors › Add custom
 *   connector; Claude loads the server's skills with it.
 * - ChatGPT's desktop app: Settings › MCP servers › Add server
 *   (learn.chatgpt.com/docs/extend/mcp).
 * - Grok Bot (xAI's desktop app): ask it to add the address as an MCP server.
 * Where the app doesn't load skills from MCP, `npx skills add` adds them.
 */
export const desktopAgents = [
  {
    agent: "Claude Desktop",
    where:
      "In Claude Desktop or Cowork: Customize › Connectors › + Add › Add custom connector, then this address:",
    skills: "Claude loads librocat's skills with the connector.",
    method: "Claude Desktop",
  },
  {
    agent: "ChatGPT Desktop",
    where: "In the ChatGPT desktop app: Settings › MCP servers › Add server, then this address:",
    skills: `The skills arrive with the connection where the app supports it; otherwise, ${SKILLS_COMMAND} adds them.`,
    method: "ChatGPT Desktop",
  },
  {
    agent: "Grok Bot",
    where: "Ask Grok Bot to add this address as an MCP server:",
    skills: `The skills arrive with the connection where the app supports it; otherwise, ${SKILLS_COMMAND} adds them.`,
    method: "Grok Bot",
  },
] as const;

// Self-hosting: one command, ./librocat, from a clone of the repository.
export const SELF_HOSTING_URL = `${site.repo}/blob/main/SELF_HOSTING.md`;

export type Interval = "monthly" | "annual";

/**
 * Price per month for each billing interval, in dollars. Annual bills once a
 * year. `perSeat`: the price is per person (Team), not per library.
 */
export type PlanPrice = { monthly: number; annual: number; perSeat?: boolean };

export type Plan = {
  id: string;
  name: string;
  /** A per-interval price for paid plans; a label ("$0", "Custom") otherwise. */
  price: PlanPrice | string;
  cadence: string;
  best: string;
  features: string[];
  cta: string;
  highlighted?: boolean;
  /** Where the CTA goes when it is not Stripe Checkout (Enterprise: email). */
  href?: string;
};

// Pricing. Checkout runs through Stripe (docs/cloud.md). Quotas are stated in
// concepts, not bytes — a concept is the unit users think in. Concepts and
// index credits mirror CONCEPT_QUOTAS, INDEX_CREDITS, and
// INDEX_CREDIT_OVERAGE_CENTS in convex/model.ts. Pay-as-you-go bills credits:
// a concept cataloged spends one, and so does a read of about three pages of
// a file a person adds (convex/fileCatalog.ts; files use at most half).
export const indexOveragePrice = "$0.01 a credit";

/** What credits buy, said the same way on Billing and the pricing grid. */
export const creditsLine = "Libro's credits";

/** Pay-as-you-go's monthly cap, in whole dollars: mirrors PAY_AS_YOU_GO_CAP_CENTS in convex/model.ts. */
export const PAYG_CAP_DOLLARS = { min: 1, max: 1_000 } as const;

// The risk reversal, stated once under the pricing grid and in Billing.
export const riskReversal =
  "Export or delete everything, anytime. Cancel whenever. Your library stays yours.";

// The plans' two units, said once under the pricing grid: what a concept is
// (README "concepts"), what an index credit buys (convex/model.ts
// INDEX_CREDITS), and that pay-as-you-go is opt-in and capped.
export const unitsNote =
  "A concept is one thing your agents save, like a note or a decision. Libro's credits pay for its work: one credit catalogs a concept that's missing a description or tags, or reads about three pages of a file you add (files use at most half your credits). Pay-as-you-go beyond your plan's credits stays off until you turn it on, and stops at a monthly cap you set.";

// Prices and tax, stated under the pricing grid and in Billing. Checkout sells
// through Stripe's Managed Payments, where Link is the merchant of record and
// adds the tax (convex/stripe.ts).
export const taxNote =
  "Prices are in US dollars. Sales tax or VAT is added at checkout where it applies.";

// The two paid prices, per month, for each interval. Annual is billed once a
// year (12 × the monthly-equivalent) and saves two months. Stripe holds one
// price object per plan per interval (docs/cloud.md); Team's is per seat, and
// the subscription's quantity is the seats (convex/stripe.ts).
export const PRICES = {
  individual: { monthly: 12, annual: 10 },
  team: { monthly: 15, annual: 12.5, perSeat: true },
} as const satisfies Record<string, PlanPrice>;

/** Team's seats: mirrors MIN_TEAM_SEATS and MAX_TEAM_SEATS in convex/model.ts. */
export const MIN_TEAM_SEATS = 3;
export const MAX_TEAM_SEATS = 100;

/** The Free libraries one person may own: mirrors FREE_LIBRARIES in convex/model.ts. */
export const FREE_LIBRARIES = 1;

/** The libraries one Team covers, on one bill: mirrors TEAM_LIBRARIES in convex/teamCover.ts. */
export const TEAM_LIBRARIES = 10;

/** Dollars, with cents only when there are some: "$12", "$12.50". */
const dollars = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Cents as dollars, the same way: "$10", "$3.12" (pay-as-you-go's spend and cap). */
export const usd = (cents: number) => dollars(cents / 100);

/** "$12" for a monthly-billed plan, "$10" (per month) for an annual one. */
export const priceLabel = (p: PlanPrice, interval: Interval) => dollars(p[interval]);
/** The yearly charge and the saving, for the annual interval: per library, or per person on Team. */
export const annualNote = (p: PlanPrice) =>
  `${dollars(p.annual * 12)} a year, ${p.perSeat ? "per person" : "per library"}`;

export const plans: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    cadence: "no card needed",
    best: "Try it on your own.",
    features: [
      "1 person, 1 library",
      "1,000 concepts",
      "100 MB of documents and pictures, 50 MB a file",
      "Libro reviews weekly while your agents write",
      "200 of Libro's credits a month, for concepts and your files",
    ],
    cta: "Start free",
    href: "/sign-up",
  },
  {
    id: "individual",
    name: "Individual",
    price: PRICES.individual,
    // Each library carries its own plan (convex/membership.ts).
    cadence: "per library, billed monthly",
    best: "One person, every agent.",
    features: [
      "1 person, 1 library",
      "5,000 concepts",
      "5 GB of documents and pictures, 200 MB a file",
      "Save a link, and watch the pages you cite",
      "500 of Libro's credits a month, then $0.01 each if you turn it on",
    ],
    cta: "Start Individual",
  },
  {
    id: "team",
    name: "Team",
    price: PRICES.team,
    cadence: "per person, billed monthly",
    best: "Every library you own, on one bill.",
    features: [
      // One Team covers its owner's libraries, which share its limits (convex/teamCover.ts).
      `${MIN_TEAM_SEATS} or more people, up to ${TEAM_LIBRARIES} libraries`,
      "Admins, Editors, and Readers: who can change the library",
      // Approve changes is on every plan (convex/changes.ts): said so, so it doesn't read as Team's.
      "Admins approve agents' changes before they're shared (on every plan)",
      "15,000 concepts",
      "25 GB of documents and pictures, 200 MB a file",
      "Save a link, and watch the pages you cite",
      "2,500 of Libro's credits a month, then $0.01 each if you turn it on",
    ],
    cta: "Start Team",
    highlighted: true,
  },
];

/** Enterprise is a conversation, not a card: one line under the grid. */
export const enterprise = {
  line: "Need SSO, custom limits, or a security review?",
  cta: "Talk to us",
  href: "mailto:support@librocat.com",
};

/** Every ceiling, for whoever wants the fine print (docs/cloud.md). */
export const LIMITS_URL = `${site.repo}/blob/main/docs/cloud.md#plans-and-quota`;

/** Connect's header and cards, said once for the page and its loading state. */
export const connectPage = {
  description:
    "Install librocat once. The first time your agent uses it, your browser opens to sign in and pick its library. No keys to copy.",
  coding: {
    title: "Coding agents",
    description: "Each one adds librocat's MCP server its own way.",
  },
  desktop: {
    title: "Desktop agents",
    description: "Each one takes librocat's address as a connector in its desktop app.",
  },
  everyAgent: {
    title: "Any other agent",
    description:
      "Every agent on this computer at once, with your package manager: MCP + Agent Skills.",
    // Each standard named here links to its site (STANDARDS).
    mcp: "The MCP server, in every agent it finds:",
    skills:
      "Then the Agent Skills as files, for agents that don't load them from the server (Claude, Claude Code, and VS Code do):",
  },
  // The one address every agent takes (the public Connect's first section; the dashboard's
  // Any other agent).
  oneLine: "Add this address as an MCP server in any agent.",
  // Connect's step 2: what happens the first time (the same words as `description`).
  signIn: "The first time your agent uses it, your browser opens to sign in and pick its library.",
  // The dashboard's connect panel (connect-panel.tsx): one line under its title.
  panel:
    "Install it in your agent like this. The first time it uses librocat, your browser opens to sign in.",
} as const;

/**
 * Settings' four parts, each its own page so links from Stripe and the
 * emails keep working (`/dashboard/billing` is Checkout's return URL): the
 * library, its people and their agents, its plan, and your account.
 */
export const settingsNav = [
  { href: "/dashboard/settings", label: "Library" },
  { href: "/dashboard/settings/team", label: "Team" },
  { href: "/dashboard/billing", label: "Billing" },
  { href: "/dashboard/account", label: "Account" },
];
