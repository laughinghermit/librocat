import { AlertTriangle, Info } from "lucide-react";
import type { Metadata } from "next";
import { AccountMenu } from "@/components/account-menu";
import { AgentBridge } from "@/components/agent-bridge";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerShell } from "@/components/explorer";
import { LeaveLibraryControl } from "@/components/library-controls";
import { LibrarySwitcher } from "@/components/library-switcher";
import { LocalDate } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { NotOnPage } from "@/components/not-on-page";
import { UpgradeButton } from "@/components/plan-cards";
import { RefreshOnReturn } from "@/components/refresh-on-return";
import { ShownPickup } from "@/components/shown-pickup";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { decidesHere, needsYou } from "@/lib/explorer";
import { getLibraries, getMe, getTree, libraryItems, type Me, mcpUrl } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import { indexOveragePrice, usd } from "@/lib/site";
import { folderKids, kindNodes, needKinds, periodKids } from "@/lib/tree-nodes";
import { formatBytes } from "@/lib/utils";

// A person's own library: never in a search engine.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The dashboard's shell (explorer.tsx ExplorerShell): a side bar the
// window's height (the library, the tree, the account) and the pane beside
// it, with no bar across the window. It stays put as a person moves
// around: the dashboard has no loading.tsx, so a click keeps the screen
// they're on until the next one is ready (the pressed row is marked at once
// and the pane's one progress line shows after 150ms, ui/nav-progress.tsx),
// and never flashes grey placeholders.
// Coming back to the tab re-reads the screen in place, at most once a
// minute. It reads the tree's four roots in one counted call (a Library
// page under it shares the read within a request).
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const [{ data: me }, { data: libraries }, { data: tree, error }, remote] = await Promise.all([
    getMe(),
    getLibraries(),
    getTree(),
    mcpUrl(),
  ]);
  if (!tree) {
    return (
      <div className="frame pt-section">
        <ErrorAlert>{error ?? "The library couldn't be read."}</ErrorAlert>
      </div>
    );
  }
  const banners = (
    <div className="shrink-0 px-4 pb-4 empty:hidden">
      {me?.paused.map((l) => (
        <PausedBanner key={l.id} library={l} />
      ))}
      {!selfHost && me?.workspace?.grace && <GraceBanner workspace={me.workspace} />}
      {!selfHost && me?.workspace && (
        // Billing is where the banner leads: it says the same there.
        <NotOnPage path="/dashboard/billing">
          {/* A library in a grace is past its limits: the grace's banner says it. */}
          {!me.workspace.grace && <LimitBanner workspace={me.workspace} />}
          <CreditsBanner workspace={me.workspace} />
        </NotOnPage>
      )}
    </div>
  );
  return (
    <div className="flex min-h-dvh flex-col md:h-dvh">
      <ExplorerShell
        switcher={<LibrarySwitcher libraries={libraryItems(libraries)} selfHost={selfHost} />}
        account={<AccountMenu email={me?.email ?? ""} name={me?.name ?? ""} image={me?.picture} />}
        banners={banners}
        selfHost={selfHost}
        roots={{
          // What needs the person is what they decide (lib/explorer.ts needsYou): its count, its
          // dots. What waits for an agent is a kind of its own under Needs you, with no dot.
          needs: needsYou(tree),
          concepts: tree.concepts.total,
          files: tree.files.total,
          kids: {
            ...folderKids("", tree.concepts.folders, tree.concepts.files, tree.concepts.unfiled),
            files: { nodes: kindNodes(tree.files.kinds) },
            needs: needKinds(tree.needs.groups, tree.needs.agent, decidesHere(tree)),
            // The branches the first paint opens (convex/explorer.ts tree `opened`, `periods`).
            ...Object.assign(
              {},
              ...(tree.opened ?? []).map((b) => folderKids(b.path, b.folders, b.files, b.count)),
              ...(tree.periods ?? []).map((p) => periodKids(p.unit, p.of, p.keys, p.tz)),
            ),
          },
          open: tree.open ?? [],
          marks: decidesHere(tree)
            ? tree.needs.marks
            : { concepts: [], folders: [], adds: tree.needs.marks.adds },
          decides: decidesHere(tree),
          reader: tree.role === "reader",
          canSaveLinks: tree.canSaveLinks,
          // As Settings › Library's Import: while changes are approved, only Admins (convex/changes.ts).
          canImport: tree.role !== "reader" && (tree.role === "admin" || !tree.approvals),
          remote,
          agentConnected: tree.agentConnected,
          library: (libraries ?? []).find((l) => l.current)?.id ?? "",
        }}
      >
        {children}
        <ShownPickup shown={me?.workspace?.shown ?? null} />
      </ExplorerShell>
      <RefreshOnReturn />
      <AgentBridge />
    </div>
  );
}

/**
 * A library whose Team ended, that only its owner uses now (convex/membership.ts
 * pausedIn): every page says so until it's on Team again, or they leave it.
 */
function PausedBanner({ library }: { library: Me["paused"][number] }) {
  return (
    <div className="pt-section">
      <Alert>
        <Info />
        <AlertTitle>{library.name} is paused for you</AlertTitle>
        <AlertDescription>
          <p>
            It's no longer on Team, so only its owner can use it. Its owner can bring you back by
            choosing Team on its Billing page.
          </p>
        </AlertDescription>
        <div className="col-start-2 mt-2">
          <LeaveLibraryControl id={library.id} name={library.name} />
        </div>
      </Alert>
    </div>
  );
}

/** What's over Free's limits, in words (convex/grace.ts overWords). */
function overWords(o: NonNullable<NonNullable<Me["workspace"]>["grace"]>["over"]) {
  if (!o) return "";
  return [
    o.concepts > 0 && `${o.concepts.toLocaleString("en-US")} concepts`,
    o.bytes > 0 && `${formatBytes(o.bytes)} of documents and pictures`,
    o.bytes === 0 && o.textBytes > 0 && `${formatBytes(o.textBytes)} of their text`,
    o.revisions > 0 && `${o.revisions.toLocaleString("en-US")} old revisions`,
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * A paid plan ended, and this library is past its owner's one Free library,
 * or over Free's limits (convex/grace.ts): every page says what happens on
 * which day, and how to keep it.
 */
function GraceBanner({ workspace: ws }: { workspace: NonNullable<Me["workspace"]> }) {
  const g = ws.grace;
  if (!g) return null;
  const other = g.kept ?? "your other library";
  return (
    <div className="pt-section">
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>
          {g.extra && g.paused ? (
            "This library is paused"
          ) : g.extra ? (
            <>
              This library pauses on <LocalDate at={g.pausesAt} />
            </>
          ) : (
            "Over Free's limits"
          )}
        </AlertTitle>
        <AlertDescription>
          <p>
            {g.extra ? (
              <>
                Free has one library, and {other} has the most concepts.{" "}
                {g.paused
                  ? "No agent reaches this one; you can open, export, or delete it."
                  : "Then no agent reaches this one; you can still open, export, or delete it."}{" "}
                Choosing a plan for it brings it back, and so does deleting {other}. If it's still
                paused on <LocalDate at={g.deletesAt} />, it's deleted.
              </>
            ) : (
              <>
                This library is {overWords(g.over)} over Free's limits: new concepts and files wait
                until it's under them. If it's still over on <LocalDate at={g.deletesAt} />, what
                changed least recently is deleted, until it fits. Export it, delete what you don't
                need, or choose a plan to keep everything.
              </>
            )}
          </p>
        </AlertDescription>
        <div className="col-start-2 mt-2 flex flex-wrap gap-2">
          <UpgradeButton plan={ws.plan} admin={ws.admin} label="Choose a plan" />
          <ButtonLink href="/dashboard/settings" variant="outline" size="sm" prefetch={false}>
            Export
          </ButtonLink>
        </div>
      </Alert>
    </div>
  );
}

/** From 95% of a limit, or when the month's writes are used up, every page says so, one click from more. */
const FULL = 0.95;

function LimitBanner({ workspace: ws }: { workspace: NonNullable<Me["workspace"]> }) {
  // On a Team, its libraries share the plan: the counts are theirs together.
  const use = ws.usage;
  const concepts = use.concepts >= use.maxConcepts * FULL;
  const storage = use.maxSourceBytes !== null && use.sourceBytes >= use.maxSourceBytes * FULL;
  if (!concepts && !storage && !ws.writesBlocked) return null;
  const across = use.libraries > 1 ? ` across your Team's ${use.libraries} libraries` : "";
  const what = ws.writesBlocked
    ? `${use.libraries > 1 ? "Your Team's libraries have" : "This library has"} used the month's writes: agents can read, and write again as the month refills.`
    : concepts
      ? `${use.concepts.toLocaleString("en-US")} of ${use.maxConcepts.toLocaleString("en-US")} concepts used${across}. At the limit, agents can't save new ones.`
      : `${formatBytes(use.sourceBytes)} of ${formatBytes(use.maxSourceBytes ?? 0)} of documents and pictures used${across}. At the limit, new ones aren't kept.`;
  return (
    <div className="pt-section">
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>{ws.writesBlocked ? "Writes are paused" : "Almost full"}</AlertTitle>
        <AlertDescription>
          <p>{what}</p>
        </AlertDescription>
        {/* Beside the description, not in it: its links are underlined, a button too. */}
        <div className="col-start-2 mt-2">
          <UpgradeButton plan={ws.plan} admin={ws.admin} />
        </div>
      </Alert>
    </div>
  );
}

/** "November" for a credits period ("2026-10"): the month after it, when credits refill. */
const nextMonth = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
};

/**
 * Libro's credits for the month are used and it can't go on (no
 * pay-as-you-go, or at its cap, or paused): every page says so, and the one
 * step that gets it going again, as Claude does at its limit. Agents' writes
 * never wait for credits; Libro's cataloging and file reading do.
 */
function CreditsBanner({ workspace: ws }: { workspace: NonNullable<Me["workspace"]> }) {
  const c = ws.indexCredits;
  if (!c || c.remaining > 0) return null;
  const paid = ws.plan !== "free";
  if (paid && c.pay_as_you_go && !c.pay_as_you_go_capped && !c.pay_as_you_go_paused) return null;
  const whose = ws.plan === "team" ? "Your Team's" : "This library's";
  const waits = `${whose} ${c.included.toLocaleString("en-US")} of Libro's credits for the month are used: cataloging and file reading wait until ${nextMonth(c.period)} 1. Your agents' writes still go through.`;
  // The way on, and who takes it: the admins, at the library that holds the plan.
  const [next, action] = !paid
    ? [ws.admin ? "Upgrade for more each month." : "Your library's admins can upgrade it.", null]
    : ws.billedWith
      ? [
          `Pay-as-you-go is your Team's: turn it on, or raise its cap, in ${ws.billedWith}'s Billing.`,
          null,
        ]
      : c.pay_as_you_go_paused
        ? ["Pay-as-you-go waits while the last payment is overdue.", "Update the card"]
        : c.pay_as_you_go_capped
          ? [`Pay-as-you-go reached its ${usd(c.cap_cents)} cap.`, "Raise the cap"]
          : [
              `Turn on pay-as-you-go to keep going, at ${indexOveragePrice}, up to a monthly cap you set.`,
              "Turn on pay-as-you-go",
            ];
  return (
    <div className="pt-section">
      <Alert>
        <Info />
        <AlertTitle>Libro's credits are used for the month</AlertTitle>
        <AlertDescription>
          <p>
            {waits} {next}
            {paid && !ws.admin && !ws.billedWith ? " Your library's admins can change it." : ""}
          </p>
        </AlertDescription>
        {ws.admin && (!paid || action) && (
          <div className="col-start-2 mt-2">
            {!paid ? (
              <UpgradeButton plan={ws.plan} admin={ws.admin} />
            ) : (
              <ButtonLink href="/dashboard/billing" size="sm" prefetch={false}>
                {action}
              </ButtonLink>
            )}
          </div>
        )}
      </Alert>
    </div>
  );
}
