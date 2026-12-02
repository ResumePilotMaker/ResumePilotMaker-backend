import bcrypt from "bcrypt";
import { config } from "../../config/env.js";
import { withTransaction } from "../../db/pool.js";
import { AppError } from "../../shared/AppError.js";
import { sendMail, shouldExposeDevToken } from "../../shared/mailer.js";
import * as userRepository from "../auth/user.repository.js";
import * as tokenRepository from "../auth/userToken.repository.js";
import { TOKEN_TYPES } from "../auth/userToken.repository.js";
import { normalizeEmail } from "../auth/user.model.js";
import { signToken } from "../auth/auth.service.js";

const SALT_ROUNDS = 10;

const devTokenField = (token) => (shouldExposeDevToken() ? { dev_token: token } : {});

export const getProfile = async (userId) => {
  const user = await userRepository.findPublicById(userId);
  if (!user) throw AppError.notFound("User not found");
  return user;
};

export const updateProfile = async (userId, changes) => {
  const user = await userRepository.updateProfile(userId, changes);
  if (!user) throw AppError.notFound("User not found");
  return user;
};

const setPassword = async (userId, newPassword, connection = null) => {
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const changedAt = new Date();
  await userRepository.updatePassword(userId, passwordHash, changedAt, connection);
  await tokenRepository.revokeAll(userId, TOKEN_TYPES.PASSWORD_RESET, connection);
  return signToken(userId, changedAt);
};

export const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.notFound("User not found");

  const matches = await bcrypt.compare(currentPassword, user.password);
  if (!matches) {
    throw AppError.badRequest("Current password is incorrect");
  }
  if (await bcrypt.compare(newPassword, user.password)) {
    throw AppError.badRequest("New password must be different from the current password");
  }

  const token = await setPassword(userId, newPassword);
  await sendMail({
    to: user.email,
    subject: "Your ResumePilot password was changed",
    text: `Hi ${user.name},\n\nYour password was just changed. If this wasn't you, reset your password immediately.\n`,
  });
  return { token };
};

export const requestPasswordReset = async (email) => {
  const user = await userRepository.findByEmail(normalizeEmail(email));
  if (!user) {
    return {};
  }

  const { token, expiresAt } = await tokenRepository.issue({
    userId: user._id,
    type: TOKEN_TYPES.PASSWORD_RESET,
    ttlMinutes: config.tokens.passwordResetTtlMinutes,
  });
  const link = `${config.appUrl}/reset-password?token=${token}`;
  await sendMail({
    to: user.email,
    subject: "Reset your ResumePilot password",
    text: `Hi ${user.name},\n\nUse this link to reset your password (valid until ${expiresAt.toISOString()}):\n${link}\n\nIf you didn't request this, ignore this email.\n`,
  });
  return devTokenField(token);
};

export const resetPassword = async ({ token, newPassword }) => {
  const row = await tokenRepository.findValid(token, TOKEN_TYPES.PASSWORD_RESET);
  if (!row) {
    throw AppError.badRequest("Reset token is invalid or has expired");
  }
  const user = await userRepository.findPublicById(row.user_id);
  if (!user) {
    throw AppError.badRequest("Reset token is invalid or has expired");
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const changedAt = new Date();

  await withTransaction(async (connection) => {
    if (!(await tokenRepository.consume(row.id, connection))) {
      throw AppError.badRequest("Reset token is invalid or has expired");
    }
    await userRepository.updatePassword(user._id, passwordHash, changedAt, connection);
    await tokenRepository.revokeAll(user._id, TOKEN_TYPES.PASSWORD_RESET, connection);
  });

  return { user };
};

export const requestEmailChange = async (userId, { newEmail, password }) => {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.notFound("User not found");

  if (!(await bcrypt.compare(password, user.password))) {
    throw AppError.badRequest("Password is incorrect");
  }
  const email = normalizeEmail(newEmail);
  if (email === user.email) {
    throw AppError.badRequest("New email must be different from the current email");
  }
  if (await userRepository.existsByEmail(email)) {
    throw AppError.conflict("Email is already in use");
  }

  const { token, expiresAt } = await tokenRepository.issue({
    userId,
    type: TOKEN_TYPES.EMAIL_CHANGE,
    ttlMinutes: config.tokens.emailChangeTtlMinutes,
    newEmail: email,
  });
  const link = `${config.appUrl}/confirm-email?token=${token}`;
  await sendMail({
    to: email,
    subject: "Confirm your new ResumePilot email",
    text: `Hi ${user.name},\n\nConfirm this address for your ResumePilot account (valid until ${expiresAt.toISOString()}):\n${link}\n`,
  });
  return { pending_email: email, expires_at: expiresAt, ...devTokenField(token) };
};

export const confirmEmailChange = async (token) => {
  const row = await tokenRepository.findValid(token, TOKEN_TYPES.EMAIL_CHANGE);
  if (!row || !row.new_email) {
    throw AppError.badRequest("Email confirmation token is invalid or has expired");
  }
  if (await userRepository.existsByEmail(row.new_email)) {
    throw AppError.conflict("Email is already in use");
  }

  const before = await userRepository.findPublicById(row.user_id);
  if (!before) throw AppError.badRequest("Email confirmation token is invalid or has expired");

  let user;
  try {
    user = await withTransaction(async (connection) => {
      if (!(await tokenRepository.consume(row.id, connection))) {
        throw AppError.badRequest("Email confirmation token is invalid or has expired");
      }
      return userRepository.updateEmail(row.user_id, row.new_email, connection);
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") throw AppError.conflict("Email is already in use");
    throw error;
  }
  await sendMail({
    to: before.email,
    subject: "Your ResumePilot email was changed",
    text: `Hi ${before.name},\n\nYour account email was changed to ${user.email}. If this wasn't you, contact support.\n`,
  });
  return { user };
};
