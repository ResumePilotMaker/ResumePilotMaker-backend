import { config } from "../../config/env.js";
import { AppError } from "../../shared/AppError.js";
import { careerJobs } from "./career.data.js";

const text = (value) => String(value || "").trim();

const normalizeJob = (job, index) => {
  const skills = Array.isArray(job.skills)
    ? job.skills.map(text).filter(Boolean).slice(0, 30)
    : [];
  if (!text(job.title) || !text(job.company) || !skills.length) {
    return null;
  }
  return {
    id: text(job.id) || `feed-job-${index + 1}`,
    title: text(job.title),
    company: text(job.company),
    location: text(job.location) || "Bangladesh",
    workMode: text(job.workMode) || "On-site",
    skills,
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

export const getJobSource = () => (config.career.jobFeedUrl ? "owned-feed" : "catalog");

export const loadJobs = async () => {
  if (!config.career.jobFeedUrl) return careerJobs;
  try {
    return await loadOwnedFeed();
  } catch (error) {
    console.error("Owned job feed unavailable:", error.message);
    throw AppError.serviceUnavailable("Job feed temporarily unavailable");
  }
};
