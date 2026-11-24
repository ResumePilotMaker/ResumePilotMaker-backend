import crypto from "node:crypto";

/**
 * The Template model. Templates are read-heavy reference data: the catalogue is
 * seeded, then only ever listed and fetched by the UI.
 */

export const newTemplateId = () => crypto.randomUUID();

export const TEMPLATE_CATEGORIES = Object.freeze([
  "Corporate",
  "Executive",
  "Tech",
  "Creative",
]);

export const TEMPLATE_LAYOUTS = Object.freeze([
  "executive",
  "sidebar-left",
  "tech-compact",
  "editorial-split",
  "classic-serif",
  "swiss-minimal",
]);

export const TEMPLATE_SKILL_STYLES = Object.freeze([
  "pills",
  "tags",
  "bordered",
  "inline",
]);

export const TEMPLATE_DENSITIES = Object.freeze([
  "compact",
  "comfortable",
  "spacious",
]);

export const TEMPLATE_FONTS = Object.freeze([
  "Inter",
  "Plus Jakarta Sans",
  "IBM Plex Sans",
  "DM Sans",
  "Source Serif 4",
  "Merriweather",
]);

export const TEMPLATE_SECTIONS = Object.freeze([
  "summary",
  "experiences",
  "education",
  "skills",
  "projects",
  "certifications",
  "languages",
  "customSections",
]);

export const DEFAULT_DESIGN = Object.freeze({
  layout: "executive",
  accent: "#2563EB",
  accentSecondary: "#1E40AF",
  surfaceTint: "#F8FAFC",
  headerBg: "#0F172A",
  headerText: "#FFFFFF",
  fontHeading: "Inter",
  fontBody: "Inter",
  skillStyle: "tags",
  density: "comfortable",
  sectionOrder: [...TEMPLATE_SECTIONS],
});

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/** Ensures every template always exposes a complete, safe `design` token object. */
export const normalizeDesign = (raw) => {
  const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const validOrder = Array.isArray(input.sectionOrder)
    ? [
        ...new Set(input.sectionOrder.filter((s) => TEMPLATE_SECTIONS.includes(s))),
        ...TEMPLATE_SECTIONS.filter((s) => !input.sectionOrder.includes(s)),
      ]
    : [...DEFAULT_DESIGN.sectionOrder];

  return {
    layout: TEMPLATE_LAYOUTS.includes(input.layout) ? input.layout : DEFAULT_DESIGN.layout,
    accent: HEX_COLOR.test(String(input.accent || "")) ? input.accent : DEFAULT_DESIGN.accent,
    accentSecondary: HEX_COLOR.test(String(input.accentSecondary || ""))
      ? input.accentSecondary
      : DEFAULT_DESIGN.accentSecondary,
    surfaceTint: HEX_COLOR.test(String(input.surfaceTint || ""))
      ? input.surfaceTint
      : DEFAULT_DESIGN.surfaceTint,
    headerBg: HEX_COLOR.test(String(input.headerBg || ""))
      ? input.headerBg
      : DEFAULT_DESIGN.headerBg,
    headerText: HEX_COLOR.test(String(input.headerText || ""))
      ? input.headerText
      : DEFAULT_DESIGN.headerText,
    fontHeading: TEMPLATE_FONTS.includes(input.fontHeading)
      ? input.fontHeading
      : DEFAULT_DESIGN.fontHeading,
    fontBody: TEMPLATE_FONTS.includes(input.fontBody)
      ? input.fontBody
      : DEFAULT_DESIGN.fontBody,
    skillStyle: TEMPLATE_SKILL_STYLES.includes(input.skillStyle)
      ? input.skillStyle
      : DEFAULT_DESIGN.skillStyle,
    density: TEMPLATE_DENSITIES.includes(input.density)
      ? input.density
      : DEFAULT_DESIGN.density,
    sectionOrder: validOrder,
  };
};

/**
 * MySQL returns JSON columns already parsed, but a column written as a JSON
 * *string* comes back as a string. Normalising both cases here stops a
 * `tags.map is not a function` crash in the UI.
 */
const parseJson = (value, fallback) => {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

/**
 * Row -> the template document the API returns.
 *
 * `id` carries the slug, not the primary key, because the frontend matches
 * templates by slug (`resume.templateId === template.id`). `_id` exposes the
 * surrogate key alongside it, preserving the previous Mongo response shape.
 */
export const toTemplateDocument = (row) => {
  if (!row) return null;
  const parsedDesign = parseJson(row.design, null);
  return {
    _id: row.id,
    id: row.slug,
    name: row.name,
    layoutStyle: row.layout_style,
    category: row.category,
    tags: parseJson(row.tags, []),
    description: row.description ?? "",
    styling: parseJson(row.styling, {}),
    design: normalizeDesign(parsedDesign),
    previewImage: row.preview_image ?? null,
    // MySQL has no native boolean: TINYINT(1) arrives as 0/1 and must be cast,
    // or the UI's `isActive !== false` filter would treat 0 as truthy.
    isActive: Boolean(row.is_active),
    version: row.version,
    popularity: row.popularity,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

/** Template document -> row values, for seeding. */
export const toTemplateRow = (template = {}) => ({
  id: newTemplateId(),
  slug: String(template.id ?? "").trim(),
  name: String(template.name ?? "").trim(),
  layout_style: String(template.layoutStyle ?? "modern"),
  category: template.category,
  description: template.description ?? null,
  // Stringified explicitly: passing a JS array as a bound parameter would be
  // coerced to "[object Object]" rather than valid JSON.
  tags: JSON.stringify(template.tags ?? []),
  styling: JSON.stringify(template.styling ?? {}),
  design: JSON.stringify(normalizeDesign(template.design)),
  preview_image: template.previewImage ?? null,
  is_active: template.isActive === false ? 0 : 1,
  version: Number(template.version ?? 1),
  popularity: Number(template.popularity ?? 0),
});
