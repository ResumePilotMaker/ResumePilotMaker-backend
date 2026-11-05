import crypto from "node:crypto";

export const newJobCircularId = () => crypto.randomUUID();
export const newDomainSkillId = () => crypto.randomUUID();

export const WORK_MODES = Object.freeze(["Remote", "Hybrid", "On-site"]);

export const PROFICIENCY_LEVELS = Object.freeze(["High", "Medium", "Low"]);

export const PROFICIENCY_WEIGHTS = Object.freeze({
  High: 3,
  Medium: 2,
  Low: 1,
});

export const JOB_DOMAINS = Object.freeze([
  "Software Engineering",
  "Frontend Development",
  "Machine Learning",
  "Data & Analytics",
  "Data Engineering & Big Data",
  "DevOps & Cloud",
  "Product & Design",
  "Cybersecurity",
  "Finance",
  "Marketing",
  "Mobile App Development",
  "QA & Software Testing",
  "Game Development",
  "Blockchain & Web3",
  "Embedded Systems & IoT",
  "Database Administration",
  "Network Engineering",
  "IT Support & System Administration",
  "Human Resources (HR)",
  "Sales & Business Development",
  "Project Management",
  "Supply Chain & Logistics",
  "Operations Management",
  "Customer Success & Support",
  "Technical Writing",
  "Graphic Design & Multimedia",
  "E-Commerce Management",
  "Healthcare & Medical Informatics",
  "Bioinformatics & Computational Biology",
  "Civil & Structural Engineering",
  "Mechanical Engineering",
  "Electrical & Electronics Engineering",
  "Legal & Corporate Compliance",
  "Education & Instructional Design",
  "Content Creation & Video Production",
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

export const toDomainSkillDocument = (row) => {
  if (!row) return null;
  const level = PROFICIENCY_LEVELS.includes(row.proficiency_level)
    ? row.proficiency_level
    : "Medium";

  return {
    id: row.id,
    domain_name: row.domain_name,
    domain: row.domain_name,
    skill_name: row.skill_name,
    skill: row.skill_name,
    proficiency_level: level,
    proficiencyLevel: level,
    weight: Number(row.weight ?? PROFICIENCY_WEIGHTS[level]),
    is_core: Boolean(row.is_core),
    isCore: Boolean(row.is_core),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

export const toDomainSkillRow = (item = {}) => {
  const level = PROFICIENCY_LEVELS.includes(
    item.proficiency_level ?? item.proficiencyLevel,
  )
    ? (item.proficiency_level ?? item.proficiencyLevel)
    : "Medium";
  const weight = Number(item.weight ?? PROFICIENCY_WEIGHTS[level]);
  const isCore =
    item.is_core !== undefined
      ? item.is_core
        ? 1
        : 0
      : level === "High"
        ? 1
        : 0;

  return {
    id: item.id ? String(item.id).trim() : newDomainSkillId(),
    domain_name: String(item.domain_name ?? item.domain ?? "").trim(),
    skill_name: String(item.skill_name ?? item.skill ?? "").trim(),
    proficiency_level: level,
    weight,
    is_core: isCore,
  };
};
