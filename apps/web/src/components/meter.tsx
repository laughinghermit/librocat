import { Progress, ProgressLabel } from "@/components/ui/progress";

/** How much of a limit is used: amber from 80%, red from 95%. */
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
      <span className="ml-auto text-sm text-muted-foreground tabular-nums">
        {format(used)} of {format(limit)}
      </span>
    </Progress>
  );
}
