/**
 * Identity for librocat: Better Auth, running inside this Convex deployment
 * (@convex-dev/better-auth, installed locally under convex/betterAuth).
 *
 * One identity serves both doors:
 * - The dashboard: email + password, with an emailed code to verify the
 *   address and to reset the password (Resend, convex/email.ts).
 * - The remote MCP: Better Auth is also the OAuth 2.1 authorization server
 *   for https://librocat.com/mcp. An agent (Claude Code, Codex, Grok Build, ...)
 *   registers itself (dynamic client registration), the user signs in and
 *   approves on /consent, and the agent receives a short-lived JWT access
 *   token for the MCP resource plus a refresh token. No API token to copy.
 *
 * HTTP: Better Auth answers under /api/auth/* on the Convex site
 * (convex/http.ts); the Next.js app proxies the same paths on librocat.com.
 * Env on the deployment: SITE_URL (the public origin), BETTER_AUTH_SECRET,
 * AUTH_RESEND_KEY. LIBROCAT_LOCAL=1 (./librocat on a machine with no email
 * service): sign-up needs no emailed code.
 */

import { oauthProvider } from "@better-auth/oauth-provider";
import { type AuthFunctions, createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { APIError } from "better-auth/api";
import { type BetterAuthOptions, betterAuth } from "better-auth/minimal";
import { emailOTP, type Jwk, type JwtOptions, jwt } from "better-auth/plugins";
import { components, internal } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { forgetAgent } from "./agents";
import authConfig from "./auth.config";
import authSchema from "./betterAuth/schema";
import { CODE_EXPIRES_IN_SECONDS, sendAuthCode } from "./email";
import { ensureWorkspace } from "./membership";

const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";

/** ./librocat with no email service: an address is taken as given, with no code. */
const verifyEmail = process.env.LIBROCAT_LOCAL !== "1";

/** The protected resource MCP access tokens are bound to (their `aud`). */
export const mcpResource = () => `${siteUrl}/mcp`;

/** The OAuth issuer: the `iss` of an MCP access token. */
export const oauthIssuer = () => `${siteUrl}/api/auth`;

const authFunctions: AuthFunctions = internal.auth;

export const authComponent = createClient<DataModel, typeof authSchema>(components.betterAuth, {
  local: { schema: authSchema },
  authFunctions,
  triggers: {
    // Every user gets a workspace the moment the account exists, so an agent
    // approved right after sign-up finds its library ready.
    user: {
      onCreate: async (ctx, user) => void (await ensureWorkspace(ctx, user._id, user.name)),
    },
    // Connect's list of agents (convex/agents.ts): a row once an agent's
    // grant is saved, gone with the grant.
    oauthConsent: {
      onCreate: async (ctx, consent) => {
        if (!consent.userId) return;
        await ctx.scheduler.runAfter(0, internal.agents.connected, {
          userId: consent.userId,
          clientId: consent.clientId,
        });
      },
      onDelete: async (ctx, consent) => {
        if (consent.userId) await forgetAgent(ctx, consent.userId, consent.clientId);
      },
    },
  },
});

// The trigger runners the component calls into (authFunctions above).
export const { onCreate, onUpdate, onDelete } = authComponent.triggersApi();

/**
 * The signing keys, with their dates as Dates. The Convex adapter reads
 * Better Auth dates back as numbers, and the JWT plugin picks the newest key
 * with `createdAt.getTime()`: harmless with one key, a TypeError on every
 * signature once there are two (two first sign-ins at the same moment each
 * create one), and then no agent can get a token. The Convex plugin carries
 * the same workaround for its own keys (@convex-dev/better-auth
 * plugins/convex, "remove when date parsing for jwks adapter is fixed
 * upstream").
 */
const jwksWithDates: NonNullable<JwtOptions["adapter"]> = {
  getJwks: async (ctx) => {
    const keys = await ctx.context.adapter.findMany<Jwk>({ model: "jwks" });
    return keys.map((key) => ({
      ...key,
      createdAt: new Date(key.createdAt),
      ...(key.expiresAt ? { expiresAt: new Date(key.expiresAt) } : {}),
    }));
  },
};

/**
 * BETTER_AUTH_SECRET, required to serve a request. Without it Better Auth
 * would fall back to its public default secret and encrypt the signing keys
 * with it, keys that stop decrypting once the real secret is set. Static
 * instances (route registration, schema generation) run with no request and
 * no secret; anything that serves one fails closed instead.
 */
function authSecret(ctx: GenericCtx<DataModel>): string | undefined {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret || !("runQuery" in ctx)) return secret;
  throw new Error("BETTER_AUTH_SECRET is not set on this Convex deployment");
}

export const createAuthOptions = (ctx: GenericCtx<DataModel>) =>
  ({
    baseURL: siteUrl,
    secret: authSecret(ctx),
    database: authComponent.adapter(ctx),
    // The JWT plugin's own session-to-JWT endpoint: not used (the Convex
    // plugin mints the dashboard's token), and easy to confuse with the
    // OAuth token endpoint, /oauth2/token. And sign-in with an emailed code
    // alone: the dashboard signs in with a password, and the code only
    // verifies the address (the security page says so).
    disabledPaths: ["/token", "/sign-in/email-otp"],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: verifyEmail,
      minPasswordLength: 8,
    },
    // An address longer than RFC 5321's 254 characters can never receive
    // its code, so the account would wait forever.
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (user.email.length > 254) {
              throw new APIError("BAD_REQUEST", { message: "That email address is too long." });
            }
            return { data: user };
          },
        },
      },
    },
    // A sign-in with an unverified address sends a fresh code instead of a
    // dead end; verifying it signs the user in.
    emailVerification: { autoSignInAfterVerification: true, sendOnSignIn: verifyEmail },
    plugins: [
      // Required for Convex: mints the dashboard's session JWT.
      convex({ authConfig }),
      // Signs MCP access tokens. RS256, the one algorithm both Convex's
      // customJwt check and the Convex plugin accept, and the same key table.
      jwt({
        jwt: { issuer: oauthIssuer() },
        jwks: { keyPairConfig: { alg: "RS256" } },
        adapter: jwksWithDates,
      }),
      emailOTP({
        otpLength: 8,
        // The code emails state this, so it's set here, not left to the default.
        expiresIn: CODE_EXPIRES_IN_SECONDS,
        overrideDefaultEmailVerification: true,
        sendVerificationOnSignUp: verifyEmail,
        sendVerificationOTP: ({ email, otp, type }) => sendAuthCode(email, otp, type),
      }),
      oauthProvider({
        loginPage: "/sign-in",
        consentPage: "/consent",
        // The one protected resource: access tokens requested for it are JWTs
        // with this `aud`, and a `resource` naming anything else is refused
        // (invalid_target). Since 1.7 the resource is bound to the grant
        // (RFC 8707; GHSA-p2fr-6hmx-4528, the audit's "unbound resource"), and
        // keeping it ONE resource still means no token names another audience.
        // Better Auth seeds it as an oauthResource row on first use.
        resources: [mcpResource()],
        // Seed it once per Convex isolate, not on every request (each request
        // builds Better Auth with a new adapter).
        resourceSeedScope: "process",
        // Every client may ask for that one resource: there is nothing else to
        // tell clients apart by, and clients registered before 1.7 have no
        // oauthClientResource link, which per-client checks would require.
        enforcePerClientResources: false,
        // MCP clients register themselves (RFC 7591). Public clients
        // (`token_endpoint_auth_method: "none"`), no secret: the security comes
        // from PKCE and the user's consent.
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Agents on the person's machine (Claude Code, Cursor, Codex) register
        // a loopback or custom-scheme callback and often omit
        // `application_type`; 1.7's default ("web") would refuse them.
        clientRegistrationDefaultApplicationType: "infer",
        // An agent acting for a signed-in user: no machine-to-machine grant.
        grantTypes: ["authorization_code", "refresh_token"],
        scopes: ["openid", "profile", "email", "offline_access"],
      }),
    ],
  }) satisfies BetterAuthOptions;

export const createAuth = (ctx: GenericCtx<DataModel>) => betterAuth(createAuthOptions(ctx));
