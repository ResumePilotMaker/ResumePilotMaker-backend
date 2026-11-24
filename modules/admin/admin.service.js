import { AppError } from "../../shared/AppError.js";
import { query } from "../../db/pool.js";
import * as userRepository from "../auth/user.repository.js";
import { ASSIGNABLE_ROLES, ROLES } from "../auth/user.model.js";
import * as templateRepository from "../template/template.repository.js";
import * as careerRepository from "../career/career.repository.js";
import { PROFICIENCY_WEIGHTS } from "../career/career.model.js";

/**
 * Privileged operations.
 *
 * Super admin: user management (list, delete, promote/demote admin).
 * Admin (and super admin): templates, job circulars, domains & skills.
 *
 * Invariants enforced here (not just in routes):
 *   - a super_admin can never be deleted or have its role changed via the API
 *   - the super_admin role can never be granted via the API
 */

/* ----------------------------- Users (super admin) ----------------------------- */

export const listUsers = (filters) => userRepository.list(filters);

export const getUser = async (id) => {
  const user = await userRepository.findPublicById(id);
  if (!user) throw AppError.notFound("User not found");
  return user;
};

export const deleteUser = async (actor, id) => {
  const user = await getUser(id);
  if (user.role === ROLES.SUPER_ADMIN) {
    throw AppError.forbidden("The super admin account cannot be deleted");
  }
  if (user._id === actor._id) {
    throw AppError.forbidden("You cannot delete your own account here");
  }
  await userRepository.removeById(id);
  return user;
};

export const changeUserRole = async (actor, id, role) => {
  if (!ASSIGNABLE_ROLES.includes(role)) {
    throw AppError.badRequest(`role must be one of: ${ASSIGNABLE_ROLES.join(", ")}`);
  }
  const user = await getUser(id);
  if (user.role === ROLES.SUPER_ADMIN) {
    throw AppError.forbidden("The super admin's role cannot be changed");
  }
  if (user.role === role) {
    return { user, changed: false };
  }
  const updated = await userRepository.updateRole(id, role);
  return { user: updated, changed: true };
};

/* ----------------------------- Templates (admin) ------------------------------ */

export const listTemplates = () => templateRepository.findAll();

export const getPlatformStats = async () => {
  const [resumeTotals, recentResumes, roleRows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM resumes`, []),
    query(
      `SELECT COUNT(*) AS total FROM resumes WHERE updated_at >= DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 7 DAY)`,
      [],
    ),
    query(`SELECT role, COUNT(*) AS total FROM users GROUP BY role`, []),
  ]);

  const byRole = { user: 0, admin: 0, super_admin: 0 };
  let totalUsers = 0;
  for (const row of roleRows) {
    const count = Number(row.total ?? 0);
    if (row.role in byRole) byRole[row.role] = count;
    totalUsers += count;
  }

  return {
    totalResumes: Number(resumeTotals[0]?.total ?? 0),
    resumesUpdatedLast7Days: Number(recentResumes[0]?.total ?? 0),
    totalUsers,
    usersByRole: byRole,
  };
};

export const createTemplate = async (template) => {
  const slug = String(template.id).trim();
  if (await templateRepository.existsBySlug(slug)) {
    throw AppError.conflict(`Template id "${slug}" already exists`);
  }
  try {
    return await templateRepository.create({ ...template, id: slug });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw AppError.conflict(`Template id "${slug}" already exists`);
    }
    throw error;
  }
};

export const updateTemplate = async (identifier, changes) => {
  const template = await templateRepository.update(identifier, changes);
  if (!template) throw AppError.notFound("Template not found");
  return template;
};

export const deleteTemplate = async (identifier) => {
  const existing = await templateRepository.findByIdOrSlug(identifier);
  if (!existing) throw AppError.notFound("Template not found");
  const usageCount = await templateRepository.countResumesUsingTemplate(existing.id);
  if (usageCount > 0) {
    throw AppError.conflict(
      `Cannot delete template "${existing.name}" because ${usageCount} resume${usageCount === 1 ? " uses" : "s use"} it. Deactivate it instead.`,
    );
  }
  await templateRepository.removeById(existing._id);
  return existing;
};

/* --------------------------- Job circulars (admin) ---------------------------- */

const resolveDomain = async (domain) => {
  const stored = await careerRepository.findDomainName(domain);
  if (!stored) {
    throw AppError.badRequest(
      `Unknown domain "${domain}". Create it first with POST /api/admin/domains.`,
    );
  }
  return stored;
};

export const listJobs = (filters) => careerRepository.findAllJobsForAdmin(filters);

export const getJob = async (id) => {
  const job = await careerRepository.findById(id);
  if (!job) throw AppError.notFound("Job circular not found");
  return job;
};

export const createJob = async (payload) => {
  const domain = await resolveDomain(payload.domain);
  return careerRepository.create({ ...payload, domain });
};

export const updateJob = async (id, changes) => {
  await getJob(id);
  const next = { ...changes };
  if (next.domain !== undefined) {
    next.domain = await resolveDomain(next.domain);
  }
  const job = await careerRepository.updateJob(id, next);
  if (!job) throw AppError.notFound("Job circular not found");
  return job;
};

export const deleteJob = async (id) => {
  const job = await getJob(id);
  await careerRepository.removeById(id);
  return job;
};

/* -------------------------- Domains & skills (admin) -------------------------- */

const normaliseSkills = (domainName, skills) => {
  const seen = new Set();
  return skills.map((skill) => {
    const name = String(skill.skill_name).trim();
    const key = name.toLowerCase();
    if (seen.has(key)) {
      throw AppError.badRequest(`Duplicate skill in request: ${name}`);
    }
    seen.add(key);
    const level = skill.proficiency_level ?? "Medium";
    return {
      domain_name: domainName,
      skill_name: name,
      proficiency_level: level,
      weight: skill.weight ?? PROFICIENCY_WEIGHTS[level],
      is_core: skill.is_core ?? level === "High",
    };
  });
};

export const listDomains = () => careerRepository.listDomainSummaries();

export const getDomain = async (domainName) => {
  const stored = await careerRepository.findDomainName(domainName);
  if (!stored) throw AppError.notFound("Domain not found");
  const skills = await careerRepository.findDomainSkills({ domain: stored });
  return { domain_name: stored, skills };
};

export const createDomain = async ({ domain_name: rawName, skills }) => {
  const domainName = String(rawName).trim();
  if (await careerRepository.findDomainName(domainName)) {
    throw AppError.conflict(
      `Domain "${domainName}" already exists. Add skills with POST /api/admin/domains/{domain}/skills.`,
    );
  }
  const rows = normaliseSkills(domainName, skills);
  const created = await careerRepository.insertDomainSkills(rows);
  return { domain_name: domainName, skills: created };
};

export const addDomainSkills = async (domainName, skills) => {
  const stored = await careerRepository.findDomainName(domainName);
  if (!stored) throw AppError.notFound("Domain not found");
  const rows = normaliseSkills(stored, skills);
  const existing = await careerRepository.findSkillNamesForDomain(stored);
  const duplicates = rows.filter((row) => existing.has(row.skill_name.toLowerCase()));
  if (duplicates.length > 0) {
    throw AppError.conflict(
      `Skill(s) already in ${stored}: ${duplicates.map((d) => d.skill_name).join(", ")}. Use PUT /api/admin/domain-skills/{id} to update.`,
    );
  }
  const all = await careerRepository.insertDomainSkills(rows);
  return { domain_name: stored, skills: all };
};

export const renameDomain = async (domainName, newName) => {
  const stored = await careerRepository.findDomainName(domainName);
  if (!stored) throw AppError.notFound("Domain not found");
  const target = String(newName).trim();
  const clash = await careerRepository.findDomainName(target);
  if (clash && clash.toLowerCase() !== stored.toLowerCase()) {
    throw AppError.conflict(`Domain "${clash}" already exists`);
  }
  await careerRepository.renameDomain(stored, target);
  return getDomain(target);
};

export const updateDomainSkill = async (id, changes) => {
  const current = await careerRepository.findDomainSkillById(id);
  if (!current) throw AppError.notFound("Domain skill not found");

  const next = { ...changes };
  // Keep weight in step with the level unless an explicit weight is given.
  if (next.proficiency_level !== undefined && next.weight === undefined) {
    next.weight = PROFICIENCY_WEIGHTS[next.proficiency_level];
  }
  if (next.skill_name !== undefined) {
    const existing = await careerRepository.findSkillNamesForDomain(current.domain_name);
    const newKey = String(next.skill_name).trim().toLowerCase();
    if (newKey !== current.skill_name.toLowerCase() && existing.has(newKey)) {
      throw AppError.conflict(`Skill "${next.skill_name}" already exists in ${current.domain_name}`);
    }
  }
  return careerRepository.updateDomainSkillById(id, next);
};

export const deleteDomainSkill = async (id) => {
  const current = await careerRepository.findDomainSkillById(id);
  if (!current) throw AppError.notFound("Domain skill not found");

  const remaining = await careerRepository.countDomainSkillsForDomain(current.domain_name);
  if (remaining <= 1) {
    const jobCount = await careerRepository.countJobsForDomain(current.domain_name);
    if (jobCount > 0) {
      throw AppError.conflict(
        `Cannot remove the last skill in "${current.domain_name}" while ${jobCount} job circular${jobCount === 1 ? " references" : "s reference"} this domain.`,
      );
    }
  }

  await careerRepository.deleteDomainSkillById(id);
  return current;
};
