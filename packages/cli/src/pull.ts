/**
 * ./librocat pull: download your library from librocat.com, for Import on
 * the local one. Signs in the way an agent does (OAuth with PKCE, in the
 * browser: no password here), then fetches the dashboard's Export with that
 * token: the library part, then each file part.
 */

import { createHash, randomBytes } from "node:crypto";
import * as fs from "node:fs";
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import * as path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { type Config, homeDir } from "./local.ts";
import { openBrowser } from "./run.ts";

const b64url = (buf: Buffer) => buf.toString("base64url");

type Metadata = {
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint: string;
};

async function json<T>(res: Response, what: string): Promise<T> {
  if (!res.ok) throw new Error(`${what} answered HTTP ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

/** An access token for `from`'s MCP, from the person's approval in the browser. */
async function signIn(from: string): Promise<string> {
  const meta = await json<Metadata>(
    await fetch(`${from}/.well-known/oauth-authorization-server`),
    "The sign-in metadata",
  );
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const redirect = `http://127.0.0.1:${(server.address() as AddressInfo).port}/callback`;
  try {
    const client = await json<{ client_id: string }>(
      await fetch(meta.registration_endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_name: "librocat pull",
          redirect_uris: [redirect],
          grant_types: ["authorization_code"],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
        }),
      }),
      "Registering",
    );
    const verifier = b64url(randomBytes(32));
    const state = b64url(randomBytes(16));
    const resource = `${from}/mcp`;
    const authorize = new URL(meta.authorization_endpoint);
    for (const [k, v] of Object.entries({
      response_type: "code",
      client_id: client.client_id,
      redirect_uri: redirect,
      scope: "openid",
      state,
      code_challenge: b64url(createHash("sha256").update(verifier).digest()),
      code_challenge_method: "S256",
      resource,
    })) {
      authorize.searchParams.set(k, v);
    }
    const code = new Promise<string>((resolve, reject) => {
      server.on("request", (req, res) => {
        const url = new URL(req.url ?? "/", redirect);
        if (url.pathname !== "/callback") return void res.writeHead(404).end();
        const got = url.searchParams.get("code");
        const ok = got && url.searchParams.get("state") === state;
        res.writeHead(ok ? 200 : 400, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(ok ? "librocat: signed in. You can close this tab." : "librocat: sign-in failed.");
        if (ok) resolve(got);
        else reject(new Error(url.searchParams.get("error_description") ?? "sign-in failed"));
      });
    });
    console.log(`Sign in to ${from} in your browser. If it didn't open:\n  ${authorize}`);
    openBrowser(authorize.toString());
    const token = await json<{ access_token: string }>(
      await fetch(meta.token_endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: await code,
          redirect_uri: redirect,
          client_id: client.client_id,
          code_verifier: verifier,
          resource,
        }),
      }),
      "The token request",
    );
    return token.access_token;
  } finally {
    server.close();
  }
}

/** Save one download; its name is the one Export gives it. */
async function download(url: string, token: string, dir: string): Promise<string> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok || !res.body)
    throw new Error(`${url} answered HTTP ${res.status}: ${await res.text()}`);
  const name =
    /filename="([^"/\\]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ??
    "librocat-okf-export.zip";
  const body = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream);
  await pipeline(body, fs.createWriteStream(path.join(dir, name)));
  return name;
}

type FilePart = { from: string; to: string };

export async function pull() {
  const home = homeDir();
  let local: Config | undefined;
  try {
    local = JSON.parse(fs.readFileSync(path.join(home, "config.json"), "utf8")) as Config;
  } catch {
    // Not run here yet: the download still works, Import waits.
  }
  // Where the library comes from; another address only for testing.
  const from = (process.env.LIBROCAT_PULL_FROM || "https://librocat.com").replace(/\/$/, "");
  const token = await signIn(from);
  const dir = path.join(home, "pull", new Date().toISOString().replace(/[:.]/g, "-"));
  fs.mkdirSync(dir, { recursive: true });
  const { parts } = await json<{ parts: FilePart[] }>(
    await fetch(`${from}/dashboard/export?parts`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    "Listing the export's parts",
  );
  console.log(
    `Downloading the library${parts.length ? ` and ${parts.length} file part(s)` : ""}...`,
  );
  const names = [await download(`${from}/dashboard/export`, token, dir)];
  for (const [i, part] of parts.entries()) {
    const q = new URLSearchParams({ ...part, part: String(i + 1), of: String(parts.length) });
    names.push(await download(`${from}/dashboard/export?${q}`, token, dir));
  }
  console.log(`\nSaved to ${dir}:\n${names.map((n) => `  ${n}`).join("\n")}`);
  const library = `${local?.siteUrl ?? "your local librocat"}/dashboard/library`;
  console.log(
    `\nNow, on ${library}, choose Import and pick ${names.length > 1 ? "all of them" : "it"}. ` +
      "Each concept's history and the change requests come too; this is a copy: nothing syncs afterwards.",
  );
  if (local) openBrowser(library);
  else console.log("Start it first with ./librocat.");
}
