import { AlertTriangle, RefreshCw } from "lucide-react";
import { ReloadNotice } from "@/components/reload-notice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { requestId, UPDATED } from "@/lib/convex-error";

/**
 * What went wrong, one way on every dashboard page: a destructive Alert.
 * A site deployment the backend moved past says to reload (src/lib/skew.ts);
 * Convex's redacted "[Request ID: …] Server Error" reads as a plain sentence,
 * its id kept small, for support.
 */
export function ErrorAlert({ children }: { children: React.ReactNode }) {
  if (children === UPDATED) {
    return (
      <Alert>
        <RefreshCw />
        <AlertDescription>
          <ReloadNotice />
        </AlertDescription>
      </Alert>
    );
  }
  const id = typeof children === "string" ? requestId(children) : null;
  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertDescription>
        {id ? (
          <>
            Something went wrong on our side. Please try again.{" "}
            <span className="text-xs text-muted-foreground">Request ID {id}</span>
          </>
        ) : (
          children
        )}
      </AlertDescription>
    </Alert>
  );
}
