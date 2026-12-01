import { AppError } from "../shared/AppError.js";
import { isProduction } from "../config/env.js";

export const notFoundHandler = (req, res, next) => {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (error, req, res, next) => {
  if (error instanceof AppError) {
    if (error.retryAfterSeconds) {
      res.setHeader("Retry-After", String(error.retryAfterSeconds));
    }
    const body = { success: false, message: error.message };
    if (error.details) {
      body.errors = error.details;
    }
    return res.status(error.statusCode).json(body);
  }

  if (
    error?.type === "entity.parse.failed" ||
    (error instanceof SyntaxError && error?.status === 400 && "body" in error)
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid JSON payload" });
  }
  if (error?.type === "entity.too.large" || error?.status === 413) {
    return res
      .status(413)
      .json({ success: false, message: "Request payload is too large" });
  }

  if (error?.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ success: false, message: "Already exists" });
  }
  if (error?.code === "LIMIT_FILE_SIZE") {
    return res
      .status(413)
      .json({ success: false, message: "Uploaded file must be 10 MB or smaller" });
  }
  if (error?.name === "MulterError") {
    return res
      .status(400)
      .json({ success: false, message: error.message || "Invalid file upload" });
  }
  if (["ECONNREFUSED", "PROTOCOL_CONNECTION_LOST", "ER_CON_COUNT_ERROR"].includes(error?.code)) {
    console.error("Database unavailable:", error.code);
    return res
      .status(503)
      .json({ success: false, message: "Service temporarily unavailable" });
  }

  console.error("Unhandled error:", error);
  return res.status(500).json({
    success: false,
    message: "Server error",
    ...(isProduction ? {} : { debug: error?.message }),
  });
};
