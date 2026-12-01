import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth-panel";

// Sign-in, sign-up, reset, and an agent's consent screen: pages to use, not
// to find in a search engine.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The mark above one form, on a plain page, and what continuing agrees to (auth-panel.tsx).
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthFrame>{children}</AuthFrame>;
}
