import { body, param, query } from "express-validator";
import {
  TEMPLATE_CATEGORIES,
  TEMPLATE_DENSITIES,
  TEMPLATE_FONTS,
  TEMPLATE_LAYOUTS,
  TEMPLATE_SECTIONS,
  TEMPLATE_SKILL_STYLES,
} from "../template/template.model.js";
import { WORK_MODES, PROFICIENCY_LEVELS } from "../career/career.model.js";

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const DESIGN_KEYS = [
  "layout",
  "accent",
  "accentSecondary",
  "surfaceTint",
  "headerBg",
  "headerText",
  "fontHeading",
  "fontBody",
  "skillStyle",
  "density",
  "sectionOrder",
];

const validateDesignObject = (design) => {
  const keys = Object.keys(design);
  const unknown = keys.filter((k) => !DESIGN_KEYS.includes(k));
  if (unknown.length > 0) {
    throw new Error(`Unknown design key(s): ${unknown.join(", ")}`);
  }
  if (design.layout !== undefined && !TEMPLATE_LAYOUTS.includes(design.layout)) {
    throw new Error(`design.layout must be one of: ${TEMPLATE_LAYOUTS.join(", ")}`);
  }
  for (const colorKey of ["accent", "accentSecondary", "surfaceTint", "headerBg", "headerText"]) {
    if (design[colorKey] !== undefined && !HEX_COLOR.test(String(design[colorKey]))) {
      throw new Error(`design.${colorKey} must be a 6-digit hex color like #2563EB`);
    }
  }
  for (const fontKey of ["fontHeading", "fontBody"]) {
    if (design[fontKey] !== undefined && !TEMPLATE_FONTS.includes(design[fontKey])) {
      throw new Error(`design.${fontKey} must be one of: ${TEMPLATE_FONTS.join(", ")}`);
    }
  }
  if (design.skillStyle !== undefined && !TEMPLATE_SKILL_STYLES.includes(design.skillStyle)) {
    throw new Error(`design.skillStyle must be one of: ${TEMPLATE_SKILL_STYLES.join(", ")}`);
  }
  if (design.density !== undefined && !TEMPLATE_DENSITIES.includes(design.density)) {
    throw new Error(`design.density must be one of: ${TEMPLATE_DENSITIES.join(", ")}`);
  }
  if (design.sectionOrder !== undefined) {
    if (
      !Array.isArray(design.sectionOrder) ||
      !design.sectionOrder.every((s) => TEMPLATE_SECTIONS.includes(s))
    ) {
      throw new Error(`design.sectionOrder must contain valid section keys`);
    }
  }
  return true;
};

const onlyKnownKeys = (allowed, { atLeastOne = false } = {}) =>
  body().custom((value) => {
    const keys = Object.keys(value || {});
    const unknown = keys.filter((k) => !allowed.includes(k));
    if (unknown.length > 0) {
      throw new Error(`Unknown or read-only field(s): ${unknown.join(", ")}`);
    }
    if (atLeastOne && !keys.some((k) => allowed.includes(k))) {
      throw new Error(`Provide at least one of: ${allowed.join(", ")}`);
    }
    return true;
  });

const uuidParam = (name) => param(name).isUUID().withMessage(`${name} must be a valid id`);

/* Users */
export const listUsersRules = [
  query("role").optional().isIn(["user", "admin", "super_admin"]).withMessage("role filter is invalid"),
  query("search").optional().isString().trim().isLength({ max: 100 }),
  query("limit").optional().isInt({ min: 1, max: 200 }).withMessage("limit must be 1-200"),
  query("offset").optional().isInt({ min: 0 }).withMessage("offset must be >= 0"),
];
export const userIdRules = [uuidParam("id")];
export const changeRoleRules = [
  uuidParam("id"),
  body("role").isIn(["user", "admin"]).withMessage("role must be one of: user, admin"),
];

/* Templates */
const templateFields = ["id", "name", "layoutStyle", "category", "description", "tags", "styling", "design", "previewImage", "isActive", "version", "popularity"];
const templateOptionalRules = [
  body("layoutStyle").optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage("layoutStyle must be 1-100 characters"),
  body("description").optional({ values: "null" }).isString().isLength({ max: 500 }).withMessage("description must be 500 characters or fewer"),
  body("tags").optional().isArray({ max: 30 }).withMessage("tags must be an array of strings")
    .custom((tags) => tags.every((t) => typeof t === "string" && t.trim() && t.length <= 50))
    .withMessage("tags must be non-empty strings (max 50 chars)"),
  body("styling").optional().isObject({ strict: true }).withMessage("styling must be an object")
    .custom((styling) => Object.values(styling).every((v) => typeof v === "string"))
    .withMessage("styling values must be class strings"),
  body("design").optional().isObject({ strict: true }).withMessage("design must be an object")
    .custom(validateDesignObject),
  body("previewImage").optional({ values: "null" }).isString().isLength({ max: 500 }).withMessage("previewImage must be a path or URL"),
  body("isActive").optional().isBoolean({ strict: true }).withMessage("isActive must be a boolean"),
  body("version").optional().isInt({ min: 1 }).withMessage("version must be a positive integer"),
  body("popularity").optional().isInt({ min: 0 }).withMessage("popularity must be >= 0"),
];
export const templateIdParam = [param("id").isString().trim().notEmpty().withMessage("Template id is required")];
export const createTemplateRules = [
  onlyKnownKeys(templateFields),
  body("id").isString().trim().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .withMessage("id must be a lowercase slug like 'modern-tech-011'").isLength({ max: 191 }),
  body("name").isString().trim().notEmpty().withMessage("name is required").isLength({ max: 255 }),
  body("category").isIn(TEMPLATE_CATEGORIES).withMessage(`category must be one of: ${TEMPLATE_CATEGORIES.join(", ")}`),
  ...templateOptionalRules,
];
export const updateTemplateRules = [
  param("id").isString().trim().notEmpty(),
  onlyKnownKeys(templateFields.filter((f) => f !== "id"), { atLeastOne: true }),
  body("name").optional().isString().trim().notEmpty().withMessage("name cannot be empty").isLength({ max: 255 }),
  body("category").optional().isIn(TEMPLATE_CATEGORIES).withMessage(`category must be one of: ${TEMPLATE_CATEGORIES.join(", ")}`),
  ...templateOptionalRules,
];

/* Job circulars */
const jobFields = ["company_name", "domain", "job_title", "description", "required_skills", "location", "work_mode", "application_deadline"];
const skillsArray = (field, optional) => {
  const chain = optional ? body(field).optional() : body(field);
  return chain
    .isArray({ min: 1, max: 30 }).withMessage(`${field} must be a non-empty array (max 30)`)
    .custom((list) => list.every((s) => typeof s === "string" && s.trim() && s.length <= 191))
    .withMessage(`${field} must contain non-empty strings`);
};
export const listJobsRules = [
  query("domain").optional().isString().trim().isLength({ max: 191 }),
  query("include_expired").optional().isBoolean().withMessage("include_expired must be true/false"),
];
export const jobIdRules = [uuidParam("id")];
export const createJobRules = [
  onlyKnownKeys(jobFields),
  body("company_name").isString().trim().notEmpty().withMessage("company_name is required").isLength({ max: 255 }),
  body("domain").isString().trim().notEmpty().withMessage("domain is required").isLength({ max: 191 }),
  body("job_title").isString().trim().notEmpty().withMessage("job_title is required").isLength({ max: 255 }),
  body("description").optional().isString().withMessage("description must be text").isLength({ max: 20000 }),
  skillsArray("required_skills", false),
  body("location").optional().isString().trim().notEmpty().isLength({ max: 255 }),
  body("work_mode").optional().isIn(WORK_MODES).withMessage(`work_mode must be one of: ${WORK_MODES.join(", ")}`),
  body("application_deadline").isISO8601().withMessage("application_deadline must be a valid date"),
];
export const updateJobRules = [
  uuidParam("id"),
  onlyKnownKeys(jobFields, { atLeastOne: true }),
  body("company_name").optional().isString().trim().notEmpty().withMessage("company_name cannot be empty").isLength({ max: 255 }),
  body("domain").optional().isString().trim().notEmpty().withMessage("domain cannot be empty").isLength({ max: 191 }),
  body("job_title").optional().isString().trim().notEmpty().withMessage("job_title cannot be empty").isLength({ max: 255 }),
  body("description").optional().isString().withMessage("description must be text").isLength({ max: 20000 }),
  skillsArray("required_skills", true),
  body("location").optional().isString().trim().notEmpty().isLength({ max: 255 }),
  body("work_mode").optional().isIn(WORK_MODES).withMessage(`work_mode must be one of: ${WORK_MODES.join(", ")}`),
  body("application_deadline").optional().isISO8601().withMessage("application_deadline must be a valid date"),
];

/* Domains & skills */
const skillItemRules = (prefix) => [
  body(`${prefix}.*.skill_name`).isString().trim().notEmpty().withMessage("skill_name is required").isLength({ max: 191 }),
  body(`${prefix}.*.proficiency_level`).optional().isIn(PROFICIENCY_LEVELS).withMessage("proficiency_level must be High, Medium, or Low"),
  body(`${prefix}.*.weight`).optional().isInt({ min: 1, max: 10 }).withMessage("weight must be 1-10"),
  body(`${prefix}.*.is_core`).optional().isBoolean({ strict: true }).withMessage("is_core must be a boolean"),
];
export const createDomainRules = [
  onlyKnownKeys(["domain_name", "skills"]),
  body("domain_name").isString().trim().notEmpty().withMessage("domain_name is required").isLength({ max: 191 }),
  body("skills").isArray({ min: 1, max: 100 }).withMessage("skills must be a non-empty array (max 100)"),
  ...skillItemRules("skills"),
];
export const domainNameParam = [param("domain").isString().trim().notEmpty().isLength({ max: 191 })];
export const addDomainSkillsRules = [
  ...domainNameParam,
  onlyKnownKeys(["skills"]),
  body("skills").isArray({ min: 1, max: 100 }).withMessage("skills must be a non-empty array (max 100)"),
  ...skillItemRules("skills"),
];
export const renameDomainRules = [
  ...domainNameParam,
  onlyKnownKeys(["domain_name"]),
  body("domain_name").isString().trim().notEmpty().withMessage("domain_name is required").isLength({ max: 191 }),
];
export const domainSkillIdRules = [uuidParam("id")];

export const updateDomainSkillRules = [
  uuidParam("id"),
  onlyKnownKeys(["skill_name", "proficiency_level", "weight", "is_core"], { atLeastOne: true }),
  body("skill_name").optional().isString().trim().notEmpty().withMessage("skill_name cannot be empty").isLength({ max: 191 }),
  body("proficiency_level").optional().isIn(PROFICIENCY_LEVELS).withMessage("proficiency_level must be High, Medium, or Low"),
  body("weight").optional().isInt({ min: 1, max: 10 }).withMessage("weight must be 1-10"),
  body("is_core").optional().isBoolean({ strict: true }).withMessage("is_core must be a boolean"),
];
