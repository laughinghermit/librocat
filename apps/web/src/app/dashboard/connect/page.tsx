import { redirect } from "next/navigation";
import { ConnectTabs } from "@/components/connect-panel";
import { DoneToast } from "@/components/done-toast";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { mcpUrl } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { connectPage } from "@/lib/site";

export const metadata = { title: "Connect an agent | librocat" };

// What Home's Connect an agent opens, as its own page: where a new library
// lands, and what links from emails, the docs, and an agent's sign-in open.
// The same on every library: an agent's person picks its library when it
// signs in (/consent, the open one checked). The agents already connected,
// with Disconnect, are in Settings › Team (an old `?tab=agents` lands there).
export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireSession();
  const [remote, { tab }] = await Promise.all([mcpUrl(), searchParams]);
  if (tab === "agents") redirect("/dashboard/settings/team");

  return (
    <Screen>
      <PageHeader title="Connect an agent" description={connectPage.panel} />
      <DoneToast messages={{ created: "Library created. Connect an agent to it here." }} />
      <ConnectTabs remote={remote} />
    </Screen>
  );
}
