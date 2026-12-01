import { Brand } from "@/components/brand";

/**
 * The page around sign-in, sign-up, reset, consent, and an invite: the brand
 * above one narrow column, centered on a plain page, with no card.
 */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Brand className="self-center" />
        {children}
      </div>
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
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-balance text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}
