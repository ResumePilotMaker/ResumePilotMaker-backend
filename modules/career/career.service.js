import crypto from "node:crypto";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { assertDocxSignature, assertPdfSignature } from "./career.upload.js";
import { AppError } from "../../shared/AppError.js";
import {
  getJobSource,
  loadDomains,
  loadDomainSkills,
  loadJobs,
  loadLocations,
} from "./career.provider.js";
import { careerJobs } from "./career.data.js";
import * as careerRepository from "./career.repository.js";
import * as resumeRepository from "../resume/resume.repository.js";
import {
  analyzeDomainSkillGaps,
  buildDomainSkillGaps,
  domainConfidence,
  expandSkillsWithImplications,
  extractSkillsFromText,
  MIN_DOMAIN_SCORE,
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
  // Headline first (role/title), so domain detection can weight it highest.
  // Each part goes on its own line to preserve the CV's structure.
  return [
    resume.personalInfo?.role,
    resume.title,
    resume.summary,
    resume.text,
    resume.personalInfo?.about,
    Array.isArray(resume.skills) ? resume.skills.join(", ") : resume.skills,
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
    ...(resume.education || []).flatMap((item) => [item.degree, item.school]),
    ...(resume.certifications || []).flatMap((item) => [item.name, item.issuer]),
    ...(resume.customSections || []).flatMap((item) => [item.title, item.details]),
  ]
    .filter((part) => typeof part === "string" && part.trim())
    .join("\n");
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
  const [jobs, domains, locations] = await Promise.all([
    loadJobs({ domain }),
    loadDomains(),
    loadLocations(),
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
    locations,
    source,
  };
};

export const createJobCircular = async (payload) => {
  const storedDomain = await careerRepository.findDomainName(payload.domain);
  if (!storedDomain) {
    throw AppError.badRequest(
      `Unknown domain "${payload.domain}". Create it first in Admin Domains.`,
    );
  }
  return careerRepository.create({ ...payload, domain: storedDomain });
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
  const { inferred: inferredSkills } = expandSkillsWithImplications(extractedSkills);

  // Step 2 (Workflow 1): Detect candidate's primary domain against `domain_skill`
  const domainRanking = rankDomainsBySkillMatch(
    extractedSkills,
    allActiveJobs,
    rawText,
    allDomainSkills,
  );
  const confidence = domainConfidence(domainRanking);
  const detectedDomain =
    domainRanking.length > 0 && domainRanking[0].score >= MIN_DOMAIN_SCORE
      ? domainRanking[0].domain_name
      : null;
  // No silent default: if nothing is detected and the user did not pick a
  // domain, the analysis stays domain-less instead of pretending to be
  // "Software Engineering".
  const effectiveDomain = requestedDomain || detectedDomain || null;

  // Step 3: Filter & rank `job_circular` postings for the target domain
  const domainScopedJobs = effectiveDomain
    ? rankJobsAndFindSkillGaps({
        jobs: allActiveJobs,
        candidateSkills: extractedSkills,
        domain: effectiveDomain,
      })
    : [];

  const matchedJobs =
    domainScopedJobs.length > 0
      ? domainScopedJobs
      : rankJobsAndFindSkillGaps({
          jobs: allActiveJobs,
          candidateSkills: extractedSkills,
          domain: "All",
        }).filter((job) => job.matching_skills.length > 0);

  // Step 4 (Workflow 2): Skill Gap Analysis against `domain_skill` proficiency levels (High/Medium/Low)
  const domainSkillAnalysis = analyzeDomainSkillGaps(
    extractedSkills,
    effectiveDomain,
    allDomainSkills,
  );

  const skillGaps = buildDomainSkillGaps(
    domainScopedJobs,
    effectiveDomain,
    extractedSkills,
    allDomainSkills,
  );

  const topJob = domainScopedJobs[0] ?? matchedJobs[0] ?? null;
  const topScore = topJob ? topJob.match : Math.round(domainSkillAnalysis.domain_readiness_score);
  const exactScore = topJob ? topJob.match_score : domainSkillAnalysis.domain_readiness_score;

  let summary;
  if (!effectiveDomain) {
    summary =
      extractedSkills.length > 0
        ? `Extracted ${extractedSkills.length} skill${extractedSkills.length === 1 ? "" : "s"} (${extractedSkills.join(", ")}), but they are not specific enough to identify a career domain. Select a target domain to see your skill gaps.`
        : "Could not identify a career domain or any known skills in this resume. Make sure the file contains selectable text (not a scanned image), or select a target domain manually.";
  } else if (extractedSkills.length > 0) {
    summary = `Extracted ${extractedSkills.length} skill${extractedSkills.length === 1 ? "" : "s"} (${extractedSkills.join(", ")}) for ${effectiveDomain} (${domainSkillAnalysis.matched_count}/${domainSkillAnalysis.total_required_skills} core benchmarks matched, ${domainSkillAnalysis.domain_readiness_score}% domain readiness). Top circular match: ${topJob ? `${topJob.job_title} at ${topJob.company_name} (${topJob.match_score}% match)` : "No active circulars in this domain"}.`;
  } else {
    summary = `Your resume reads as ${effectiveDomain}, but no specific ${effectiveDomain} skills were found. Add a clear skills section to improve job matching.`;
  }

  const nextSteps = !effectiveDomain
    ? [
        "Select your target domain from the Target Domain list to get a skill gap report",
        "Add your current job title at the top of your resume",
        "List your tools and skills in a dedicated Skills section",
      ]
    : skillGaps.length > 0
      ? skillGaps.slice(0, 3).map(
          (gap) =>
            `Build ${gap.skill} (${gap.proficiency_level || gap.priority} priority — ${gap.reason})`,
        )
      : [
          `Apply directly to top-matching ${effectiveDomain} circulars`,
          "Add measurable project outcomes for your matched skills",
          "Keep your skill keywords aligned with target job circulars",
        ];

  let savedAnalysisId = null;
  if (options.userId) {
    try {
      let validResumeId = null;
      const candidateResumeId = options.resumeId || resume?._id || null;
      if (typeof candidateResumeId === "string" && candidateResumeId.length <= 36) {
        const owned = await resumeRepository.findByIdForUser(candidateResumeId, options.userId);
        if (owned) validResumeId = owned._id;
      }
      const saved = await careerRepository.saveCvAnalysis({
        id: crypto.randomUUID(),
        userId: options.userId,
        resumeId: validResumeId,
        source: options.source || "resume",
        fileName: options.fileName || resume?.title || null,
        detectedDomain,
        selectedDomain: effectiveDomain,
        domainConfidence: confidence?.level || null,
        readinessScore: domainSkillAnalysis.domain_readiness_score,
        topMatchScore: exactScore,
        extractedSkills,
        inferredSkills,
        skillGaps,
        summary,
        topJobTitle: topJob?.job_title || topJob?.title || null,
        topJobCompany: topJob?.company_name || topJob?.company || null,
      });
      savedAnalysisId = saved?.id ?? null;
    } catch (error) {
      // History persistence must never block returning a valid analysis result.
      console.error("Failed to save resume analysis snapshot:", error.message);
    }
  }

  return {
    saved_analysis_id: savedAnalysisId,
    savedAnalysisId,
    score: topScore,
    match_score: exactScore,
    domain_readiness_score: domainSkillAnalysis.domain_readiness_score,
    domainReadinessScore: domainSkillAnalysis.domain_readiness_score,
    extracted_skills: extractedSkills,
    extractedSkills,
    inferred_skills: inferredSkills,
    inferredSkills,
    detected_domain: detectedDomain,
    detectedDomain,
    domain_confidence: confidence,
    domainConfidence: confidence,
    selected_domain: effectiveDomain,
    selectedDomain: effectiveDomain,
    domain_ranking: domainRanking,
    domainRanking,
    domain_skill_analysis: domainSkillAnalysis,
    domainSkillAnalysis,
    summary,
    strengths: extractedSkills,
    skill_gaps: skillGaps,
    skillGaps,
    matched_jobs: matchedJobs,
    matchedJobs,
    domain_jobs: domainScopedJobs,
    domainJobs: domainScopedJobs,
    nextSteps,
  };
};

export const getAnalysisHistory = async (userId, { limit = 10 } = {}) => {
  const history = await careerRepository.findCvAnalysesByUser(userId, { limit });
  return {
    latest: history[0] ?? null,
    history,
  };
};

export const deleteAnalysisHistory = async (id, userId) => {
  const removed = await careerRepository.deleteCvAnalysisForUser(id, userId);
  if (!removed) {
    throw AppError.notFound("Analysis record not found");
  }
};

export const analysePdf = async (file, options = {}) => {
  assertPdfSignature(file);
  const parser = new PDFParse({ data: file.buffer });
  try {
    const parsed = await parser.getText();
    const text = parsed.text.trim();
    if (!text) {
      throw AppError.badRequest(
        "This PDF contains no selectable text (it may be a scanned image or flattened design). Export a text-selectable PDF/DOCX, or use the Paste Text tab.",
      );
    }

    const result = await analyseResume(
      { summary: text },
      { ...options, source: "pdf", fileName: file.originalname || null },
    );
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
      throw AppError.badRequest(
        "This DOCX contains no readable text. Make sure your resume content is not stored only as images, or use the Paste Text tab.",
      );
    }

    const result = await analyseResume(
      { summary: text },
      { ...options, source: "docx", fileName: file.originalname || null },
    );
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
