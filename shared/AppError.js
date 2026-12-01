export class AppError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, AppError);
  }

  static badRequest(message, details) {
    return new AppError(400, message, details);
  }

  static unauthorized(message = "Unauthorized") {
    return new AppError(401, message);
  }

  static forbidden(message = "Forbidden") {
    return new AppError(403, message);
  }

  static notFound(message = "Not found") {
    return new AppError(404, message);
  }

  static conflict(message) {
    return new AppError(409, message);
  }

  static payloadTooLarge(message = "Request payload is too large") {
    return new AppError(413, message);
  }

  static tooManyRequests(message = "Too many requests, please try again later") {
    return new AppError(429, message);
  }

  static serviceUnavailable(message = "Service temporarily unavailable") {
    return new AppError(503, message);
  }
}
