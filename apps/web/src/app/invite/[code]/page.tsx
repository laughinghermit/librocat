import { redirect } from "next/navigation";
import { AuthFrame, AuthPanel } from "@/components/auth-panel";
import { AcceptInvite } from "@/components/team-controls";
import { isAuthenticated } from "@/lib/auth-server";
import { invitedLine } from "@/lib/invite";
import { getInvite, getMe } from "@/lib/librocat";

export const metadata = {
  title: "Join a team | librocat",
  robots: { index: false, follow: false },
};

/** An invite link: sign in (or up), then join the workspace behind it. */
export default async function InvitePage({ params }: PageProps<"/invite/[code]">) {
  const { code } = await params;
  if (!(await isAuthenticated())) redirect(`/sign-up?next=/invite/${encodeURIComponent(code)}`);
  const [{ data: invite }, { data: me }] = await Promise.all([getInvite(code), getMe()]);

  return (
    <AuthFrame>
      <AuthPanel
        title={invite ? `Join ${invite.workspace}` : "This invite no longer works"}
        description={
          invite
            ? `${invitedLine(invite)} You'll join as ${me?.email}.`
            : "Ask the person who sent it for a new link."
        }
      >
        {invite && <AcceptInvite code={code} />}
      </AuthPanel>
    </AuthFrame>
  );
}
