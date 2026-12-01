import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import * as careerService from "./career.service.js";

export const jobs = asyncHandler(async (req, res) => {
  const { jobs, domains, locations, source } = await careerService.getJobs({
    query: req.query.q,
    domain: req.query.domain,
    location: req.query.location,
    mode: req.query.mode,
    skill: req.query.skill,
    skills: req.query.skills,
  });
  res.json({
    success: true,
    jobs,
    domains,
    locations,
    source,
    message: "Career opportunities fetched successfully",
  });
});

export const createJob = asyncHandler(async (req, res) => {
  const job = await careerService.createJobCircular(req.body);
  res.status(201).json({
    success: true,
    job,
    message: "Job circular created successfully",
  });
});

export const cleanupExpired = asyncHandler(async (req, res) => {
  const { deletedCount } = await careerService.cleanupExpiredJobs();
  res.json({
    success: true,
    deletedCount,
    message: "Expired job circulars removed successfully",
  });
});

export const domainSkills = asyncHandler(async (req, res) => {
  const { domain_skills, domains } = await careerService.getDomainSkills({
    domain: req.query.domain,
  });
  res.json({
    success: true,
    domain_skills,
    domains,
    message: "Domain skill requirements fetched successfully",
  });
});

export const upsertDomainSkill = asyncHandler(async (req, res) => {
  const domainSkill = await careerService.saveDomainSkill(req.body);
  res.status(201).json({
    success: true,
    domain_skill: domainSkill,
    message: "Domain skill requirement saved successfully",
  });
});

export const analyse = asyncHandler(async (req, res) => {
  const analysis = await careerService.analyseResume(req.body.resume, {
    domain: req.body.domain,
    userId: req.user?._id || null,
    resumeId: req.body.resumeId || req.body.resume?._id || null,
    source: "resume",
  });
  res.json({
    success: true,
    saved_analysis_id: analysis.saved_analysis_id,
    extracted_skills: analysis.extracted_skills,
    detected_domain: analysis.detected_domain,
    domain_confidence: analysis.domain_confidence,
    inferred_skills: analysis.inferred_skills,
    selected_domain: analysis.selected_domain,
    domain_ranking: analysis.domain_ranking,
    domain_skill_analysis: analysis.domain_skill_analysis,
    jobs: analysis.matched_jobs,
    analysis,
    source: "deterministic",
    message: "Resume analysis completed successfully",
  });
});

export const analysePdf = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw AppError.badRequest("Please upload a PDF or DOCX resume file");
  }
  const options = {
    domain: req.body?.domain || req.query?.domain,
    userId: req.user?._id || null,
  };
  const isPdf =
    req.file.mimetype === "application/pdf" ||
    /\.pdf$/i.test(req.file.originalname || "");
  const analysis = isPdf
    ? await careerService.analysePdf(req.file, options)
    : await careerService.analyseDocx(req.file, options);
  res.json({
    success: true,
    saved_analysis_id: analysis.saved_analysis_id,
    extracted_skills: analysis.extracted_skills,
    detected_domain: analysis.detected_domain,
    domain_confidence: analysis.domain_confidence,
    inferred_skills: analysis.inferred_skills,
    selected_domain: analysis.selected_domain,
    domain_ranking: analysis.domain_ranking,
    domain_skill_analysis: analysis.domain_skill_analysis,
    jobs: analysis.matched_jobs,
    analysis,
    message: "Resume document analysis completed successfully",
  });
});

export const history = asyncHandler(async (req, res) => {
  const result = await careerService.getAnalysisHistory(req.user._id, {
    limit: req.query.limit,
  });
  res.json({
    success: true,
    ...result,
    message: "Resume analysis history fetched successfully",
  });
});

export const removeHistory = asyncHandler(async (req, res) => {
  await careerService.deleteAnalysisHistory(req.params.id, req.user._id);
  res.json({
    success: true,
    message: "Resume analysis record deleted successfully",
  });
});
