import { describe, it, expect, afterEach, vi } from "vitest";
import { escapeHtml, passwordResetEmail, verificationEmail } from "@/lib/email-templates";
import { mailConfigured, sendMail } from "@/lib/mail";

describe("email templates", () => {
  it("escapes user-controlled HTML", () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')">&`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;",
    );
  });

  it("builds a verification email with a greeting, link and plain-text fallback", () => {
    const url = "https://lost.example.edu/auth/verify?token=abc123";
    const mail = verificationEmail({ fullName: "Asha Rao", url });
    expect(mail.subject).toMatch(/verify/i);
    expect(mail.text).toContain(url);
    expect(mail.text).toContain("Hi Asha Rao,");
    expect(mail.html).toContain(`href="${url}"`);
    expect(mail.html).toContain("Hi Asha Rao,");
    expect(mail.html).toContain("24 hours");
  });

  it("escapes a hostile display name in both bodies", () => {
    const mail = verificationEmail({ fullName: `<script>alert(1)</script>`, url: "https://x.test/v?t=1" });
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.text).toContain("<script>"); // plain text needs no escaping
  });

  it("falls back to a neutral greeting and includes the reset link", () => {
    const url = "https://lost.example.edu/reset-password?token=xyz";
    const mail = passwordResetEmail({ fullName: null, url });
    expect(mail.subject).toMatch(/reset/i);
    expect(mail.text).toContain("Hi there,");
    expect(mail.text).toContain(url);
    expect(mail.html).toContain(`href="${url}"`);
    expect(mail.html).toContain("1 hour");
  });
});

describe("mail sender", () => {
  const originalHost = process.env.SMTP_HOST;

  afterEach(() => {
    vi.unstubAllEnvs();
    if (originalHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = originalHost;
    vi.restoreAllMocks();
  });

  it("reports configured only when SMTP_HOST is present", () => {
    delete process.env.SMTP_HOST;
    expect(mailConfigured()).toBe(false);
    process.env.SMTP_HOST = "smtp.test";
    expect(mailConfigured()).toBe(true);
  });

  it("prints instead of sending outside production", async () => {
    delete process.env.SMTP_HOST;
    vi.stubEnv("NODE_ENV", "development");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await expect(sendMail({ to: "a@rnsit.ac.in", subject: "Hi", text: "Body" })).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledOnce();
  });

  it("fails loudly in production when SMTP is missing", async () => {
    delete process.env.SMTP_HOST;
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(console, "log").mockImplementation(() => {});
    await expect(sendMail({ to: "a@rnsit.ac.in", subject: "Hi", text: "Body" })).rejects.toThrow(/SMTP is not configured/);
  });
});
