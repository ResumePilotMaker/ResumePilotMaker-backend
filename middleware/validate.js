import { validationResult } from "express-validator";
import { AppError } from "../shared/AppError.js";

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }
  return next(
    AppError.badRequest(
      errors.array()[0]?.msg || "Invalid request",
      errors.array(),
    ),
  );
};
