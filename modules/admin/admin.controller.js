import { asyncHandler } from "../../shared/asyncHandler.js";
import * as adminService from "./admin.service.js";

/* Users (super admin) */
export const listUsers = asyncHandler(async (req, res) => {
  const result = await adminService.listUsers({
    role: req.query.role,
    search: req.query.search,
    limit: req.query.limit,
    offset: req.query.offset,
  });
  res.json({ success: true, ...result, message: "Users fetched successfully" });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await adminService.getUser(req.params.id);
  res.json({ success: true, user });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await adminService.deleteUser(req.user, req.params.id);
  res.json({ success: true, deleted_user_id: user._id, message: "User deleted successfully" });
});

export const changeUserRole = asyncHandler(async (req, res) => {
  const { user, changed } = await adminService.changeUserRole(req.user, req.params.id, req.body.role);
  res.json({
    success: true,
    user,
    changed,
    message: changed ? `User role changed to ${user.role}` : `User already has role ${user.role}`,
  });
});

/* Templates */
export const listTemplates = asyncHandler(async (req, res) => {
  const [templates, stats] = await Promise.all([
    adminService.listTemplates(),
    adminService.getPlatformStats(),
  ]);
  res.json({ success: true, templates, count: templates.length, stats });
});

export const createTemplate = asyncHandler(async (req, res) => {
  const template = await adminService.createTemplate(req.body);
  res.status(201).json({ success: true, template, message: "Template created successfully" });
});

export const updateTemplate = asyncHandler(async (req, res) => {
  const template = await adminService.updateTemplate(req.params.id, req.body);
  res.json({ success: true, template, message: "Template updated successfully" });
});

export const deleteTemplate = asyncHandler(async (req, res) => {
  const template = await adminService.deleteTemplate(req.params.id);
  res.json({
    success: true,
    deleted_template_id: template.id,
    message: "Template deleted successfully",
  });
});

/* Job circulars */
export const listJobs = asyncHandler(async (req, res) => {
  const jobs = await adminService.listJobs({
    domain: req.query.domain,
    includeExpired: req.query.include_expired !== "false",
  });
  res.json({ success: true, jobs, count: jobs.length });
});

export const getJob = asyncHandler(async (req, res) => {
  const job = await adminService.getJob(req.params.id);
  res.json({ success: true, job });
});

export const createJob = asyncHandler(async (req, res) => {
  const job = await adminService.createJob(req.body);
  res.status(201).json({ success: true, job, message: "Job circular created successfully" });
});

export const updateJob = asyncHandler(async (req, res) => {
  const job = await adminService.updateJob(req.params.id, req.body);
  res.json({ success: true, job, message: "Job circular updated successfully" });
});

export const deleteJob = asyncHandler(async (req, res) => {
  const job = await adminService.deleteJob(req.params.id);
  res.json({
    success: true,
    deleted_job_id: job.id,
    message: "Job circular deleted successfully",
  });
});

/* Domains & skills */
export const listDomains = asyncHandler(async (req, res) => {
  const domains = await adminService.listDomains();
  res.json({ success: true, domains, count: domains.length });
});

export const getDomain = asyncHandler(async (req, res) => {
  const domain = await adminService.getDomain(req.params.domain);
  res.json({ success: true, ...domain });
});

export const createDomain = asyncHandler(async (req, res) => {
  const domain = await adminService.createDomain(req.body);
  res.status(201).json({ success: true, ...domain, message: "Domain created with skills" });
});

export const addDomainSkills = asyncHandler(async (req, res) => {
  const domain = await adminService.addDomainSkills(req.params.domain, req.body.skills);
  res.status(201).json({ success: true, ...domain, message: "Skills added to domain" });
});

export const renameDomain = asyncHandler(async (req, res) => {
  const domain = await adminService.renameDomain(req.params.domain, req.body.domain_name);
  res.json({ success: true, ...domain, message: "Domain renamed (skills and job circulars updated)" });
});

export const updateDomainSkill = asyncHandler(async (req, res) => {
  const domainSkill = await adminService.updateDomainSkill(req.params.id, req.body);
  res.json({ success: true, domain_skill: domainSkill, message: "Domain skill updated successfully" });
});

export const deleteDomainSkill = asyncHandler(async (req, res) => {
  const removed = await adminService.deleteDomainSkill(req.params.id);
  res.json({
    success: true,
    deleted_skill_id: removed.id,
    domain_name: removed.domain_name,
    message: "Domain skill deleted successfully",
  });
});
