import "dotenv/config";

const required = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${key}. See .env.example.`,
    );
  }
  return value;
};

const optional = (key, fallback) => process.env[key] ?? fallback;

const positiveInt = (key, fallback) => {
  const raw = process.env[key];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const config = {
  env: optional("NODE_ENV", "development"),
  port: positiveInt("PORT", 3000),
  http: {
    jsonLimit: optional("HTTP_JSON_LIMIT", "2mb"),
    rateLimit: {
      windowMs: positiveInt("RATE_LIMIT_WINDOW_MS", 15 * 60_000),
      authMax: positiveInt("RATE_LIMIT_AUTH_MAX", 40),
      passwordMax: positiveInt("RATE_LIMIT_PASSWORD_MAX", 20),
      analyseMax: positiveInt("RATE_LIMIT_ANALYSE_MAX", 30),
    },
  },
  jwt: {
    secret: required("JWT_SECRET"),
    expiresIn: optional("JWT_EXPIRES_IN", "1h"),
    cookieMaxAge: Number(optional("JWT_COOKIE_MAX_AGE", 3600000)),
  },
  db: {
    host: optional("DB_HOST", "127.0.0.1"),
    port: Number(optional("DB_PORT", 3306)),
    user: required("DB_USER"),
    password: optional("DB_PASSWORD", ""),
    database: optional("DB_NAME", "resume_builder"),
    connectionLimit: Number(optional("DB_POOL_SIZE", 10)),
  },
  corsOrigins: optional("CORS_ORIGIN", "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  appUrl: optional("APP_URL", "http://localhost:5173"),
  mail: {
    host: optional("SMTP_HOST", ""),
    port: Number(optional("SMTP_PORT", 587)),
    secure: optional("SMTP_SECURE", "false") === "true",
    user: optional("SMTP_USER", ""),
    password: optional("SMTP_PASSWORD", ""),
    from: optional("MAIL_FROM", "ResumePilot <no-reply@resumepilot.local>"),
  },
  tokens: {
    passwordResetTtlMinutes: Number(optional("PASSWORD_RESET_TTL_MINUTES", 30)),
    emailChangeTtlMinutes: Number(optional("EMAIL_CHANGE_TTL_MINUTES", 60)),
  },
  superAdmin: {
    email: optional("SUPER_ADMIN_EMAIL", "").trim().toLowerCase(),
    password: optional("SUPER_ADMIN_PASSWORD", ""),
    name: optional("SUPER_ADMIN_NAME", "Super Admin"),
  },
  career: {
    jobFeedUrl: optional("JOB_FEED_URL", ""),
    jobFeedTimeoutMs: Number(optional("JOB_FEED_TIMEOUT_MS", 5000)),
  },
};

export const isProduction = config.env === "production";
