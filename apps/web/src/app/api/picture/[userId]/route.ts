// A person's own picture (convex/avatars.ts), for the signed-in viewer: the
// person themself, or someone who shares a library with them. No storage URL
// leaves Convex; anyone else, or no session, gets a 404. The address the
// dashboard uses carries `?v=` (workspaces.me, team.overview), new with each
// picture, so the browser keeps one it showed for an hour and asks at once for a new one.

import { fetchAction } from "convex/nextjs";
import { getToken } from "@/lib/auth-server";
import { api } from "../../../../../convex/_generated/api";

const none = () =>
  new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const token = await getToken();
  if (!token || !process.env.NEXT_PUBLIC_CONVEX_URL) return none();
  const found = await fetchAction(api.avatars.picture, { userId }, { token }).catch(() => null);
  if (!found) return none();
  return new Response(found.bytes, {
    headers: {
      "Content-Type": found.contentType,
      "Content-Length": String(found.bytes.byteLength),
      // The viewer's own browser only, for an hour (someone who no longer shares a
      // library stops seeing it then); a new picture has a new address.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
