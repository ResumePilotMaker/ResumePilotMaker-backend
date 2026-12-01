import jwt from "jsonwebtoken";
import { config, isProduction } from "../config/env.js";
import * as authService from "../modules/auth/auth.service.js";

export const authMiddleware = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const bearerToken = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
    const token = bearerToken || req.cookies?.token;

    if (!token) {
      return res.status(401).json({ message: "No token, authorization denied" });
    }

    const decoded = jwt.verify(token, config.jwt.secret);
    const sessionUser = await authService.getSessionUserById(decoded.id);

    if (!sessionUser) {
      return res
        .status(401)
        .json({ message: "User not found, authorization denied" });
    }

    const { passwordChangedAt, ...user } = sessionUser;
    const currentVersion = passwordChangedAt ? new Date(passwordChangedAt).getTime() : 0;
    if ((decoded.pwv ?? 0) !== currentVersion) {
      return res.status(401).json({
        message: "Session expired after a password change, please log in again",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError" ||
      error.name === "NotBeforeError"
    ) {
      res.clearCookie("token", {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
      });
      return res
        .status(401)
        .json({ message: "Invalid or expired token, authorization denied" });
    }
    return next(error);
  }
};

export const optionalAuthMiddleware = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const bearerToken = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
    const token = bearerToken || req.cookies?.token;
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, config.jwt.secret);
    const sessionUser = await authService.getSessionUserById(decoded.id);
    if (!sessionUser) {
      req.user = null;
      return next();
    }

    const { passwordChangedAt, ...user } = sessionUser;
    const currentVersion = passwordChangedAt ? new Date(passwordChangedAt).getTime() : 0;
    req.user = (decoded.pwv ?? 0) === currentVersion ? user : null;
    return next();
  } catch {
    req.user = null;
    return next();
  }
};
