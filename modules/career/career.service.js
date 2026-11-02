import { careerJobs, careerSkillGaps } from "./career.data.js";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { assertDocxSignature, assertPdfSignature } from "./career.upload.js";
import { AppError } from "../../shared/AppError.js";
import { getJobSource, loadJobs } from "./career.provider.js";

const normalise = (value) => String(value || "").trim().toLowerCase();

const resumeText = (resume) =>
  [
    resume.title,
    resume.summary,
    resume.skills,
    resume.personalInfo?.role,
    resume.personalInfo?.about,
    ...(resume.experience || []).flatMap((item) => [item.role, item.company, item.summary]),
    ...(resume.projects || []).flatMap((item) => [item.title, item.tech, item.details]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

export const findJobs = (filters = {}) => {
  const { query = "", location = "All", mode = "All", skill = "" } =
    typeof filters === "string" ? { query: filters } : filters;
  const term = normalise(query);
  const requestedSkill = normalise(skill);

  return careerJobs.filter((job) => {
    const matchesText =
      !term ||
      [job.title, job.company, job.location, ...job.skills].some((value) =>
        normalise(value).includes(term),
      );
    const matchesLocation =
      location === "All" ||
      (location === "Remote" ? job.workMode === "Remote" : job.location.includes(location));
    const matchesMode = mode === "All" || job.workMode === mode;
    const matchesSkill =
      !requestedSkill ||
      job.skills.some((value) => normalise(value).includes(requestedSkill));
    return matchesText && matchesLocation && matchesMode && matchesSkill;
  });
};

export const getJobs = async (filters = {}) => {
  const jobs = await loadJobs();
  const source = getJobSource();
  const results = findJobsFrom(jobs, filters);
  return { jobs: results, source };
};

const findJobsFrom = (jobs, filters = {}) => {
  const { query = "", location = "All", mode = "All", skill = "" } =
    typeof filters === "string" ? { query: filters } : filters;
  const term = normalise(query);
  const requestedSkill = normalise(skill);

  return jobs.filter((job) => {
    const matchesText =
      !term ||
      [job.title, job.company, job.location, ...job.skills].some((value) =>
        normalise(value).includes(term),
      );
    const matchesLocation =
      location === "All" ||
      (location === "Remote" ? job.workMode === "Remote" : job.location.includes(location));
    const matchesMode = mode === "All" || job.workMode === mode;
    const matchesSkill =
      !requestedSkill ||
      job.skills.some((value) => normalise(value).includes(requestedSkill));
    return matchesText && matchesLocation && matchesMode && matchesSkill;
  });
};

export const analyseResume = (resume) => {
  const text = resumeText(resume);
  const gaps = careerSkillGaps.map((gap) => ({
    ...gap,
    progress: text.includes(normalise(gap.skill)) ? 70 : 25,
  }));
  const covered = gaps.filter((gap) => gap.progress >= 70).length;

  return {
    score: Math.min(95, 60 + covered * 8),
    summary: "Your experience is a strong starting point for modern technology roles.",
    strengths: ["Relevant professional experience", "Transferable technical skills", "Clear career direction"],
    skillGaps: gaps,
    nextSteps: [
      "Add measurable outcomes to two experience bullets",
      "Build one project that demonstrates a priority skill",
      "Highlight collaboration and ownership in your resume",
    ],
  };
};

export const analysePdf = async (file) => {
  assertPdfSignature(file);
  const parser = new PDFParse({ data: file.buffer });
  try {
    const parsed = await parser.getText();
    const text = parsed.text.trim();
    if (!text) {
      throw AppError.badRequest("The PDF does not contain readable text");
    }

    return {
      ...analyseResume({ summary: text }),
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

export const analyseDocx = async (file) => {
  assertDocxSignature(file);
  try {
    const parsed = await mammoth.extractRawText({ buffer: file.buffer });
    const text = parsed.value.trim();
    if (!text) {
      throw AppError.badRequest("The DOCX does not contain readable text");
    }

    return {
      ...analyseResume({ summary: text }),
      source: "docx",
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw AppError.badRequest("The DOCX could not be read");
  }
};
