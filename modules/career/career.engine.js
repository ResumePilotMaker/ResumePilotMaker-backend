import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const skillsDictionary = require("./skillsDictionary.json");

export const normalise = (value) => String(value || "").trim().toLowerCase();

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Builds a regex that matches a skill phrase as a whole token in lowercase text,
 * correctly handling punctuation in skill names such as "C#", "C++", ".NET",
 * "Next.js", "Node.js", and "CI/CD", while preventing false substring matches
 * (e.g. "Java" inside "JavaScript", or "SQL" inside "PostgreSQL").
 */
const buildSkillRegex = (phrase) => {
  const lower = normalise(phrase);

  // Special guard for ambiguous short words in English resumes:
  if (lower === "go") {
    // Only match "Golang", "Go lang", or "Go" when followed by a comma/slash in a skills list
    return /(?<![a-z0-9])(?:golang|go\s+lang)(?![a-z0-9])/i;
  }
  if (lower === "r") {
    // Prevent matching middle initials ("John R. Smith") or "R&D"
    return /(?<![a-z0-9])(?:r\s+programming|rstudio|r\s+studio)(?![a-z0-9])/i;
  }
  if (lower === "testing") {
    // Do not match "user testing", "usability testing", "penetration testing", or "a/b testing" as Software Engineering "Testing"
    return /(?<!user\s)(?<!usability\s)(?<!penetration\s)(?<!a\/b\s)(?<!hypothesis\s)(?<![a-z0-9])testing(?![a-z0-9+#])/i;
  }

  const escaped = escapeRegex(lower).replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9+#])`, "i");
};

/**
 * Flattens the master dictionary + any additional skills from DB job circulars
 * into a deduplicated map of lowercase -> canonical skill name.
 */
export const getMasterSkillsMap = (extraSkills = []) => {
  const canonicalMap = new Map();

  for (const domainSkills of Object.values(skillsDictionary.domains || {})) {
    for (const skill of domainSkills) {
      const key = normalise(skill);
      if (key && !canonicalMap.has(key)) {
        canonicalMap.set(key, skill);
      }
    }
  }

  for (const skill of extraSkills) {
    const clean = String(skill || "").trim();
    const key = normalise(clean);
    if (key && !canonicalMap.has(key)) {
      canonicalMap.set(key, clean);
    }
  }

  return canonicalMap;
};

/**
 * Non-AI Dictionary-Based Keyword Extraction.
 *
 * Converts the raw CV text to lowercase and uses Regular Expressions against
 * the master skill dictionary (and aliases) to build the candidate's
 * `extracted_skills` array.
 */
export const extractSkillsFromText = (rawText = "", extraSkills = []) => {
  const text = String(rawText || "").toLowerCase();
  if (!text.trim()) return [];

  const canonicalMap = getMasterSkillsMap(extraSkills);
  const matchedByPosition = new Map();

  for (const [lowerSkill, canonicalSkill] of canonicalMap.entries()) {
    const regex = buildSkillRegex(lowerSkill);
    const match = regex.exec(text);
    if (match) {
      matchedByPosition.set(canonicalSkill, match.index);
    }
  }

  for (const [alias, canonicalSkill] of Object.entries(skillsDictionary.aliases || {})) {
    if (matchedByPosition.has(canonicalSkill)) continue;
    const regex = buildSkillRegex(alias);
    const match = regex.exec(text);
    if (match) {
      matchedByPosition.set(canonicalSkill, match.index);
    }
  }

  return [...matchedByPosition.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([skill]) => skill);
};

/**
 * Strict Set Theory Job Match & Skill Gap Calculation (No AI).
 *
 * - Intersection: Candidate Skills ∩ Job Required Skills = Matching Skills
 * - Score: (Count of Matching Skills / Count of Job Required Skills) * 100
 * - Skill Gap (Difference): Job Required Skills - Candidate Skills = Missing Skills
 */
export const computeJobMatch = (candidateSkills = [], job = {}) => {
  const requiredSkills = Array.isArray(job.required_skills)
    ? job.required_skills
    : Array.isArray(job.skills)
      ? job.skills
      : [];

  const candidateSet = new Set(candidateSkills.map(normalise).filter(Boolean));

  const matchingSkills = requiredSkills.filter((skill) =>
    candidateSet.has(normalise(skill)),
  );
  const missingSkills = requiredSkills.filter(
    (skill) => !candidateSet.has(normalise(skill)),
  );

  const rawScore =
    requiredSkills.length > 0
      ? (matchingSkills.length / requiredSkills.length) * 100
      : 0;

  const matchScore = Number(rawScore.toFixed(2));
  const matchRounded = Math.round(rawScore);
  const matchFloored = Math.floor(rawScore);

  return {
    ...job,
    required_skills: requiredSkills,
    skills: requiredSkills,
    matching_skills: matchingSkills,
    matchingSkills,
    missing_skills: missingSkills,
    missingSkills,
    skill_gap: missingSkills,
    skillGap: missingSkills,
    match_score: matchScore,
    matchScore,
    match_percentage: matchFloored,
    match: matchRounded,
  };
};

// Precompute how many domains each skill appears in so domain-unique skills
// (e.g. Figma, Pandas, Terraform, OWASP, Accounting, SEO, Django) carry high
// specificity weight while cross-domain skills (e.g. Python, SQL, Docker) do
// not bias toward Software Engineering.
const buildSkillDomainFrequency = () => {
  const freq = new Map();
  for (const skills of Object.values(skillsDictionary.domains || {})) {
    const uniqueInDomain = new Set(skills.map(normalise));
    for (const s of uniqueInDomain) {
      freq.set(s, (freq.get(s) || 0) + 1);
    }
  }
  return freq;
};

const SKILL_DOMAIN_FREQ = buildSkillDomainFrequency();

/**
 * Deterministically infers the candidate's primary domain using:
 * 1. Specificity-weighted extracted skills (unique domain skills weighted 4x higher than shared skills)
 * 2. Role/title and domain context keywords from the raw CV text
 * 3. Normalized best job match score per domain (independent of total job count per domain)
 */
export const detectCandidateDomain = (
  extractedSkills = [],
  jobs = [],
  rawText = "",
) => {
  const candidateSet = new Set(extractedSkills.map(normalise).filter(Boolean));
  const lowerText = String(rawText || "").toLowerCase();
  const domainScores = new Map();

  const domainsObj = skillsDictionary.domains || {};
  const domainKeywordsObj = skillsDictionary.domainKeywords || {};

  for (const [domain, skills] of Object.entries(domainsObj)) {
    let score = 0;

    // 1. Specificity-weighted skill overlap
    for (const skill of skills) {
      const key = normalise(skill);
      if (candidateSet.has(key)) {
        const domainCount = SKILL_DOMAIN_FREQ.get(key) || 1;
        score += domainCount === 1 ? 4.0 : 1.2 / domainCount;
      }
    }

    // 2. Role / title / domain context keywords in raw CV text
    if (lowerText) {
      const keywords = domainKeywordsObj[domain] || [];
      for (const kw of keywords) {
        const kwRegex = new RegExp(
          `(?<![a-z0-9])${escapeRegex(normalise(kw)).replace(/\s+/g, "\\s+")}(?![a-z0-9])`,
          "i",
        );
        if (kwRegex.test(lowerText)) {
          score += 5.0;
        }
      }
    }

    if (score > 0) {
      domainScores.set(domain, score);
    }
  }

  // 3. Best single-job match percentage per domain (normalized, so a domain
  // with 8 jobs does not outscore a domain with 2 jobs)
  const bestJobRatioByDomain = new Map();
  for (const job of jobs) {
    if (!job?.domain) continue;
    const required = job.required_skills || job.skills || [];
    if (required.length === 0) continue;
    const matchedCount = required.filter((s) => candidateSet.has(normalise(s))).length;
    if (matchedCount > 0) {
      const ratio = matchedCount / required.length;
      const prevBest = bestJobRatioByDomain.get(job.domain) || 0;
      if (ratio > prevBest) {
        bestJobRatioByDomain.set(job.domain, ratio);
      }
    }
  }

  for (const [domain, bestRatio] of bestJobRatioByDomain.entries()) {
    domainScores.set(domain, (domainScores.get(domain) || 0) + bestRatio * 4.0);
  }

  if (domainScores.size === 0) {
    return "Software Engineering";
  }

  return [...domainScores.entries()].sort((a, b) => b[1] - a[1])[0][0];
};

/**
 * Aggregates domain-specific missing skills across matched job circulars.
 */
export const buildDomainSkillGaps = (matchedJobs = [], targetDomain = "All") => {
  const scopedJobs =
    targetDomain && normalise(targetDomain) !== "all"
      ? matchedJobs.filter((j) => normalise(j.domain) === normalise(targetDomain))
      : matchedJobs;

  const jobsToInspect = scopedJobs.length > 0 ? scopedJobs : matchedJobs;
  const totalJobs = jobsToInspect.length || 1;
  const gapMap = new Map();

  for (const job of jobsToInspect) {
    for (const missing of job.missing_skills || []) {
      const key = normalise(missing);
      if (!key) continue;
      const entry = gapMap.get(key) || {
        skill: missing,
        count: 0,
        roles: [],
        domains: new Set(),
      };
      entry.count += 1;
      if (entry.roles.length < 2) {
        entry.roles.push(`${job.job_title || job.title} (${job.company_name || job.company})`);
      }
      if (job.domain) {
        entry.domains.add(job.domain);
      }
      gapMap.set(key, entry);
    }
  }

  return [...gapMap.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((entry, index) => {
      const demandRatio = Math.round((entry.count / totalJobs) * 100);
      const priority = entry.count >= 2 || index < 2 ? "High" : "Medium";
      const domainLabel =
        targetDomain && normalise(targetDomain) !== "all"
          ? targetDomain
          : [...entry.domains].join(", ") || "target";

      return {
        skill: entry.skill,
        priority,
        demandCount: entry.count,
        progress: Math.max(15, Math.min(85, 100 - demandRatio)),
        reason: `Missing for ${entry.count} ${domainLabel} circular${entry.count > 1 ? "s" : ""}: ${entry.roles.join(", ")}.`,
      };
    });
};

/**
 * Filters, computes Set Theory match scores & skill gaps, and sorts jobs by
 * highest match score descending.
 */
export const rankJobsAndFindSkillGaps = ({
  jobs = [],
  candidateSkills = [],
  domain = "All",
  query = "",
  location = "All",
  mode = "All",
  skill = "",
} = {}) => {
  const term = normalise(query);
  const requestedSkill = normalise(skill);
  const requestedDomain = normalise(domain);

  const filtered = jobs.filter((job) => {
    const matchesDomain =
      !requestedDomain ||
      requestedDomain === "all" ||
      normalise(job.domain) === requestedDomain;

    const jobSkills = job.required_skills || job.skills || [];
    const matchesText =
      !term ||
      [
        job.job_title,
        job.title,
        job.company_name,
        job.company,
        job.domain,
        job.description,
        job.location,
        ...jobSkills,
      ].some((value) => normalise(value).includes(term));

    const matchesLocation =
      !location ||
      location === "All" ||
      (location === "Remote"
        ? (job.work_mode || job.workMode) === "Remote"
        : normalise(job.location).includes(normalise(location)));

    const matchesMode =
      !mode || mode === "All" || (job.work_mode || job.workMode) === mode;

    const matchesSkill =
      !requestedSkill ||
      jobSkills.some((value) => normalise(value).includes(requestedSkill));

    return (
      matchesDomain &&
      matchesText &&
      matchesLocation &&
      matchesMode &&
      matchesSkill
    );
  });

  const scored = filtered.map((job) => computeJobMatch(candidateSkills, job));

  scored.sort((a, b) => {
    if (b.match_score !== a.match_score) {
      return b.match_score - a.match_score;
    }
    if (b.matching_skills.length !== a.matching_skills.length) {
      return b.matching_skills.length - a.matching_skills.length;
    }
    return a.missing_skills.length - b.missing_skills.length;
  });

  return scored;
};
