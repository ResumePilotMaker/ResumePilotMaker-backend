import { body } from "express-validator";

export const registerRules = [
  body("name")
    .isString()
    .withMessage("Name is required")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ max: 255 })
    .withMessage("Name must be 255 characters or fewer"),
  body("email")
    .isEmail()
    .withMessage("Valid email is required")
    .isLength({ max: 255 })
    .withMessage("Email must be 255 characters or fewer"),
  body("password")
    .isString()
    .withMessage("Password must be at least 6 characters long")
    .isLength({ min: 6, max: 128 })
    .withMessage("Password must be at least 6 characters long"),
];

export const loginRules = [
  body("email")
    .isEmail()
    .withMessage("Valid email is required")
    .isLength({ max: 255 })
    .withMessage("Email must be 255 characters or fewer"),
  body("password")
    .isString()
    .withMessage("Password is required")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ max: 128 })
    .withMessage("Password is too long"),
];
