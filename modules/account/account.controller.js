import { config, isProduction } from "../../config/env.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import * as accountService from "./account.service.js";

const setAuthCookie = (res, token) =>
  res.cookie("token", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: config.jwt.cookieMaxAge,
  });

const clearAuthCookie = (res) =>
  res.clearCookie("token", { httpOnly: true, secure: isProduction, sameSite: "lax" });

export const getProfile = asyncHandler(async (req, res) => {
  const user = await accountService.getProfile(req.user._id);
  res.json({ success: true, user, message: "Profile fetched successfully" });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, location, bio, avatar_url, avatarUrl } = req.body;
  const resolvedAvatar = avatar_url !== undefined ? avatar_url : avatarUrl;
  const user = await accountService.updateProfile(req.user._id, {
    name,
    phone,
    location,
    bio,
    avatarUrl: resolvedAvatar,
  });
  res.json({ success: true, user, message: "Profile updated successfully" });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { token } = await accountService.changePassword(req.user._id, {
    currentPassword: req.body.current_password,
    newPassword: req.body.new_password,
  });
  setAuthCookie(res, token);
  res.json({
    success: true,
    token,
    message: "Password changed successfully. Other sessions have been signed out.",
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await accountService.requestPasswordReset(req.body.email);
  res.json({
    success: true,
    ...result,
    message: "If an account exists for that email, a password reset link has been sent.",
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await accountService.resetPassword({
    token: req.body.token,
    newPassword: req.body.new_password,
  });
  clearAuthCookie(res);
  res.json({ success: true, message: "Password has been reset. Please log in with your new password." });
});

export const requestEmailChange = asyncHandler(async (req, res) => {
  const result = await accountService.requestEmailChange(req.user._id, {
    newEmail: req.body.new_email,
    password: req.body.password,
  });
  res.status(202).json({
    success: true,
    ...result,
    message: "A confirmation link has been sent to the new email address.",
  });
});

export const confirmEmailChange = asyncHandler(async (req, res) => {
  const { user } = await accountService.confirmEmailChange(req.body.token);
  res.json({ success: true, user, message: "Email changed successfully" });
});
