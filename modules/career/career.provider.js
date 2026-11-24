import { config } from "../../config/env.js";
import { AppError } from "../../shared/AppError.js";
import * as careerRepository from "./career.repository.js";
import { JOB_DOMAINS, toDomainSkillDocument, toDomainSkillRow } from "./career.model.js";
import { defaultDomainSkills } from "./career.data.js";

const text = (value) => String(value || "").trim();

const normalizeJob = (job, index) => {
  const skills = Array.isArray(job.required_skills ?? job.skills)
    ? (job.required_skills ?? job.skills).map(text).filter(Boolean).slice(0, 30)
    : [];
  const title = text(job.job_title ?? job.title);
  const company = text(job.company_name ?? job.company);
  if (!title || !company || !skills.length) {
    return null;
  }
  return {
    id: text(job.id) || `feed-job-${index + 1}`,
    company_name: company,
    company,
    domain: text(job.domain) || "Software Engineering",
    job_title: title,
    title,
    description: text(job.description),
    required_skills: skills,
    skills,
    location: text(job.location) || "Bangladesh",
    work_mode: text(job.work_mode ?? job.workMode) || "On-site",
    workMode: text(job.work_mode ?? job.workMode) || "On-site",
    application_deadline: job.application_deadline ?? job.applicationDeadline ?? null,
    applicationDeadline: job.application_deadline ?? job.applicationDeadline ?? null,
    match: Number.isFinite(Number(job.match)) ? Math.max(0, Math.min(100, Number(job.match))) : 0,
    posted: text(job.posted) || "Recently posted",
    source: text(job.source) || "Partner feed",
    url: text(job.url),
  };
};

const loadOwnedFeed = async () => {
  const response = await fetch(config.career.jobFeedUrl, {
    signal: AbortSignal.timeout(config.career.jobFeedTimeoutMs),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Job feed returned HTTP ${response.status}`);
  }
  const payload = await response.json();
  const jobs = Array.isArray(payload) ? payload : payload.jobs;
  if (!Array.isArray(jobs)) {
    throw new Error("Job feed must return an array or an object with a jobs array");
  }
  const normalized = jobs.map(normalizeJob).filter(Boolean);
  if (!normalized.length) {
    throw new Error("Job feed returned no valid jobs");
  }
  return normalized;
};

export const getJobSource = () => (config.career.jobFeedUrl ? "owned-feed" : "database");

export const loadJobs = async ({ domain = "" } = {}) => {
  if (config.career.jobFeedUrl) {
    try {
      return await loadOwnedFeed();
    } catch (error) {
      console.error("Owned job feed unavailable:", error.message);
      throw AppError.serviceUnavailable("Job feed temporarily unavailable");
    }
  }

  return careerRepository.findActiveJobs({ domain });
};

export const loadDomains = async () => {
  try {
    const dbDomains = await careerRepository.findDistinctDomains();
    if (dbDomains.length > 0) return dbDomains;
  } catch {
    // Fallback to static domain list if DB is unavailable
  }
  return [...JOB_DOMAINS];
};

export const loadLocations = async () => {
  if (config.career.jobFeedUrl) {
    return ["Remote"];
  }
  try {
    return await careerRepository.findDistinctLocations();
  } catch {
    return [];
  }
};

export const loadDomainSkills = async ({ domain = "" } = {}) => {
  try {
    const rows = await careerRepository.findDomainSkills({ domain });
    if (rows.length > 0) return rows;
  } catch {
    // Fallback to in-memory seed if called without an active DB connection
  }

  const normalizedDomain = String(domain || "").trim().toLowerCase();
  const filtered =
    normalizedDomain && normalizedDomain !== "all"
      ? defaultDomainSkills.filter(
          (item) => String(item.domain_name).toLowerCase() === normalizedDomain,
        )
      : defaultDomainSkills;
  return filtered.map((item) => toDomainSkillDocument(toDomainSkillRow(item)));
};
