import Link from "next/link";
import { LogoMark } from "@/components/brand";
import { link } from "@/lib/utils";

/**
 * The page around sign-in, sign-up, reset, consent, and an invite: one
 * compact column (the form width), a little above the middle of a plain
 * page, with no card. The mark, the title, the form, the links under its
 * button, and the fine print at the foot of the form, close together.
 */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center px-4 py-section">
      {/* Two parts of the free space above, three below: a little above the middle. */}
      <div aria-hidden className="grow-2" />
      <main className="flex w-full max-w-form flex-col gap-6">
        <Link href="/" aria-label="librocat home" className="self-center">
          <LogoMark line className="size-16" />
        </Link>
        {children}
        <p className="text-center text-xs text-balance text-muted-foreground">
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
      </main>
      <div aria-hidden className="grow-3" />
    </div>
  );
}

/** One form's page: its title, a line under it, then the form. */
export function AuthPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="type-title">{title}</h1>
        <p className="text-sm text-balance text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

/**
 * The quiet ways on under a form's button ("No account yet? Create one",
 * "Forgot password?"): one row, a link at each end, or one centered.
 */
export function AuthLinks({
  children,
  center = false,
}: {
  children: React.ReactNode;
  center?: boolean;
}) {
  return (
    <div
      className={
        center
          ? "flex flex-wrap items-baseline justify-center gap-x-4 gap-y-2 text-sm text-muted-foreground"
          : "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-sm text-muted-foreground"
      }
    >
      {children}
    </div>
  );
}
