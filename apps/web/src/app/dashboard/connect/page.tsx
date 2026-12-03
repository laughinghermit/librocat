import { redirect } from "next/navigation";
import { ConnectWays } from "@/components/connect-cards";
import { CopyField } from "@/components/copy-button";
import { DoneToast } from "@/components/done-toast";
import { FIRST_PROMPT, READER_PROMPT } from "@/components/folder-pane";
import { PageBody } from "@/components/page-header";
import { Sections, SettingsSection } from "@/components/section";
import { NavLink } from "@/components/ui/nav-link";
import { getTree, mcpUrl } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { connectPage } from "@/lib/site";
import { link } from "@/lib/utils";

export const metadata = { title: "Connect an agent | librocat" };

// What the top bar's Connect opens (connect-panel.tsx), as its own page: where a new library
// lands, and what links from emails, the docs, and an agent's sign-in open. A page of
// Settings' kind (docs/design.md, "Connect"): the header row's "Connect" is its heading, then
// three numbered steps and the agents connected, in the pane's one container.
// The same on every library: an agent's person picks its library when it
// signs in (/consent, the open one checked). The agents already connected,
// with Disconnect, are in Settings › Team (an old `?tab=agents` lands there).
export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireSession();
  const [remote, { tab }, { data: tree }] = await Promise.all([mcpUrl(), searchParams, getTree()]);
  if (tab === "agents") redirect("/dashboard/settings/team");
  // A Reader's agent reads: the prompt to try is a search (folder-pane.tsx FirstRun's).
  const prompt = tree?.role === "reader" ? READER_PROMPT : FIRST_PROMPT;

  return (
    <div className="pt-4">
      <DoneToast messages={{ created: "Library created. Connect an agent to it here." }} />
      <PageBody>
        <Sections>
          <SettingsSection step={1} title="Add librocat to your agent">
            <ConnectWays remote={remote} />
          </SettingsSection>
          <SettingsSection step={2} title="Sign in" description={connectPage.signIn} />
          <SettingsSection step={3} title="Try it" description="Tell your agent:">
            <CopyField value={prompt} />
          </SettingsSection>
          <SettingsSection
            title="Connected agents"
            description={
              tree?.agentConnected
                ? "An agent has connected to this library."
                : "No agent is connected to this library yet."
            }
            note={
              <>
                They're listed in{" "}
                <NavLink href="/dashboard/settings/team" prefetch={false} className={link}>
                  Settings › Team
                </NavLink>
                , where you can disconnect yours.
              </>
            }
          />
        </Sections>
      </PageBody>
    </div>
  );
}
