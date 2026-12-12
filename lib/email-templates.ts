// HTML/text email bodies for account emails. Inline styles and tables only:
// email clients strip <style> blocks and flexbox, so the layout must be self-contained.

export type EmailTemplate = { subject: string; text: string; html: string };

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** User-controlled values (names, URLs with query strings) must never be interpolated raw. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const NAVY = "#0b1f3a";
const ACCENT = "#0e7490";

function signature() {
  return `<p style="margin:28px 0 0;font-size:13px;line-height:20px;color:#64748b;">— RNSIT Lost &amp; Found</p>`;
}

function layout(input: { heading: string; greeting: string; body: string; buttonLabel: string; url: string; note: string }): string {
  const href = escapeHtml(input.url);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(input.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">RNSIT Lost &amp; Found account email</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr><td style="background:${NAVY};padding:22px 32px;">
      <span style="font-family:${FONT};font-size:18px;font-weight:700;color:#ffffff;letter-spacing:0.2px;">RNSIT Lost &amp; Found</span>
    </td></tr>
    <tr><td style="padding:32px;">
      <h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:30px;color:#0f172a;">${escapeHtml(input.heading)}</h1>
      <p style="margin:0 0 8px;font-family:${FONT};font-size:15px;line-height:24px;color:#0f172a;">${input.greeting}</p>
      ${input.body}
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0;"><tr>
        <td style="border-radius:8px;background:${ACCENT};">
          <a href="${href}" style="display:inline-block;padding:12px 22px;font-family:${FONT};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(input.buttonLabel)}</a>
        </td>
      </tr></table>
      <p style="margin:0 0 6px;font-family:${FONT};font-size:13px;line-height:20px;color:#475569;">If the button does not work, copy this link into your browser:</p>
      <p style="margin:0 0 20px;font-family:${FONT};font-size:13px;line-height:20px;word-break:break-all;"><a href="${href}" style="color:${ACCENT};">${href}</a></p>
      <p style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:#64748b;">${escapeHtml(input.note)}</p>
      ${signature()}
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-family:${FONT};font-size:11px;line-height:18px;color:#94a3b8;">This is an automated message from the RNSIT Lost &amp; Found campus service. Please do not reply.</p>
</td></tr>
</table>
</body>
</html>`;
}

export function verificationEmail(input: { fullName?: string | null; url: string }): EmailTemplate {
  const name = (input.fullName ?? "").trim();
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi there,";
  const subject = "Verify your RNSIT Lost & Found account";
  const text = [
    name ? `Hi ${name},` : "Hi there,",
    "",
    "Confirm your college email to activate your RNSIT Lost & Found account. This link is valid for 24 hours:",
    "",
    input.url,
    "",
    "If you did not create an account, you can safely ignore this email.",
    "",
    "— RNSIT Lost & Found",
  ].join("\n");
  const html = layout({
    heading: "Verify your college email",
    greeting,
    body: `<p style="margin:0;font-family:${FONT};font-size:15px;line-height:24px;color:#334155;">Confirm your college email to activate your RNSIT Lost &amp; Found account. This link is valid for <strong>24 hours</strong>.</p>`,
    buttonLabel: "Verify my email",
    url: input.url,
    note: "If you did not create an account, you can safely ignore this email. Your address will not be activated without opening the link.",
  });
  return { subject, text, html };
}

export function passwordResetEmail(input: { fullName?: string | null; url: string }): EmailTemplate {
  const name = (input.fullName ?? "").trim();
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi there,";
  const subject = "Reset your RNSIT Lost & Found password";
  const text = [
    name ? `Hi ${name},` : "Hi there,",
    "",
    "We received a request to reset your RNSIT Lost & Found password. This link is valid for 1 hour:",
    "",
    input.url,
    "",
    "If you did not request a reset, you can ignore this email; your password will not change.",
    "",
    "— RNSIT Lost & Found",
  ].join("\n");
  const html = layout({
    heading: "Reset your password",
    greeting,
    body: `<p style="margin:0;font-family:${FONT};font-size:15px;line-height:24px;color:#334155;">We received a request to reset your RNSIT Lost &amp; Found password. This link is valid for <strong>1 hour</strong>.</p>`,
    buttonLabel: "Choose a new password",
    url: input.url,
    note: "If you did not request a reset, you can safely ignore this email; your password will not change. If you keep receiving these messages, contact the administrators.",
  });
  return { subject, text, html };
}
