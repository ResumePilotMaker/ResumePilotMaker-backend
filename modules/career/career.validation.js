import { body, query } from "express-validator";

export const jobsQuery = [
  query("q")
    .optional()
    .isString()
    .withMessage("Search query must be text")
    .trim()
    .isLength({ max: 100 })
    .withMessage("Search query must be 100 characters or fewer"),
  query("location")
    .optional()
    .isIn(["All", "Dhaka", "Remote"])
    .withMessage("Location filter is invalid"),
  query("mode")
    .optional()
    .isIn(["All", "Remote", "Hybrid", "On-site"])
    .withMessage("Work mode filter is invalid"),
  query("skill")
    .optional()
    .isString()
    .withMessage("Skill filter must be text")
    .trim()
    .isLength({ max: 60 })
    .withMessage("Skill filter must be 60 characters or fewer"),
];

export const analyseBody = [
  body("resume")
    .isObject({ strict: true })
    .withMessage("Resume payload must be an object"),
  body("resume")
    .custom((resume) => JSON.stringify(resume).length <= 100000)
    .withMessage("Resume payload is too large"),
];
