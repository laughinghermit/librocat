import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/brand";
import { ButtonLink } from "@/components/button-link";
import { CodingTabs } from "@/components/connect-cards";
import { CopyField } from "@/components/copy-button";
import { PlanCards } from "@/components/plan-cards";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { comingSoon } from "@/lib/coming-soon";
import {
  LIMITS_URL,
  MCP_URL,
  MIN_TEAM_SEATS,
  PRICES,
  riskReversal,
  SELF_HOSTING_URL,
  site,
  taxNote,
  unitsNote,
} from "@/lib/site";
import { link } from "@/lib/utils";

// A picture of the product keeping a promise: a dashboard screen from the
// demo library (scripts/landing-shots.ts, `pnpm run shots`), at its 1x size.
type Shot = { src: string; width: number; height: number; alt: string };

// The three promises, in the order the hero names them, each with what
// librocat does to keep it, and the screen that shows it. `mcp`: shows the
// one address every agent takes.
const PROMISES: { title: string; body: string; mcp?: boolean; shot: Shot }[] = [
  {
    title: "Same for everyone",
    shot: {
      src: "/landing/team.webp",
      width: 640,
      height: 401,
      alt: "librocat's Home screen: four teammates, each with their own agents, such as Claude Code, Cursor, Codex, and GitHub Copilot, sharing one library.",
    },
    body: "On the Team plan, each teammate connects their own agent to the same library, in any mix of apps, and every agent finds what the others saved. Everyone signs in as themselves, as an Admin, an Editor, or a Reader. On every plan, Admins can approve agents' changes before they're shared.",
  },
  {
    title: "Switch freely",
    mcp: true,
    shot: {
      src: "/landing/agents.webp",
      width: 640,
      height: 652,
      alt: "librocat's Connect screen: the agents connected to one library, in different apps, such as Claude Code, Cursor, ChatGPT, and Codex, by different teammates.",
    },
    body: "librocat is one MCP address, and any agent that speaks MCP takes it: Claude Code, Codex, Cursor, Copilot, and desktop agents like Claude Desktop and the ChatGPT app. Change apps, connect the new one, and it reads the same library. Each agent signs in once in your browser. No API keys.",
  },
  {
    title: "Always current",
    shot: {
      src: "/landing/changes.webp",
      width: 640,
      height: 593,
      alt: "A change request in librocat: a teammate's Codex agent asks to update the concept on rolling back a bad release, and an Admin approves or rejects it.",
    },
    body: "Libro, our AI librarian, catalogs what your agents save and reads the files you add. It flags duplicates, answers past their review date, and concepts a new file likely changes, and you approve or dismiss each one. After a commit, your agent calls files_changed, and the concepts that cite those files come up for review. Every agent sees a change on its next search.",
  },
];

// The questions people ask before they try it. Every answer stays in the
// page's HTML (closed, not removed), for search engines and AI assistants.
// `table`: the page shows LIMITS instead of the words (they stay in the
// structured data below).
const FAQ: { q: string; a: string; table?: boolean }[] = [
  {
    q: "Which agents does it work with?",
    a: `Coding and desktop agents: any agent that speaks MCP (not web chat). Claude Code, Codex, Cursor, and GitHub Copilot each add librocat's MCP server their own way, shown at the top of this page: a command in Claude Code and Codex, a one-click install in Cursor and VS Code. For any other agent, ${site.install} adds it to every agent on your computer at once. The server brings librocat's Agent Skills with it: Claude, Claude Code, and VS Code load them automatically today, and other agents, like Codex and Cursor, can add them with npx skills add laughinghermit/librocat. Desktop agents take the same address as a connector: Claude Desktop and Cowork, the ChatGPT desktop app, and Grok Bot. Each agent signs in once in your browser, where you pick its library. There are no API keys.`,
  },
  {
    q: "How is this different from agent memory or a vector database?",
    a: "An agent's memory belongs to that one agent, and a vector database returns text that only looks similar. librocat is shared by all your agents and your whole team, and it's organized like a real library, with a catalog of titles, descriptions, and tags, a thesaurus, links, review dates, and a librarian. Search matches the words you asked for, in any of their forms, so you can see why something came up and whether it's still true.",
  },
  {
    q: "Is my data private?",
    a: "Yes. We don't sell your data, use it for ads, or train AI models on it. Libro's model, from TypeSafe AI, reads your concepts and the files you add in order to catalog them, with zero data retention: nothing it reads is kept after it answers. Search uses no model at all. The privacy page lists exactly what Libro reads. You can export or delete everything anytime, or run librocat on your own server.",
  },
  {
    q: "What can I add to it?",
    a: "Anything your agents write down, plus documents (PDF, Word, spreadsheets, slides, text, and code) and pictures, up to 50 MB a file on Free and 200 MB on paid plans. On a paid plan you can also save a link: librocat keeps a copy of the page, or of the file it points to, up to 50 MB (a PDF, an Office file, or a picture). Some sites, like LinkedIn, don't let apps read their pages. Agents find everything by its words, and pictures by their titles. For a recording, save its transcript.",
  },
  {
    q: "What are the limits on each plan?",
    table: true,
    a: "Free: 1,000 concepts, 100 MB of files (10 MB of it text, 50 MB a file), 200 of Libro's credits, 10,000 calls, 1,500 writes, and 1 GB of file transfer a month. Individual: 5,000 concepts, 5 GB of files (250 MB of text, 200 MB a file), 500 credits, then $0.01 each if you turn on pay-as-you-go, up to a monthly cap you set, 30,000 calls, 5,000 writes, and 10 GB of file transfer a month. Team: 15,000 concepts, 25 GB of files (1 GB of text, 200 MB a file), 2,500 credits, then the same, and 30,000 calls and 5,000 writes a month for each person, with 50 GB of file transfer a month, shared by up to 10 libraries you own, on one bill, where each person is an Admin, an Editor, or a Reader (their agents only read). A credit is a concept Libro catalogs, or about three pages of a file you add; files use at most half. Saving links is on paid plans. Self-hosted librocat has no limits.",
  },
  {
    q: "What happens if I cancel?",
    a: "You keep your library. It goes back to Free with everything in it, and new concepts and files wait until it's under Free's limits. On a Team, your teammates pause right away. Free has one library, so 30 days later your others pause: agents can't reach them, but you can still open, export, or delete them. Choose a plan again and everything comes back. If something is still over Free's limits after 12 months, it's deleted, and we email you twice before that happens.",
  },
  {
    q: "Is it open source? Can I host it myself?",
    a: "Yes, all of it, under Apache-2.0, including the code that runs librocat.com. Run it on your own machine or server with one command, free and with no limits, and move a library between the two with Export and Import.",
  },
];

// The limits answer as a table: rows of limits, a column per plan. The same
// numbers as its words above (convex/model.ts and convex/limits.ts).
const LIMITS = {
  plans: ["Free", "Individual", "Team"],
  rows: [
    ["Libraries", "1", "1 per plan", "Up to 10, sharing these"],
    ["Concepts", "1,000", "5,000", "15,000"],
    ["Files (of it, text)", "100 MB (10 MB)", "5 GB (250 MB)", "25 GB (1 GB)"],
    ["Largest file", "50 MB", "200 MB", "200 MB"],
    ["Save a link", "No", "Yes", "Yes"],
    [
      "Libro's credits a month (a concept cataloged, or ~3 pages of a file you add)",
      "200",
      "500, then $0.01 each if you turn it on",
      "2,500, then $0.01 each if you turn it on",
    ],
    ["Calls a month", "10,000", "30,000", "30,000 a person"],
    ["Writes a month", "1,500", "5,000", "5,000 a person"],
    ["File transfer a month", "1 GB", "10 GB", "50 GB"],
  ],
};

export const metadata: Metadata = { alternates: { canonical: "/" } };

// What the page says, for search engines and AI assistants (schema.org, as
// JSON-LD): who makes librocat, what it is and costs, and the questions
// above with their answers. Built from the same constants the page shows.
const ORIGIN = "https://librocat.com";
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${ORIGIN}/#organization`,
      name: site.name,
      url: ORIGIN,
      logo: `${ORIGIN}/logo.svg`,
      email: site.contact,
      parentOrganization: { "@type": "Organization", name: site.company },
      sameAs: ["https://github.com/laughinghermit", site.repo],
    },
    {
      "@type": "WebSite",
      "@id": `${ORIGIN}/#website`,
      name: site.name,
      url: ORIGIN,
      description: site.tagline,
      publisher: { "@id": `${ORIGIN}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      name: site.name,
      url: ORIGIN,
      description: site.description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any",
      license: "https://www.apache.org/licenses/LICENSE-2.0",
      isAccessibleForFree: true,
      publisher: { "@id": `${ORIGIN}/#organization` },
      offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        {
          "@type": "Offer",
          name: "Individual",
          price: String(PRICES.individual.monthly),
          priceCurrency: "USD",
          description: "Per library, per month",
        },
        {
          "@type": "Offer",
          name: "Team",
          price: String(PRICES.team.monthly),
          priceCurrency: "USD",
          description: `Per person, per month, ${MIN_TEAM_SEATS} people or more`,
        },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD from constants, with "<" escaped (Next.js's JSON-LD guide)
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <SiteHeader home />

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 pt-12 pb-16 lg:grid-cols-[1fr_auto] lg:gap-16 lg:pt-24 lg:pb-20">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            {/* What it is, in big letters; then what it does for you. */}
            <h1 className="max-w-3xl font-serif text-4xl font-semibold tracking-tight text-balance sm:text-6xl xl:text-7xl">
              The open-source shared knowledge base for AI agents.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground sm:text-xl">
              <span className="font-medium text-foreground">
                Your whole team's agents share one memory.
              </span>{" "}
              Switch between Claude Code, Codex, Cursor, and Copilot without losing context, and
              everyone works from the same, current knowledge. Libro, our AI librarian, keeps it
              organized and up to date.
            </p>
            {/* The four coding agents, the way in (site.ts codingAgents). */}
            <CodingTabs className="mt-10 w-full max-w-xl" />
            <p className="mt-3 text-sm text-muted-foreground">
              {comingSoon
                ? "librocat opens soon. Self-hosting works today."
                : "Installs in a minute. No API keys. Free up to 1,000 concepts."}
            </p>
            <div className="mt-6 flex flex-col items-center gap-4 lg:items-start">
              {comingSoon ? (
                <ButtonLink size="xl" href={site.repo}>
                  View on GitHub
                </ButtonLink>
              ) : (
                <ButtonLink size="xl" href="/sign-up">
                  Start free
                </ButtonLink>
              )}
              <p className="text-sm text-muted-foreground">
                Another agent?{" "}
                <Link href="/connect" className={`whitespace-nowrap ${link}`}>
                  See every way to connect
                </Link>
                . Or{" "}
                <a href={SELF_HOSTING_URL} className={`whitespace-nowrap ${link}`}>
                  self-host it
                </a>
                .
              </p>
            </div>
          </div>
          {/* Libro on the book: the one place the whole drawing appears. */}
          <LogoMark
            line
            alt="Libro, the library cat, sitting on a book"
            className="order-first mx-auto size-28 sm:size-36 lg:order-none lg:size-80 xl:size-96"
          />
        </section>

        {/* The three promises, a section each: what librocat does, and the
            screen that shows it, beside the words on a wide screen. */}
        <div
          id="how"
          className="mx-auto flex max-w-6xl scroll-mt-16 flex-col gap-12 px-6 pb-16 sm:pb-20 md:gap-16"
        >
          {PROMISES.map((p) => (
            <section
              key={p.title}
              className="grid grid-cols-1 gap-6 border-t pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,640px)] md:gap-12"
            >
              <div className="flex flex-col gap-3">
                <h2 className="font-serif text-2xl font-semibold tracking-tight">{p.title}</h2>
                <p className="text-muted-foreground">{p.body}</p>
                {p.mcp && (
                  <CopyField value={MCP_URL} counted={{ method: "mcp", where: "landing" }} />
                )}
              </div>
              <Image
                src={p.shot.src}
                width={p.shot.width}
                height={p.shot.height}
                alt={p.shot.alt}
                sizes="(min-width: 768px) 640px, 100vw"
                className="h-auto w-full rounded-lg border"
              />
            </section>
          ))}
        </div>

        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-16 px-6 py-16 sm:py-20">
          <h2 className="text-center font-serif text-4xl font-semibold tracking-tight text-balance">
            Pricing
          </h2>
          <p className="mt-4 text-center text-lg text-muted-foreground">
            Start free. Upgrade when you need more room, a second library, or your whole team.
          </p>
          <div className="mt-10">
            <PlanCards variant="landing" comingSoon={comingSoon} />
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-muted-foreground">
            {unitsNote}
          </p>
          <p className="mt-4 text-center text-muted-foreground">{riskReversal}</p>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {taxNote}{" "}
            <a href={LIMITS_URL} className={link}>
              See every limit
            </a>
          </p>
        </section>

        <section id="faq" className="mx-auto max-w-3xl scroll-mt-16 px-6 py-16 sm:py-20">
          <h2 className="text-center font-serif text-4xl font-semibold tracking-tight">
            Questions
          </h2>
          {/* hiddenUntilFound keeps every answer in the page, closed: find in
              page opens it, and crawlers that run no script read it. */}
          <Accordion className="mt-10" hiddenUntilFound>
            {FAQ.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger className="text-base">{f.q}</AccordionTrigger>
                <AccordionContent className="text-base text-muted-foreground">
                  {f.table ? <LimitsTable /> : f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

/** The limits answer, as a table: easier to compare than a paragraph of numbers. */
function LimitsTable() {
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead />
            {LIMITS.plans.map((p) => (
              <TableHead key={p}>{p}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {LIMITS.rows.map(([limit, ...values]) => (
            <TableRow key={limit}>
              <TableCell className="whitespace-normal">{limit}</TableCell>
              {values.map((v, i) => (
                <TableCell key={LIMITS.plans[i]} className="whitespace-normal">
                  {v}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-3">Self-hosted librocat has no limits.</p>
    </>
  );
}
