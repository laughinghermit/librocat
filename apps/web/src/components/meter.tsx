import { Progress, ProgressLabel } from "@/components/ui/progress";

/**
 * How much of a limit is used, as one compact row: the name, the bar, and
 * the count (on a phone, the bar under them). Amber from 80%, red from 95%.
 * Meters stack in a `Meters`.
 */
export function Meter({
  label,
  used,
  limit,
  format,
}: {
  label: string;
  used: number;
  limit: number;
  format: (n: number) => string;
}) {
  const pct = limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));
  return (
    <Progress value={pct} tone={pct >= 95 ? "destructive" : pct >= 80 ? "warning" : "default"}>
      <ProgressLabel>{label}</ProgressLabel>
      {/* A plain count, not ProgressValue: a server page can't hand it a formatter. */}
      <span className="ml-auto text-sm text-muted-foreground tabular-nums md:order-last">
        {format(used)} of {format(limit)}
      </span>
    </Progress>
  );
}

/** A section's meters, one under the other. */
export function Meters({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-block">{children}</div>;
}
