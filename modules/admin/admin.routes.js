import express from "express";
import { authMiddleware } from "../../middleware/auth.js";
import { requireAdmin, requireSuperAdmin } from "../../middleware/requireRole.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./admin.controller.js";
import * as v from "./admin.validation.js";

/**
 * Admin API, mounted at /api/admin. Every route requires a valid token.
 *
 *   /users/*                       super_admin only
 *   /templates, /jobs, /domains,   admin or super_admin
 *   /domain-skills
 */
const router = express.Router();
router.use(authMiddleware);

// Users — super admin
router.get("/users", requireSuperAdmin, v.listUsersRules, validate, c.listUsers);
router.get("/users/:id", requireSuperAdmin, v.userIdRules, validate, c.getUser);
router.delete("/users/:id", requireSuperAdmin, v.userIdRules, validate, c.deleteUser);
router.patch("/users/:id/role", requireSuperAdmin, v.changeRoleRules, validate, c.changeUserRole);

// Templates — admin
router.get("/templates", requireAdmin, c.listTemplates);
router.post("/templates", requireAdmin, v.createTemplateRules, validate, c.createTemplate);
router.put("/templates/:id", requireAdmin, v.updateTemplateRules, validate, c.updateTemplate);
router.delete("/templates/:id", requireAdmin, v.templateIdParam, validate, c.deleteTemplate);

// Job circulars — admin
router.get("/jobs", requireAdmin, v.listJobsRules, validate, c.listJobs);
router.get("/jobs/:id", requireAdmin, v.jobIdRules, validate, c.getJob);
router.post("/jobs", requireAdmin, v.createJobRules, validate, c.createJob);
router.put("/jobs/:id", requireAdmin, v.updateJobRules, validate, c.updateJob);
router.delete("/jobs/:id", requireAdmin, v.jobIdRules, validate, c.deleteJob);

// Domains & skills — admin
router.get("/domains", requireAdmin, c.listDomains);
router.post("/domains", requireAdmin, v.createDomainRules, validate, c.createDomain);
router.get("/domains/:domain", requireAdmin, v.domainNameParam, validate, c.getDomain);
router.put("/domains/:domain", requireAdmin, v.renameDomainRules, validate, c.renameDomain);
router.post("/domains/:domain/skills", requireAdmin, v.addDomainSkillsRules, validate, c.addDomainSkills);
router.put("/domain-skills/:id", requireAdmin, v.updateDomainSkillRules, validate, c.updateDomainSkill);
router.delete("/domain-skills/:id", requireAdmin, v.domainSkillIdRules, validate, c.deleteDomainSkill);

export default router;
