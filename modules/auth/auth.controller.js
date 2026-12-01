import { isProduction } from "../../config/env.js";
import { config } from "../../config/env.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import * as authService from "./auth.service.js";

const cookieOptions = () => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const { user, token } = await authService.register({ name, email, password });

  res.cookie("token", token, {
    ...cookieOptions(),
    maxAge: config.jwt.cookieMaxAge,
  });

  res.status(201).json({
    message: "User registered successfully",
    success: true,
    user,
    token,
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token } = await authService.login({ email, password });

  res.cookie("token", token, {
    ...cookieOptions(),
    maxAge: config.jwt.cookieMaxAge,
  });

  res.status(201).json({
    message: "User logged in successfully",
    success: true,
    user,
    token,
  });
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie("token", cookieOptions());
  res.status(200).json({ message: "User logged out successfully", success: true });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({ user: req.user });
});
