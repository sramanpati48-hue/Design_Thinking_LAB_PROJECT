import "server-only";

import { env } from "@/lib/env";

/**
 * Outbound email.
 *
 * In development `EMAIL_PROVIDER=console` prints the message to the terminal
 * instead of sending it. That means no mail account, no API key and no network
 * are needed to sign up and test the full OTP flow — which also means the demo
 * still works if campus wifi dies during a viva.
 */
export type Mail = {
  to: string;
  subject: string;
  text: string;
};

export async function sendMail(mail: Mail): Promise<void> {
  if (env.EMAIL_PROVIDER === "console") {
    const rule = "─".repeat(62);
    console.log(
      [
        "",
        rule,
        `  EMAIL (not actually sent — EMAIL_PROVIDER=console)`,
        `  To:      ${mail.to}`,
        `  Subject: ${mail.subject}`,
        rule,
        mail.text,
        rule,
        "",
      ].join("\n"),
    );
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    // Deliberately does not include the message body in the thrown error —
    // it may contain a one-time code, and errors end up in logs.
    throw new Error(`Email delivery failed (${response.status}): ${detail.slice(0, 200)}`);
  }
}

/** Copy for the one-time code email, kept in one place. */
export function otpMail(
  email: string,
  otp: string,
  type: "sign-in" | "email-verification" | "forget-password" | "change-email",
): Mail {
  const purpose: Record<typeof type, string> = {
    "sign-in": "sign in to CampusCart",
    "email-verification": "verify your CampusCart account",
    "forget-password": "reset your CampusCart password",
    "change-email": "confirm your new email address",
  };

  return {
    to: email,
    subject: `${otp} is your CampusCart code`,
    text: [
      `Your code to ${purpose[type]} is:`,
      "",
      `    ${otp}`,
      "",
      "It expires in 10 minutes and can only be used once.",
      "If you didn't ask for this, you can ignore this email — nobody can",
      "sign in without the code.",
      "",
      "— CampusCart",
    ].join("\n"),
  };
}
