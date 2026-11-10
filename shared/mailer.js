import nodemailer from "nodemailer";
import { config, isProduction } from "../config/env.js";

/**
 * Transactional mail.
 *
 * With SMTP configured, mail goes out through it. Without SMTP_HOST the mail
 * is printed to the server console instead, which keeps password reset and
 * email change testable on a laptop. `isDeliveryConfigured` lets callers
 * decide whether it is safe to echo a token back in development.
 */

let transporter = null;

export const isDeliveryConfigured = () => Boolean(config.mail.host);

/** True when tokens may be returned in API responses (dev without SMTP). */
export const shouldExposeDevToken = () => !isProduction && !isDeliveryConfigured();

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: config.mail.user
        ? { user: config.mail.user, pass: config.mail.password }
        : undefined,
    });
  }
  return transporter;
};

export const sendMail = async ({ to, subject, text }) => {
  if (!isDeliveryConfigured()) {
    if (isProduction) {
      console.warn(`[mail] SMTP_HOST is not set; "${subject}" to ${to} was NOT sent`);
    } else if (process.env.MAIL_LOG !== "silent") {
      console.log(`[mail:dev] to=${to} subject="${subject}"\n${text}\n`);
    }
    return { delivered: false };
  }
  await getTransporter().sendMail({ from: config.mail.from, to, subject, text });
  return { delivered: true };
};
