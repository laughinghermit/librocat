"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/nav-button-link";
import { ReloadNotice } from "@/components/reload-notice";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { agentMark } from "@/lib/agent-policy";
import { isSkewError } from "@/lib/convex-error";

/**
 * Whether this page's deployment is behind the live one: a tab stays on the
 * deployment it loaded, and its calls can fail once the backend moves on.
 * Asked only after a failure; false off Vercel or when unsure.
 */
async function behind(): Promise<boolean> {
  const mine = process.env.LIBROCAT_DEPLOYMENT;
  if (!mine) return false;
  try {
    const res = await fetch("/api/deployment", { cache: "no-store" });
    const { id } = (await res.json()) as { id?: unknown };
    return typeof id === "string" && id !== mine;
  } catch {
    return false;
  }
}

/**
 * A page that failed, inside the dashboard: the sidebar stays, and "Try
 * again" fetches the page anew (Next 16's `retry`). Shaped like not-found.tsx.
 * A page from a site deployment the backend moved past says to reload.
 */
export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const [updated, setUpdated] = useState(() => isSkewError(error));
  useEffect(() => {
    console.error(error);
    if (!isSkewError(error)) behind().then(setUpdated);
  }, [error]);
  if (updated) {
    return (
      <div className="pt-section">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <RefreshCw />
            </EmptyMedia>
            <EmptyDescription>
              <ReloadNotice />
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }
  return (
    <div className="pt-section">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertTriangle />
          </EmptyMedia>
          <EmptyTitle>This page didn't load</EmptyTitle>
          <EmptyDescription>
            Something went wrong on our side. Try again, or go back to the Library.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex gap-2">
            <Button onClick={() => retry()} {...agentMark("nav.reload")}>
              Try again
            </Button>
            <ButtonLink href="/dashboard" variant="outline" prefetch={false}>
              Back to the Library
            </ButtonLink>
          </div>
          {error.digest && <p className="text-xs text-muted-foreground">Error ID {error.digest}</p>}
        </EmptyContent>
      </Empty>
    </div>
  );
}
