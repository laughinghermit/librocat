import { AuthPanel } from "@/components/auth-panel";
import { ResetPasswordForm } from "@/components/reset-password-form";

export const metadata = { title: "Reset password | librocat" };

export default function ResetPasswordPage() {
  return (
    <AuthPanel
      title="Reset your password"
      description="We'll email you a code. Enter it here along with a new password."
    >
      <ResetPasswordForm />
    </AuthPanel>
  );
}
