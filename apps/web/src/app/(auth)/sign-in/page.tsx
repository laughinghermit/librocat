import { AuthForm } from "@/components/auth-form";
import { AuthPanel } from "@/components/auth-panel";
import { invitedLine, inviteFrom } from "@/lib/invite";

export const metadata = { title: "Sign in | librocat" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  // From an invite link: the library it joins.
  const invite = await inviteFrom((await searchParams).next);
  return (
    <AuthPanel
      title={invite ? `Join ${invite.workspace}` : "Welcome back"}
      description={invite ? `${invitedLine(invite)} Sign in to join.` : "Sign in to your library."}
    >
      <AuthForm mode="sign-in" />
    </AuthPanel>
  );
}
