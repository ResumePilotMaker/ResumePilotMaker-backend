import { body } from "express-validator";

const MAX_ROWS_PER_SECTION = 50;

const optionalText = (field, max, label = field) =>
  body(field)
    .optional({ values: "null" })
    .isString()
    .withMessage(`${label} must be text`)
    .isLength({ max })
    .withMessage(`${label} must be ${max} characters or fewer`);

const sectionArrayRules = (sectionKey, fieldLimits) => [
  body(sectionKey)
    .optional()
    .isArray({ max: MAX_ROWS_PER_SECTION })
    .withMessage(`${sectionKey} must be an array (max ${MAX_ROWS_PER_SECTION} entries)`),
  body(`${sectionKey}.*`)
    .isObject({ strict: true })
    .withMessage(`Each entry in ${sectionKey} must be an object`),
  ...Object.entries(fieldLimits).map(([field, max]) =>
    body(`${sectionKey}.*.${field}`)
      .optional({ values: "null" })
      .isString()
      .withMessage(`${sectionKey}.${field} must be text`)
      .isLength({ max })
      .withMessage(`${sectionKey}.${field} must be ${max} characters or fewer`),
  ),
];

/**
 * Shared validation rules for creating and updating resumes.
 *
 * Every field remains optional so drafts and partial PUT updates continue to
 * work seamlessly, while preventing non-strings, oversized strings (which
 * otherwise throw MySQL ER_DATA_TOO_LONG 500s), and unbounded section arrays.
 */
export const resumePayloadRules = [
  optionalText("title", 255, "Resume title"),
  optionalText("templateId", 191, "Template id"),
  optionalText("summary", 20_000, "Summary"),
  optionalText("skills", 5_000, "Skills"),

  body("personalInfo")
    .optional()
    .isObject({ strict: true })
    .withMessage("personalInfo must be an object"),
  optionalText("personalInfo.fullname", 255, "Full name"),
  optionalText("personalInfo.email", 255, "Email"),
  optionalText("personalInfo.phone", 100, "Phone"),
  optionalText("personalInfo.location", 255, "Location"),
  optionalText("personalInfo.website", 255, "Website"),
  optionalText("personalInfo.role", 255, "Job title"),
  optionalText("personalInfo.about", 10_000, "About"),

  ...sectionArrayRules("experiences", {
    company: 255,
    role: 255,
    duration: 255,
    summary: 10_000,
  }),
  ...sectionArrayRules("education", {
    school: 255,
    degree: 255,
    duration: 255,
  }),
  ...sectionArrayRules("projects", {
    title: 255,
    tech: 255,
    details: 10_000,
  }),
  ...sectionArrayRules("certifications", {
    name: 255,
    issuer: 255,
    year: 50,
  }),
  ...sectionArrayRules("languages", {
    name: 255,
    level: 255,
  }),
  ...sectionArrayRules("customSections", {
    title: 255,
    details: 10_000,
  }),
];
