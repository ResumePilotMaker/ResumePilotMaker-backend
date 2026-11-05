import crypto from "node:crypto";

export const newJobCircularId = () => crypto.randomUUID();

export const WORK_MODES = Object.freeze(["Remote", "Hybrid", "On-site"]);

export const JOB_DOMAINS = Object.freeze([
  "Software Engineering",
  "Data & Analytics",
  "DevOps & Cloud",
  "Product & Design",
  "Cybersecurity",
  "Finance",
  "Marketing",
]);

const parseJsonArray = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
};

const formatDeadlineLabel = (deadline) => {
  if (!deadline) return "Open circular";
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime())) return "Open circular";
  return `Apply by ${date.toISOString().slice(0, 10)}`;
};

export const toJobCircularDocument = (row) => {
  if (!row) return null;

  const requiredSkills = parseJsonArray(row.required_skills);
  const workMode = WORK_MODES.includes(row.work_mode) ? row.work_mode : "On-site";
  const rawLocation = String(row.location || "Dhaka").trim();
  const displayLocation = rawLocation.includes(workMode)
    ? rawLocation
    : `${rawLocation} · ${workMode}`;

  return {
    id: row.id,
    company_name: row.company_name,
    company: row.company_name,
    domain: row.domain,
    job_title: row.job_title,
    title: row.job_title,
    description: row.description ?? "",
    required_skills: requiredSkills,
    skills: requiredSkills,
    location: displayLocation,
    city: rawLocation,
    work_mode: workMode,
    workMode,
    application_deadline: row.application_deadline,
    applicationDeadline: row.application_deadline,
    created_at: row.created_at,
    createdAt: row.created_at,
    posted: formatDeadlineLabel(row.application_deadline),
    source: "ResumePilot DB",
    match: 0,
    match_score: 0,
    match_percentage: 0,
    matching_skills: [],
    matchingSkills: [],
    missing_skills: requiredSkills,
    missingSkills: requiredSkills,
    skill_gap: requiredSkills,
  };
};

export const toJobCircularRow = (job = {}) => {
  const skills = parseJsonArray(job.required_skills ?? job.skills);
  const workMode = WORK_MODES.includes(job.work_mode ?? job.workMode)
    ? (job.work_mode ?? job.workMode)
    : "On-site";
  const deadlineInput = job.application_deadline ?? job.applicationDeadline;
  const deadline = deadlineInput ? new Date(deadlineInput) : new Date(Date.now() + 30 * 86400_000);

  return {
    id: job.id ? String(job.id).trim() : newJobCircularId(),
    company_name: String(job.company_name ?? job.company ?? "").trim(),
    domain: String(job.domain ?? "Software Engineering").trim(),
    job_title: String(job.job_title ?? job.title ?? "").trim(),
    description: String(job.description ?? "").trim(),
    required_skills: JSON.stringify(skills),
    location: String(job.location ?? "Dhaka").trim(),
    work_mode: workMode,
    application_deadline: deadline,
  };
};
