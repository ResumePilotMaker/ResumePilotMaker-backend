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

/**
 * Builds the Express application.
 *
 * Kept separate from server.js so the app can be imported and exercised
 * without binding a port — the listener is the one part that makes an
 * application awkward to test.
 */
// Any http://localhost:<port> / 127.0.0.1 / [::1] origin. Vite moves to
// 5174, 5175, ... when 5173 is busy; without this the browser silently blocks
// every API call and the UI reports "Cannot reach the server".
const LOCAL_DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * CORS origin policy: the configured CORS_ORIGIN list always; additionally
 * any loopback origin outside production. Requests without an Origin header
 * (curl, Electron main process, server-to-server) are not affected by CORS.
 */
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

  // Hide Express fingerprint and apply standard HTTP security headers.
  // `cross-origin` resource policy lets the Vite web app render static
  // template preview PNGs from `/templates/*` across ports.
  app.disable("x-powered-by");
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  app.use(
    cors({
      origin: corsOriginCheck,
      credentials: true, // Allow cookies to be sent
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use(cookieParser());
  // express.json/urlencoded replace body-parser, which has been built into
  // Express since 4.16; the explicit limit safely accommodates profile avatars
  // and full resume documents while rejecting oversized payloads with 413.
  app.use(express.json({ limit: jsonLimit }));
  app.use(express.urlencoded({ extended: true, limit: jsonLimit }));

  // Static assets: public/templates/<id>.png is served at /templates/<id>.png,
  // matching the `previewImage` paths stored on each template.
  app.use(express.static(path.join(import.meta.dirname, "public")));

  app.get("/", (req, res) => {
    res.json({
      status: "ok",
      service: "ResumePilot API",
      health: "/health",
      ready: "/ready",
    });
  });

  // Liveness check: confirms the Node process is responding.
  app.get("/health", (req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
  });

  // Readiness check: confirms MySQL is reachable before routing traffic here.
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

  // Scoped rate limiters (mounted after CORS so 429 responses remain readable
  // by browsers, and created per app instance so tests stay isolated).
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

  // Both must be registered last: Express runs middleware in order, so a 404
  // handler placed earlier would intercept every real route below it.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
