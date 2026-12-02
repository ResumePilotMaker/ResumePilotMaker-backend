import nodemailer from "nodemailer";
import { config, isProduction } from "../config/env.js";

let transporter = null;

export const isDeliveryConfigured = () => Boolean(config.mail.host);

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
