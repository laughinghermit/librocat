/**
 * Email through Resend: the sign-up verification and password-reset codes
 * (Better Auth's emailOTP plugin, convex/auth.ts; text and HTML, Reply-To
 * support) and Libro's weekly report
 * (convex/report.ts). Env: AUTH_RESEND_KEY. Sender: librocat
 * <mail@librocat.com>.
 */

import { Resend } from "resend";
import { site } from "../src/lib/site";

type CodeType = "sign-in" | "email-verification" | "forget-password" | "change-email";

/** How long an emailed code lasts: emailOTP's expiresIn (convex/auth.ts), Better Auth's default. */
export const CODE_EXPIRES_IN_SECONDS = 300;

// What each code is for: the subject's noun, and the first line (also the
// preheader), which says why the person got it.
const KINDS: Record<CodeType, { noun: string; why: string }> = {
  "sign-in": {
    noun: "sign-in code",
    why: "You're signing in to librocat. Enter this code to continue:",
  },
  "email-verification": {
    noun: "verification code",
    why: "You're creating a librocat account. Enter this code to confirm your email:",
  },
  "forget-password": {
    noun: "password reset code",
    why: "You're resetting your librocat password. Enter this code to choose a new one:",
  },
  "change-email": {
    noun: "verification code",
    why: "You're changing the email on your librocat account. Enter this code to confirm it:",
  },
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * A code email, text and HTML saying the same: why it came, the code on its
 * own line, how long it lasts, what to do if it wasn't asked for, and who
 * sent it. The code leads the subject, as big senders do, so it reads in
 * the inbox list. Plain HTML (no tables, images, links but the site, or
 * outside CSS) that Outlook renders as written. The text keeps the code on
 * a line of its own: browser/support.ts `emailedCode` reads it from there.
 */
export function codeEmail(
  type: CodeType,
  code: string,
): { subject: string; text: string; html: string } {
  const { noun, why } = KINDS[type];
  const minutes = Math.round(CODE_EXPIRES_IN_SECONDS / 60);
  const expires = `It expires in ${minutes} minutes.`;
  const ignore = "If you didn't ask for this, you can ignore this email.";
  const url = "https://librocat.com";
  const text = [
    why,
    "",
    code,
    "",
    expires,
    "",
    ignore,
    "",
    "--",
    `librocat · ${url}`,
    site.company,
    "",
  ].join("\n");
  const html = [
    "<!DOCTYPE html>",
    '<html lang="en">',
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${esc(`${code} is your librocat ${noun}`)}</title></head>`,
    '<body style="margin:0;padding:0;background:#ffffff">',
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(why)}</div>`,
    "<div style=\"max-width:480px;margin:0 auto;padding:32px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#141B26;background:#ffffff\">",
    '<p style="margin:0 0 24px;font-size:18px;font-weight:600;color:#1F744F">librocat</p>',
    `<p style="margin:0 0 16px">${esc(why)}</p>`,
    `<p style="margin:0 0 16px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,'Courier New',monospace;font-size:32px;line-height:40px;font-weight:700;letter-spacing:6px;color:#141B26;user-select:all">${esc(code)}</p>`,
    `<p style="margin:0 0 16px">${esc(expires)}</p>`,
    `<p style="margin:0 0 32px">${esc(ignore)}</p>`,
    `<p style="margin:0;font-size:13px;line-height:20px;color:#6b7280">librocat · <a href="${url}" style="color:#6b7280">${url}</a><br>${esc(site.company)}</p>`,
    "</div>",
    "</body>",
    "</html>",
  ].join("\n");
  return { subject: `${code} is your librocat ${noun}`, text, html };
}

export type Email = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Where a reply goes: support's mailbox for the code emails. */
  replyTo?: string;
  headers?: Record<string, string>;
};

/**
 * Send one email. Local development has no Resend account (docs/cloud.md
 * §Local development): with AUTH_DEV_LOG_CODES=1 and no key, the email goes
 * to the Convex log instead of an inbox. Never set that on prod.
 */
/** The owner's addresses (LIBROCAT_FUNNEL_EMAIL, comma-separated): unset, none. */
export function ownerAddresses(): string[] {
  return (process.env.LIBROCAT_FUNNEL_EMAIL ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** How long to wait before each new try of an email Resend refused as too fast (429). */
export const RETRY_DELAYS_MS = [1_000, 3_000];

export async function sendEmail(
  email: Email,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<void> {
  // Reserved names (RFC 2606 and 6761) never take mail, so sending only
  // bounces, which counts against the sender: the test accounts' addresses.
  if (/\.(test|example|invalid|localhost)$/i.test(email.to.trim())) {
    console.log(`[skipped] email to ${email.to}: ${email.subject}`);
    return;
  }
  const key = process.env.AUTH_RESEND_KEY;
  if (!key && process.env.AUTH_DEV_LOG_CODES === "1") {
    console.log(`[dev] email to ${email.to}: ${email.subject}\n${email.text}`);
    return;
  }
  if (!key) throw new Error("AUTH_RESEND_KEY is not set: cannot send the email");
  const resend = new Resend(key);
  // Resend takes 10 requests a second per team; past that it answers 429.
  for (let attempt = 0; ; attempt++) {
    const { error } = await resend.emails.send({
      from: "librocat <mail@librocat.com>",
      to: [email.to],
      subject: email.subject,
      text: email.text,
      ...(email.html ? { html: email.html } : {}),
      ...(email.replyTo ? { replyTo: email.replyTo } : {}),
      ...(email.headers ? { headers: email.headers } : {}),
    });
    if (!error) return;
    const delay = RETRY_DELAYS_MS[attempt];
    if (error.statusCode !== 429 || delay === undefined) {
      throw new Error(`Resend could not send the email: ${error.message}`);
    }
    await wait(delay);
  }
}

export async function sendAuthCode(email: string, code: string, type: CodeType): Promise<void> {
  await sendEmail({ to: email, ...codeEmail(type, code), replyTo: site.contact });
}
