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
// demo library (scripts/landing-shots.ts, `pnpm run shots`), at its 1x size
// (480 wide, the column it sits in).
type Shot = { src: string; width: number; height: number; alt: string };

// How it works: a real sequence, so it's numbered. A few words each.
const STEPS = [
  {
    title: "1. Connect an agent",
    body: "Paste one line into Claude Code, Codex, Grok Build, or Copilot.",
  },
  {
    title: "2. Sign in once",
    body: "Your browser opens the first time. No API keys.",
  },
  {
    title: "3. Every agent knows",
    body: "Your agents save what they learn and find it next time. On Team, your teammates' agents do too.",
  },
];

// The three things librocat does for you, in the order a reader feels them:
// your memory outside any one agent, your team on the same page, and Libro
// keeping it current: the problem, then the fix, in two short sentences (the
// details are in the Questions). Each with the screen that shows it. `mcp`:
// shows the one address every agent takes.
const PROMISES: { title: string; body: string; mcp?: boolean; shot: Shot }[] = [
  {
    title: "Change agents, keep your memory",
    mcp: true,
    shot: {
      src: "/landing/library.webp",
      width: 480,
      height: 300,
      alt: 'librocat\'s Library, laid out like an IDE: the folders and files in a tree at the left, a concept open in the middle, "API releases go to 5% of traffic for ten minutes first", with its text and a table of what fails the canary, and at the right its folder, type, tags, links and versions.',
    },
    body: "Your agent's built-in memory stays inside that one app. librocat keeps it outside, at one MCP address, so any agent you connect finds everything the last one saved. Ask it where something is, and it can show you the place in your open dashboard, where a folder of concepts reads as one page.",
  },
  {
    title: "Your whole team, in sync",
    shot: {
      src: "/landing/team.webp",
      width: 480,
      height: 287,
      alt: "librocat's Settings › Team: four teammates sharing one library, Maya its Owner, Priya an Admin, Gabriella an Editor, and Omar a Reader, each role a menu to change.",
    },
    body: "On the Team plan, every teammate's agent reads and writes the same library, so nobody works from an old version. Roles decide who can change it, and Admins (Editors too, if you allow it) can approve each change first, like a pull request. To change something yourself, type a sentence: your agent drafts it, and you approve it.",
  },
  {
    title: "Libro keeps it current",
    shot: {
      src: "/landing/changes.webp",
      width: 480,
      height: 732,
      alt: "A change request in librocat: Gabriella's Codex agent asks to edit the concept on rolling back a bad release, the lines it removes and adds shown one by one, with Approve, Send back, and Reject.",
    },
    body: "Notes go stale. On librocat.com, Libro, our AI librarian, flags duplicates and notes that are out of date, and you approve or dismiss each one. Ask Libro about the library itself (what waits, what changed, where something is): it points you to concepts, and never writes.",
  },
];

// The questions people ask before they try it, each answered in a few
// short sentences, with a link where the detail lives (`link`). Every
// answer stays in the page's HTML (closed, not removed), for search engines
// and AI assistants. `table`: the page shows LIMITS beside the words.
const FAQ: { q: string; a: string; table?: boolean; link?: { href: string; label: string } }[] = [
  {
    q: "Which agents does it work with?",
    a: "Any agent that supports remote MCP servers. That includes Claude Code, Codex, Grok Build, and GitHub Copilot, and desktop agents like Claude Desktop, the ChatGPT app, and Grok Bot.",
    link: { href: "/connect", label: "See every way to connect" },
  },
  {
    q: "How is this different from agent memory or a vector database?",
    a: "An agent's built-in memory stays inside that one app, and a vector database returns text that only looks similar. librocat is shared by every agent and teammate, and search matches your words, so you can see why something came up.",
  },
  {
    q: "Is my data private?",
    a: "Yes. We don't sell your data, use it for ads, or train AI models on it. Libro uses Jev, a model from TypeSafe AI, with zero data retention: nothing it reads is kept after it answers. Search uses no model at all. You can export or delete everything anytime.",
    link: { href: "/privacy", label: "Read the privacy policy" },
  },
  {
    q: "What can I add to it?",
    a: "Anything your agents write down, plus documents and pictures: up to 50 MB a file on Free and 200 MB on paid plans. On a paid plan, you can also save a link to a web page.",
  },
  {
    q: "What are the limits on each plan?",
    table: true,
    a: "Free has 1,000 concepts and 100 MB of files. Individual has 5,000 concepts and 5 GB, and Team has 15,000 concepts and 25 GB, shared by up to 10 libraries. Self-hosted librocat has no limits.",
    link: { href: LIMITS_URL, label: "See every limit" },
  },
  {
    q: "What happens if I cancel?",
    a: "Your library goes back to Free with everything in it. Extra libraries pause after 30 days but stay yours to open, export, or delete, and nothing is deleted for 12 months.",
  },
  {
    q: "Is it open source? Can I host it myself?",
    a: "Yes, all of it, under Apache-2.0, including the code that runs librocat.com. Self-host it with one command, free and with no limits; Libro runs with your own AI Gateway key.",
    link: { href: SELF_HOSTING_URL, label: "Self-hosting guide" },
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
        <section className="frame grid grid-cols-1 items-center gap-10 pt-10 pb-16 lg:grid-cols-[1fr_auto] lg:gap-16 lg:pt-24 lg:pb-20">
          {/* Left-aligned at every width. The one block whose height changes (the
              agent tabs) comes last but a line, so switching tabs moves nothing
              above it, and nothing is held open below it. */}
          <div className="flex flex-col items-start text-left">
            {/* What it is, in big letters; then what it does for you. */}
            <h1 className="type-display">
              {/* "open-source" kept whole: a phone breaks the line after its hyphen otherwise. */}
              The <span className="whitespace-nowrap">open-source</span> shared knowledge base for
              AI agents.
            </h1>
            <p className="type-lede mt-6 max-w-reading">
              <span className="font-medium text-foreground">
                Memory that lives outside your agents.
              </span>{" "}
              Switch between Claude Code, Codex, Grok Build, and Copilot and keep your context. Your
              whole team shares it, and Libro keeps it current.
            </p>
            <div className="mt-8 flex flex-col items-start gap-x-5 gap-y-3 sm:flex-row sm:items-center">
              {comingSoon ? (
                <ButtonLink size="xl" href={site.repo}>
                  View on GitHub
                </ButtonLink>
              ) : (
                <ButtonLink size="xl" href="/sign-up">
                  Start free
                </ButtonLink>
              )}
              <p className="max-w-form text-sm text-muted-foreground">
                {comingSoon
                  ? "librocat opens soon. Self-hosting works today."
                  : "Installs in a minute. No API keys, no card. Free up to 1,000 concepts."}
              </p>
            </div>
            {/* The four coding agents, the way in (site.ts codingAgents). */}
            <CodingTabs className="mt-10 w-full max-w-reading" />
            <p className="mt-4 text-sm text-muted-foreground">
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
          {/* Libro on the book: the one place the whole drawing appears. */}
          <LogoMark
            line
            alt="Libro, the library cat, sitting on a book"
            className="order-first size-24 sm:size-32 lg:order-none lg:size-80 xl:size-96"
          />
        </section>

        <section id="how" className="frame scroll-mt-16 py-12 sm:py-20">
          <h2 className="type-title text-center">Three steps. Under a minute.</h2>
          <ol className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map((s) => (
              <li key={s.title} className="border-t pt-6">
                <h3 className="type-heading">{s.title}</h3>
                <p className="mt-2 text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* The three promises, a section each: what librocat does, and the
            screen that shows it, beside the words on a wide screen. */}
        <div className="frame flex flex-col gap-12 py-12 sm:py-20 md:gap-16">
          {PROMISES.map((p) => (
            <section
              key={p.title}
              className="grid grid-cols-1 gap-6 border-t pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] md:gap-12"
            >
              <div className="flex flex-col gap-3">
                <h2 className="type-subtitle">{p.title}</h2>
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
                // Lossless, with three device pixels to each CSS pixel
                // (scripts/landing-shots.ts): served as is, since the
                // optimizer's resizing and lossy re-encoding blur the text.
                unoptimized
                // A ring, not a border: a border takes 2px off the picture's
                // width, and scaling it down that little softens it too.
                className="h-auto w-full rounded-lg ring-1 ring-border"
              />
            </section>
          ))}
        </div>

        <section id="pricing" className="frame scroll-mt-16 py-12 sm:py-20">
          <h2 className="type-title text-center">Pricing</h2>
          <p className="type-lede mt-4 text-center">
            Start free, no card. Pay when you need more room, another library, or your whole team.
          </p>
          <div className="mt-10">
            <PlanCards variant="landing" comingSoon={comingSoon} />
          </div>
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Or run it on your own computer: free, open source, no limits.{" "}
            <a href={SELF_HOSTING_URL} className={`whitespace-nowrap ${link}`}>
              Self-host it
            </a>
          </p>
          <p className="mx-auto mt-4 max-w-reading text-center text-sm text-muted-foreground">
            {unitsNote}
          </p>
          <p className="mt-4 text-center text-sm text-muted-foreground">{riskReversal}</p>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {taxNote}{" "}
            <a href={LIMITS_URL} className={link}>
              See every limit
            </a>
          </p>
        </section>

        <section id="faq" className="frame scroll-mt-16 py-12 sm:py-20">
          <h2 className="type-title text-center">Questions</h2>
          {/* hiddenUntilFound keeps every answer in the page, closed: find in
              page opens it, and crawlers that run no script read it. */}
          <Accordion className="mx-auto mt-10 max-w-reading" hiddenUntilFound>
            {FAQ.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger className="text-base">{f.q}</AccordionTrigger>
                <AccordionContent className="text-base text-muted-foreground">
                  {f.table ? <LimitsTable /> : f.a}
                  {f.link &&
                    (f.link.href.startsWith("/") ? (
                      <>
                        {" "}
                        <Link href={f.link.href} className={link}>
                          {f.link.label}
                        </Link>
                      </>
                    ) : (
                      <>
                        {" "}
                        <a href={f.link.href} className={link}>
                          {f.link.label}
                        </a>
                      </>
                    ))}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section className="frame flex flex-col items-center gap-6 py-12 text-center sm:py-24">
          <h2 className="type-title">Give every agent the same memory.</h2>
          <p className="type-lede">Free to start. No API keys, no card. Set up in a minute.</p>
          {comingSoon ? (
            <ButtonLink size="xl" href={site.repo}>
              View on GitHub
            </ButtonLink>
          ) : (
            <ButtonLink size="xl" href="/sign-up">
              Start free
            </ButtonLink>
          )}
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
