// Which site deployment answers here: an older one, which a tab opened
// before a deploy still talks to, asks after a failed call whether it is
// out of date (src/lib/skew.ts). Only an id Vercel already exposes on every
// asset URL; null off Vercel.

export function GET() {
  return Response.json(
    { id: process.env.VERCEL_DEPLOYMENT_ID ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
