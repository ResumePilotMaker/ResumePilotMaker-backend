import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import path from "node:path";
import { config, isProduction } from "./config/env.js";
import { assertConnection } from "./db/pool.js";
import authRoutes from "./modules/auth/auth.routes.js";
import resumeRoutes from "./modules/resume/resume.routes.js";
import templateRoutes from "./modules/template/template.routes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createRateLimiter } from "./middleware/rateLimit.js";
import careerRoutes from "./modules/career/career.routes.js";
import accountRoutes from "./modules/account/account.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";

const LOCAL_DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export const isAllowedOrigin = (origin) =>
  config.corsOrigins.includes(origin) || (!isProduction && LOCAL_DEV_ORIGIN.test(origin));

const corsOriginCheck = (origin, callback) => {
  if (!origin || isAllowedOrigin(origin)) return callback(null, true);
  return callback(null, false);
};

export const createApp = ({
  checkDb = assertConnection,
  jsonLimit = config.http.jsonLimit,
  rateLimits = config.http.rateLimit,
} = {}) => {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  app.use(
    cors({
      origin: corsOriginCheck,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: jsonLimit }));
  app.use(express.urlencoded({ extended: true, limit: jsonLimit }));

  app.use(express.static(path.join(import.meta.dirname, "public")));

  app.get("/", (req, res) => {
    res.json({
      status: "ok",
      service: "ResumePilot API",
      health: "/health",
      ready: "/ready",
    });
  });

  app.get("/health", (req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
  });

  app.get("/ready", async (req, res) => {
    try {
      await checkDb();
      res.json({
        status: "ready",
        database: "connected",
        uptime: process.uptime(),
      });
    } catch {
      res.status(503).json({
        status: "not_ready",
        database: "disconnected",
        message: "Database is unreachable",
      });
    }
  });

  const windowMs = rateLimits?.windowMs ?? config.http.rateLimit.windowMs;
  const authLimiter = createRateLimiter({
    windowMs,
    max: rateLimits?.authMax ?? config.http.rateLimit.authMax,
    methods: ["POST"],
    message: "Too many authentication attempts. Please wait and try again.",
  });
  const passwordLimiter = createRateLimiter({
    windowMs,
    max: rateLimits?.passwordMax ?? config.http.rateLimit.passwordMax,
    methods: ["POST"],
    message: "Too many password reset requests. Please wait and try again.",
  });
  const analyseLimiter = createRateLimiter({
    windowMs,
    max: rateLimits?.analyseMax ?? config.http.rateLimit.analyseMax,
    methods: ["POST"],
    message: "Too many resume analysis requests. Please wait a moment and try again.",
  });

  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth/register", authLimiter);
  app.use("/api/auth/password", passwordLimiter);
  app.use("/api/career/analyse", analyseLimiter);
  app.use("/api/career/analyse-file", analyseLimiter);

  app.use("/api/templates", templateRoutes);
  app.use("/api/resumes", resumeRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/career", careerRoutes);
  app.use("/api/users", accountRoutes);
  app.use("/api/admin", adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
