import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/auth-panel";
import { link } from "@/lib/utils";

// Sign-in, sign-up, reset, and an agent's consent screen: pages to use, not
// to find in a search engine.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The brand above one form, on a plain page, and what continuing agrees to.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthFrame>
      {children}
      <p className="text-center text-sm text-balance text-muted-foreground">
        By continuing, you agree to our{" "}
        <Link href="/terms" className={link}>
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={link}>
          Privacy Policy
        </Link>
        .
      </p>
    </AuthFrame>
  );
}
