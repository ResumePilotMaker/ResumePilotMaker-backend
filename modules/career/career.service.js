import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { assertDocxSignature, assertPdfSignature } from "./career.upload.js";
import { AppError } from "../../shared/AppError.js";
import {
  getJobSource,
  loadDomains,
  loadDomainSkills,
  loadJobs,
} from "./career.provider.js";
import { careerJobs } from "./career.data.js";
import * as careerRepository from "./career.repository.js";
import {
  analyzeDomainSkillGaps,
  buildDomainSkillGaps,
  detectCandidateDomain,
  extractSkillsFromText,
  rankDomainsBySkillMatch,
  rankJobsAndFindSkillGaps,
} from "./career.engine.js";

const parseCandidateSkillsParam = (skillsParam) => {
  if (!skillsParam) return [];
  if (Array.isArray(skillsParam)) {
    return skillsParam.map((s) => String(s).trim()).filter(Boolean);
  }
  return String(skillsParam)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
};

export const resumeText = (resume = {}) => {
  if (typeof resume === "string") return resume;
  return [
    resume.title,
    resume.summary,
    resume.text,
    Array.isArray(resume.skills) ? resume.skills.join(", ") : resume.skills,
    resume.personalInfo?.role,
    resume.personalInfo?.about,
    ...(resume.experiences || resume.experience || []).flatMap((item) => [
      item.role,
      item.company,
      item.summary,
    ]),
    ...(resume.projects || []).flatMap((item) => [
      item.title,
      item.tech,
      item.details,
    ]),
    ...(resume.certifications || []).flatMap((item) => [item.name, item.issuer]),
    ...(resume.customSections || []).flatMap((item) => [item.title, item.details]),
  ]
    .filter(Boolean)
    .join(" ");
};

export const findJobs = (filters = {}) => {
  const {
    query = "",
    domain = "All",
    location = "All",
    mode = "All",
    skill = "",
    skills = [],
  } = typeof filters === "string" ? { query: filters } : filters;

  const candidateSkills = parseCandidateSkillsParam(skills);
  return rankJobsAndFindSkillGaps({
    jobs: careerJobs,
    candidateSkills,
    domain,
    query,
    location,
    mode,
    skill,
  });
};

export const getJobs = async (filters = {}) => {
  const {
    query = "",
    domain = "All",
    location = "All",
    mode = "All",
    skill = "",
    skills = "",
  } = filters;

  const candidateSkills = parseCandidateSkillsParam(skills);
  const [jobs, domains] = await Promise.all([
    loadJobs({ domain }),
    loadDomains(),
  ]);
  const source = getJobSource();
  const results = rankJobsAndFindSkillGaps({
    jobs,
    candidateSkills,
    domain,
    query,
    location,
    mode,
    skill,
  });

  return {
    jobs: results,
    domains,
    source,
  };
};

export const createJobCircular = async (payload) => {
  return careerRepository.create(payload);
};

export const removeJobCircular = async (id) => {
  return careerRepository.removeById(id);
};

export const cleanupExpiredJobs = async () => {
  const deletedCount = await careerRepository.purgeExpiredJobs();
  return { deletedCount };
};

export const getDomainSkills = async ({ domain = "" } = {}) => {
  const [domainSkills, domains] = await Promise.all([
    loadDomainSkills({ domain }),
    loadDomains(),
  ]);
  return {
    domain_skills: domainSkills,
    domainSkills,
    domains,
  };
};

export const saveDomainSkill = async (payload) => {
  return careerRepository.upsertDomainSkill(payload);
};

export const analyseResume = async (resume = {}, options = {}) => {
  const rawText = resumeText(resume);
  const requestedDomain =
    options.domain && options.domain !== "All" ? String(options.domain).trim() : "";

  const [allActiveJobs, allDomainSkills] = await Promise.all([
    loadJobs({ domain: "" }),
    loadDomainSkills({ domain: "" }),
  ]);

  const extraDbSkills = [
    ...allActiveJobs.flatMap((job) => job.required_skills || job.skills || []),
    ...allDomainSkills.map((row) => row.skill_name || row.skill),
  ];

  // Step 1: Extract candidate skills from CV text (Non-AI regex dictionary + domain_skill rows)
  const extractedSkills = extractSkillsFromText(rawText, extraDbSkills);

  // Step 2 (Workflow 1): Detect candidate's primary domain against `domain_skill`
  const domainRanking = rankDomainsBySkillMatch(
    extractedSkills,
    allActiveJobs,
    rawText,
    allDomainSkills,
  );
  const detectedDomain = detectCandidateDomain(
    extractedSkills,
    allActiveJobs,
    rawText,
    allDomainSkills,
  );
  const effectiveDomain = requestedDomain || detectedDomain;

  // Step 3: Filter & rank `job_circular` postings for the target domain
  const domainScopedJobs = rankJobsAndFindSkillGaps({
    jobs: allActiveJobs,
    candidateSkills: extractedSkills,
    domain: effectiveDomain,
  });

  const matchedJobs =
    domainScopedJobs.length > 0
      ? domainScopedJobs
      : rankJobsAndFindSkillGaps({
          jobs: allActiveJobs,
          candidateSkills: extractedSkills,
          domain: requestedDomain || "All",
        });

  // Step 4 (Workflow 2): Skill Gap Analysis against `domain_skill` proficiency levels (High/Medium/Low)
  const domainSkillAnalysis = analyzeDomainSkillGaps(
    extractedSkills,
    effectiveDomain,
    allDomainSkills,
  );

  const skillGaps = buildDomainSkillGaps(
    domainScopedJobs.length > 0 ? domainScopedJobs : matchedJobs,
    effectiveDomain,
    extractedSkills,
    allDomainSkills,
  );

  const topJob = (domainScopedJobs[0] ?? matchedJobs[0]) || null;
  const topScore = topJob ? topJob.match : Math.round(domainSkillAnalysis.domain_readiness_score);
  const exactScore = topJob ? topJob.match_score : domainSkillAnalysis.domain_readiness_score;

  const summary =
    extractedSkills.length > 0
      ? `Extracted ${extractedSkills.length} skill${extractedSkills.length === 1 ? "" : "s"} (${extractedSkills.join(", ")}) for ${effectiveDomain} (${domainSkillAnalysis.matched_count}/${domainSkillAnalysis.total_required_skills} domain_skill benchmarks matched, ${domainSkillAnalysis.domain_readiness_score}% domain readiness). Top circular match: ${topJob ? `${topJob.job_title} at ${topJob.company_name} (${topJob.match_score}% match)` : "No active circulars in this domain"}.`
      : `No known technical keywords from the master skill dictionary were detected. Add domain-specific skills for ${effectiveDomain} to improve job matching.`;

  const nextSteps =
    skillGaps.length > 0
      ? skillGaps.slice(0, 3).map(
          (gap) =>
            `Learn ${gap.skill} (${gap.proficiency_level || gap.priority} proficiency required — ${gap.reason})`,
        )
      : [
          `Apply directly to top-matching ${effectiveDomain} circulars`,
          "Add measurable project outcomes for your matched skills",
          "Keep your skill keywords aligned with target job circulars",
        ];

  return {
    score: topScore,
    match_score: exactScore,
    domain_readiness_score: domainSkillAnalysis.domain_readiness_score,
    domainReadinessScore: domainSkillAnalysis.domain_readiness_score,
    extracted_skills: extractedSkills,
    extractedSkills,
    detected_domain: detectedDomain,
    detectedDomain,
    selected_domain: effectiveDomain,
    selectedDomain: effectiveDomain,
    domain_ranking: domainRanking,
    domainRanking,
    domain_skill_analysis: domainSkillAnalysis,
    domainSkillAnalysis,
    summary,
    strengths:
      extractedSkills.length > 0
        ? extractedSkills
        : ["Structured resume layout"],
    skill_gaps: skillGaps,
    skillGaps,
    matched_jobs: matchedJobs,
    matchedJobs,
    domain_jobs: domainScopedJobs,
    domainJobs: domainScopedJobs,
    nextSteps,
  };
};

export const analysePdf = async (file, options = {}) => {
  assertPdfSignature(file);
  const parser = new PDFParse({ data: file.buffer });
  try {
    const parsed = await parser.getText();
    const text = parsed.text.trim();
    if (!text) {
      throw AppError.badRequest("The PDF does not contain readable text");
    }

    const result = await analyseResume({ summary: text }, options);
    return {
      ...result,
      source: "pdf",
      pages: parsed.total,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw AppError.badRequest("The PDF could not be read");
  } finally {
    await parser.destroy();
  }
};

export const analyseDocx = async (file, options = {}) => {
  assertDocxSignature(file);
  try {
    const parsed = await mammoth.extractRawText({ buffer: file.buffer });
    const text = parsed.value.trim();
    if (!text) {
      throw AppError.badRequest("The DOCX does not contain readable text");
    }

    const result = await analyseResume({ summary: text }, options);
    return {
      ...result,
      source: "docx",
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw AppError.badRequest("The DOCX could not be read");
  }
};
