import { body, query } from "express-validator";

export const jobsQuery = [
  query("q")
    .optional()
    .isString()
    .withMessage("Search query must be text")
    .trim()
    .isLength({ max: 100 })
    .withMessage("Search query must be 100 characters or fewer"),
  query("domain")
    .optional()
    .isString()
    .withMessage("Domain filter must be text")
    .trim()
    .isLength({ max: 100 })
    .withMessage("Domain filter must be 100 characters or fewer"),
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
  query("skills")
    .optional()
    .isString()
    .withMessage("Candidate skills must be text")
    .trim()
    .isLength({ max: 500 })
    .withMessage("Candidate skills filter is too long"),
];

export const analyseBody = [
  body("resume")
    .isObject({ strict: true })
    .withMessage("Resume payload must be an object"),
  body("resume")
    .custom((resume) => JSON.stringify(resume).length <= 100000)
    .withMessage("Resume payload is too large"),
  body("domain")
    .optional()
    .isString()
    .withMessage("Domain must be text")
    .trim()
    .isLength({ max: 100 })
    .withMessage("Domain must be 100 characters or fewer"),
];

export const createJobBody = [
  body("company_name")
    .trim()
    .notEmpty()
    .withMessage("company_name is required")
    .isLength({ max: 255 }),
  body("domain")
    .trim()
    .notEmpty()
    .withMessage("domain is required")
    .isLength({ max: 191 }),
  body("job_title")
    .trim()
    .notEmpty()
    .withMessage("job_title is required")
    .isLength({ max: 255 }),
  body("description")
    .optional()
    .isString()
    .withMessage("description must be text"),
  body("required_skills")
    .isArray({ min: 1 })
    .withMessage("required_skills must be a non-empty array of strings"),
  body("application_deadline")
    .isISO8601()
    .withMessage("application_deadline must be a valid date"),
];

export const domainSkillsQuery = [
  query("domain")
    .optional()
    .isString()
    .withMessage("Domain filter must be text")
    .trim()
    .isLength({ max: 191 })
    .withMessage("Domain filter must be 191 characters or fewer"),
];

export const upsertDomainSkillBody = [
  body("domain_name")
    .trim()
    .notEmpty()
    .withMessage("domain_name is required")
    .isLength({ max: 191 }),
  body("skill_name")
    .trim()
    .notEmpty()
    .withMessage("skill_name is required")
    .isLength({ max: 191 }),
  body("proficiency_level")
    .isIn(["High", "Medium", "Low"])
    .withMessage("proficiency_level must be High, Medium, or Low"),
  body("is_core")
    .optional()
    .isBoolean()
    .withMessage("is_core must be a boolean"),
];
