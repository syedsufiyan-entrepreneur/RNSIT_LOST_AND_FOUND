import nodemailer, { type Transporter } from "nodemailer";

/** True only when a real SMTP host is configured. */
export const mailConfigured = () => !!process.env.SMTP_HOST;

/** Sender address: EMAIL_FROM wins, then the legacy MAIL_FROM, then the SMTP user. */
const fromAddress = () =>
  process.env.EMAIL_FROM ?? process.env.MAIL_FROM ?? process.env.SMTP_USER ?? "RNSIT Lost & Found <no-reply@localhost>";

// Build the transport once per process instead of once per message.
let cached: Transporter | null = null;
function transport(): Transporter {
  if (cached) return cached;
  const port = Number(process.env.SMTP_PORT ?? 587);
  cached = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return cached;
}

export type MailMessage = { to: string; subject: string; text: string; html?: string };

/**
 * Sends an email through SMTP. When SMTP is not configured this only prints the
 * message in development; in production it throws so callers fail loudly instead
 * of silently "sending" verification/reset links to the server logs.
 */
export async function sendMail(message: MailMessage): Promise<void> {
  if (!mailConfigured()) {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP is not configured");
    console.log(`\n[DEV EMAIL — SMTP not configured]\nTo: ${message.to}\nSubject: ${message.subject}\n${message.text}\n`);
    return;
  }
  await transport().sendMail({
    from: fromAddress(),
    to: message.to,
    subject: message.subject,
    text: message.text,
    ...(message.html ? { html: message.html } : {}),
  });
}
