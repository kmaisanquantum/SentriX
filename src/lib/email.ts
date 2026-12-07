// Minimal email abstraction. If SMTP is not configured the message is logged to the console
// (useful in local dev / staging) instead of being sent. No secrets are ever logged.
export type MailInput = { to: string; subject: string; text: string; html?: string };

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);
}

export async function sendMail(input: MailInput): Promise<{ delivered: boolean }> {
  if (!isSmtpConfigured()) {
    console.log(
      `\n[mail:console] SMTP not configured — email not sent.\n  To: ${input.to}\n  Subject: ${input.subject}\n  Body:\n${input.text}\n`,
    );
    return { delivered: false };
  }

  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });

  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
  return { delivered: true };
}

export function appUrl(path = ""): string {
  const base = (process.env.APP_URL ?? process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function sendInvitationEmail(to: string, name: string, token: string, companyName?: string) {
  const link = appUrl(`/set-password?token=${encodeURIComponent(token)}&type=INVITE`);
  await sendMail({
    to,
    subject: "You have been invited to SentriX",
    text: `Hello ${name},\n\nYou have been invited${
      companyName ? ` to join ${companyName} on` : " to"
    } SentriX. Set your password using the link below (valid for 7 days):\n\n${link}\n\nIf you did not expect this, you can ignore this email.`,
  });
}

export async function sendPasswordResetEmail(to: string, name: string, token: string) {
  const link = appUrl(`/set-password?token=${encodeURIComponent(token)}&type=RESET`);
  await sendMail({
    to,
    subject: "Reset your SentriX password",
    text: `Hello ${name},\n\nReset your SentriX password using the link below (valid for 1 hour):\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
  });
}

export async function sendRegistrationReceivedEmail(to: string, name: string, companyName: string) {
  await sendMail({
    to,
    subject: "Your SentriX registration is under review",
    text: `Hello ${name},\n\nThank you for registering ${companyName} on SentriX. Your application is now pending review by our platform team. We will be in touch once it has been approved.`,
  });
}

export async function sendCompanyApprovedEmail(to: string, name: string, companyName: string) {
  await sendMail({
    to,
    subject: `${companyName} has been approved on SentriX`,
    text: `Hello ${name},\n\n${companyName} has been approved. You can now sign in to your workspace at ${appUrl("/login")}.`,
  });
}
