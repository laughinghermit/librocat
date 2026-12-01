import { Brand } from "@/components/brand";
import { ButtonLink } from "@/components/button-link";
import { SiteMenu } from "@/components/site-menu";
import { comingSoon } from "@/lib/coming-soon";
import { site } from "@/lib/site";
import { quiet } from "@/lib/utils";

// The public site's header and footer, shared by the landing page and the
// standalone pages (About, Terms, Privacy, Security, Disclaimer), so they
// read as one site. On a phone the links move into a menu and only the main
// button stays.
export function SiteHeader({ home = false }: { home?: boolean }) {
  const anchor = (id: string) => (home ? `#${id}` : `/#${id}`);
  // Before launch the main button is GitHub's, so the link isn't said twice.
  const sections = [
    { href: anchor("how"), label: "How it works" },
    { href: anchor("pricing"), label: "Pricing" },
    ...(comingSoon ? [] : [{ href: site.repo, label: "GitHub" }]),
  ];
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="frame flex h-16 items-center justify-between gap-2">
        <Brand />
        <nav className="flex items-center gap-1">
          {sections.map(({ href, label }) => (
            <ButtonLink key={href} variant="ghost" href={href} className="hidden md:inline-flex">
              {label}
            </ButtonLink>
          ))}
          {comingSoon ? (
            <ButtonLink href={site.repo} className="ml-2">
              Star on GitHub
            </ButtonLink>
          ) : (
            <>
              <ButtonLink variant="ghost" href="/sign-in" className="hidden md:inline-flex">
                Sign in
              </ButtonLink>
              <ButtonLink href="/sign-up" className="ml-2">
                Start free
              </ButtonLink>
            </>
          )}
          <SiteMenu
            className="md:hidden"
            links={comingSoon ? sections : [...sections, { href: "/sign-in", label: "Sign in" }]}
          />
        </nav>
      </div>
    </header>
  );
}

const FOOTER_LINKS = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/security", label: "Security" },
  { href: "/disclaimer", label: "Disclaimer" },
  { href: site.changelog, label: "Changelog" },
  // What agents read about librocat, at the root where they look for it.
  { href: "/llms.txt", label: "llms.txt" },
  { href: site.repo, label: "GitHub" },
];

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="frame flex flex-col gap-6 py-12 text-sm text-muted-foreground">
        <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
          <Brand />
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {FOOTER_LINKS.map((l) => (
              <a key={l.label} href={l.href} className={quiet}>
                {l.label}
              </a>
            ))}
          </nav>
        </div>
        <p className="text-center sm:text-left">
          {site.productLine} © 2026 {site.company} Open source under Apache-2.0.
        </p>
      </div>
    </footer>
  );
}

// The standalone page shell: a title, one line under it, then what the page
// holds, at reading width (prose), or, `wide`, the frame's (sections in two
// columns, as Connect's).
export function SitePage({
  title,
  lede,
  wide = false,
  children,
}: {
  title: string;
  lede: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      {/* The page's frame, its words at reading width on its left edge. */}
      <main className="frame flex flex-1 flex-col py-16">
        <div className={wide ? "flex flex-col gap-10" : "flex max-w-reading flex-col gap-10"}>
          <div className="flex max-w-reading flex-col gap-3">
            <h1 className="type-title">{title}</h1>
            <p className="type-lede">{lede}</p>
          </div>
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/** A standalone page's text (About and the legal pages): a heading and its words, as plain prose. */
export function Prose({ sections }: { sections: { title: string; body: React.ReactNode }[] }) {
  return (
    <div className="flex flex-col gap-8">
      {sections.map((s) => (
        <section key={s.title} className="flex flex-col gap-2">
          <h2 className="type-heading">{s.title}</h2>
          <p className="leading-relaxed text-muted-foreground">{s.body}</p>
        </section>
      ))}
    </div>
  );
}
