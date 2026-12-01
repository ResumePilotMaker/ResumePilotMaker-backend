import { AppError } from "../../shared/AppError.js";
import * as templateRepository from "./template.repository.js";
import { TEMPLATE_CATEGORIES } from "./template.model.js";

export const listActive = () => templateRepository.findAllActive();

export const getActive = async (identifier) => {
  const template = await templateRepository.findActiveByIdOrSlug(identifier);
  if (!template) {
    throw AppError.notFound("Template not found");
  }
  return template;
};

export const seed = async (templates) => {
  if (!Array.isArray(templates) || templates.length === 0) {
    throw AppError.badRequest("Templates array is required");
  }

  const seenSlugs = new Set();
  for (const template of templates) {
    const slug = String(template?.id ?? "").trim();
    if (!slug) {
      throw AppError.badRequest("Every template needs an id");
    }
    if (!String(template?.name ?? "").trim()) {
      throw AppError.badRequest(`Template "${slug}" is missing a name`);
    }
    if (!TEMPLATE_CATEGORIES.includes(template?.category)) {
      throw AppError.badRequest(
        `Template "${slug}" has an invalid category: ${template?.category}`,
      );
    }
    if (seenSlugs.has(slug)) {
      throw AppError.badRequest(`Duplicate template id: ${slug}`);
    }
    seenSlugs.add(slug);
  }

  const count = await templateRepository.replaceAll(templates);
  return { count };
};

export const count = () => templateRepository.countAll();
