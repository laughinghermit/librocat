/** Sending email (convex/email.ts): the code emails, and a send Resend refuses as too fast is tried again. */
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const send = vi.fn();
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

const { RETRY_DELAYS_MS, sendEmail } = await import("../convex/email");
const email = { to: "a@example.com", subject: "Hi", text: "Hello" };
const tooFast = { data: null, error: { statusCode: 429, message: "Too many requests" } };

beforeEach(() => {
  vi.stubEnv("AUTH_RESEND_KEY", "re_test");
  send.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

test("a 429 is tried again after 1 s, then 3 s", async () => {
  send.mockResolvedValueOnce(tooFast).mockResolvedValueOnce(tooFast);
  send.mockResolvedValueOnce({ data: { id: "1" }, error: null });
  const waited: number[] = [];
  await sendEmail(email, async (ms) => {
    waited.push(ms);
  });
  expect(send).toHaveBeenCalledTimes(3);
  expect(waited).toEqual(RETRY_DELAYS_MS);
});

test("past the retries, or for any other error, the send fails with why", async () => {
  send.mockResolvedValue(tooFast);
  await expect(sendEmail(email, async () => {})).rejects.toThrow(/Too many requests/);
  expect(send).toHaveBeenCalledTimes(3);
  send.mockReset();
  send.mockResolvedValue({ data: null, error: { statusCode: 422, message: "Bad address" } });
  await expect(sendEmail(email, async () => {})).rejects.toThrow(/Bad address/);
  expect(send).toHaveBeenCalledTimes(1);
});

const { codeEmail, sendAuthCode } = await import("../convex/email");
const TYPES = ["sign-in", "email-verification", "forget-password", "change-email"] as const;

test("each code email has text and HTML with the code, the true expiry, and the code first in the subject", () => {
  for (const type of TYPES) {
    const { subject, text, html } = codeEmail(type, "12345678");
    expect(subject).toMatch(
      /^12345678 is your librocat (verification|sign-in|password reset) code$/,
    );
    for (const body of [text, html]) {
      expect(body).toContain("12345678");
      expect(body).toContain("It expires in 5 minutes.");
      expect(body).toContain("you can ignore this email");
      expect(body).toContain("Laughing Hermit, Inc.");
    }
    expect(text).toMatch(/^12345678$/m);
    expect(html).toContain('<html lang="en">');
    expect(html).not.toMatch(/<img|<table|<link|<script/i);
  }
  expect(codeEmail("forget-password", "1").subject).toBe("1 is your librocat password reset code");
});

test("the HTML escapes what it is given", () => {
  const { html } = codeEmail("sign-in", '<b>"1"&</b>');
  expect(html).not.toContain("<b>");
  expect(html).toContain("&#60;b&#62;&#34;1&#34;&#38;&#60;/b&#62;");
});

test("a code email goes out with text, HTML, and Reply-To support", async () => {
  send.mockResolvedValue({ data: { id: "1" }, error: null });
  await sendAuthCode("a@librocat.com", "12345678", "email-verification");
  const sent = send.mock.calls[0]?.[0];
  expect(sent.subject).toBe("12345678 is your librocat verification code");
  expect(sent.replyTo).toBe("support@librocat.com");
  expect(sent.text).toContain("12345678");
  expect(sent.html).toContain("12345678");
});
