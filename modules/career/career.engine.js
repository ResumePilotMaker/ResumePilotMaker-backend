import { createRequire } from "node:module";
import { defaultDomainSkills } from "./career.data.js";
import { PROFICIENCY_WEIGHTS } from "./career.model.js";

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

// Precompute how many domains each skill appears in across both `domain_skill`
// and `skillsDictionary` so domain-unique skills (e.g. Figma, Pandas, Terraform,
// OWASP, Accounting, SEO, Django, PyTorch, Next.js) carry high specificity weight
// while cross-domain skills (e.g. Python, SQL, Docker) do not bias toward one domain.
const buildSkillDomainFrequency = (domainSkillRows = defaultDomainSkills) => {
  const domainsBySkill = new Map();

  for (const [domain, skills] of Object.entries(skillsDictionary.domains || {})) {
    for (const skill of skills) {
      const key = normalise(skill);
      if (!key) continue;
      if (!domainsBySkill.has(key)) domainsBySkill.set(key, new Set());
      domainsBySkill.get(key).add(normalise(domain));
    }
  }

  for (const row of domainSkillRows) {
    const key = normalise(row.skill_name ?? row.skill);
    const domain = normalise(row.domain_name ?? row.domain);
    if (!key || !domain) continue;
    if (!domainsBySkill.has(key)) domainsBySkill.set(key, new Set());
    domainsBySkill.get(key).add(domain);
  }

  const freq = new Map();
  for (const [key, domainSet] of domainsBySkill.entries()) {
    freq.set(key, domainSet.size);
  }
  return freq;
};

const DEFAULT_SKILL_DOMAIN_FREQ = buildSkillDomainFrequency(defaultDomainSkills);

/**
 * WORKFLOW 1: Domain Detection using `domain_skill` proficiency weights & specificity.
 *
 * Ranks all job domains by matching the candidate's extracted CV skills against
 * the `domain_skill` table (`proficiency_level` ENUM('High','Medium','Low')).
 */
export const rankDomainsBySkillMatch = (
  extractedSkills = [],
  jobs = [],
  rawText = "",
  domainSkillRows = defaultDomainSkills,
) => {
  const activeDomainSkills =
    Array.isArray(domainSkillRows) && domainSkillRows.length > 0
      ? domainSkillRows
      : defaultDomainSkills;

  const candidateSet = new Set(extractedSkills.map(normalise).filter(Boolean));
  const lowerText = String(rawText || "").toLowerCase();
  const skillFreq =
    activeDomainSkills === defaultDomainSkills
      ? DEFAULT_SKILL_DOMAIN_FREQ
      : buildSkillDomainFrequency(activeDomainSkills);

  // Group `domain_skill` rows by domain_name
  const rowsByDomain = new Map();
  for (const row of activeDomainSkills) {
    const domain = row.domain_name ?? row.domain;
    if (!domain) continue;
    if (!rowsByDomain.has(domain)) rowsByDomain.set(domain, []);
    rowsByDomain.get(domain).push(row);
  }

  // Ensure any domain in skillsDictionary is also represented
  for (const [domain, skills] of Object.entries(skillsDictionary.domains || {})) {
    if (!rowsByDomain.has(domain)) {
      rowsByDomain.set(
        domain,
        skills.map((s) => ({
          domain_name: domain,
          skill_name: s,
          proficiency_level: "Medium",
          weight: 2,
          is_core: false,
        })),
      );
    }
  }

  // Best single-job match ratio per domain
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

  const domainKeywordsObj = skillsDictionary.domainKeywords || {};
  const rankings = [];

  for (const [domain, rows] of rowsByDomain.entries()) {
    let score = 0;
    let weightedProficiencyScore = 0;
    let totalDomainWeight = 0;
    let highMatches = 0;
    const matchedSkills = [];

    for (const row of rows) {
      const skillName = row.skill_name ?? row.skill;
      const key = normalise(skillName);
      const level = row.proficiency_level ?? row.proficiencyLevel ?? "Medium";
      const weight = Number(row.weight ?? PROFICIENCY_WEIGHTS[level] ?? 2);
      const isCore = Boolean(row.is_core ?? row.isCore ?? level === "High");
      totalDomainWeight += weight;

      if (candidateSet.has(key)) {
        matchedSkills.push({
          skill_name: skillName,
          proficiency_level: level,
          weight,
        });
        weightedProficiencyScore += weight;
        if (level === "High") highMatches += 1;

        const domainCount = skillFreq.get(key) || 1;
        const specificityMultiplier = domainCount === 1 ? 1.8 : 1 / domainCount;
        const coreBoost = isCore ? 1.35 : 1.0;
        score += weight * coreBoost * specificityMultiplier;
      }
    }

    // Role / title / domain context keywords in raw CV text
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

    // Best single-job circular match ratio in this domain
    const bestRatio = bestJobRatioByDomain.get(domain) || 0;
    if (bestRatio > 0) {
      score += bestRatio * 4.0;
    }

    const coveragePct =
      totalDomainWeight > 0
        ? Number(((weightedProficiencyScore / totalDomainWeight) * 100).toFixed(2))
        : 0;

    if (score > 0) {
      rankings.push({
        domain_name: domain,
        score: Number(score.toFixed(2)),
        matched_skill_count: matchedSkills.length,
        weighted_proficiency_score: weightedProficiencyScore,
        high_proficiency_matches: highMatches,
        domain_coverage_pct: coveragePct,
        matched_skills: matchedSkills,
      });
    }
  }

  rankings.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.high_proficiency_matches !== a.high_proficiency_matches) {
      return b.high_proficiency_matches - a.high_proficiency_matches;
    }
    return b.domain_coverage_pct - a.domain_coverage_pct;
  });

  return rankings;
};

/**
 * Deterministically infers the candidate's primary domain using `domain_skill`.
 */
export const detectCandidateDomain = (
  extractedSkills = [],
  jobs = [],
  rawText = "",
  domainSkillRows = defaultDomainSkills,
) => {
  const rankings = rankDomainsBySkillMatch(
    extractedSkills,
    jobs,
    rawText,
    domainSkillRows,
  );
  if (rankings.length === 0) {
    return "Software Engineering";
  }
  return rankings[0].domain_name;
};

const LEVEL_ORDER = { High: 0, Medium: 1, Low: 2 };
const PROGRESS_BY_LEVEL = { High: 20, Medium: 50, Low: 75 };

/**
 * WORKFLOW 2: Domain Skill Gap Analysis against `domain_skill`.
 *
 * Compares the skills found in the user's CV against the required skills and
 * their proficiency levels (`High`, `Medium`, `Low`) in the `domain_skill`
 * table for the target domain to identify what skills the user has matched
 * vs. what skills they are missing or need to improve.
 */
export const analyzeDomainSkillGaps = (
  candidateSkills = [],
  targetDomain = "Software Engineering",
  domainSkillRows = defaultDomainSkills,
) => {
  const activeDomainSkills =
    Array.isArray(domainSkillRows) && domainSkillRows.length > 0
      ? domainSkillRows
      : defaultDomainSkills;

  const candidateSet = new Set(candidateSkills.map(normalise).filter(Boolean));
  const cleanDomain = normalise(targetDomain);

  const domainRows = activeDomainSkills
    .filter((row) => normalise(row.domain_name ?? row.domain) === cleanDomain)
    .sort((a, b) => {
      const levelA = a.proficiency_level ?? a.proficiencyLevel ?? "Medium";
      const levelB = b.proficiency_level ?? b.proficiencyLevel ?? "Medium";
      if ((LEVEL_ORDER[levelA] ?? 1) !== (LEVEL_ORDER[levelB] ?? 1)) {
        return (LEVEL_ORDER[levelA] ?? 1) - (LEVEL_ORDER[levelB] ?? 1);
      }
      return String(a.skill_name ?? a.skill).localeCompare(
        String(b.skill_name ?? b.skill),
      );
    });

  const matchedDomainSkills = [];
  const missingDomainSkills = [];
  const breakdown = {
    High: { total: 0, matched: 0, missing: 0, matched_skills: [], missing_skills: [] },
    Medium: { total: 0, matched: 0, missing: 0, matched_skills: [], missing_skills: [] },
    Low: { total: 0, matched: 0, missing: 0, matched_skills: [], missing_skills: [] },
  };

  let totalWeight = 0;
  let matchedWeight = 0;

  for (const row of domainRows) {
    const skillName = row.skill_name ?? row.skill;
    const level = row.proficiency_level ?? row.proficiencyLevel ?? "Medium";
    const weight = Number(row.weight ?? PROFICIENCY_WEIGHTS[level] ?? 2);
    const isCore = Boolean(row.is_core ?? row.isCore ?? level === "High");
    const bucket = breakdown[level] || breakdown.Medium;

    bucket.total += 1;
    totalWeight += weight;

    if (candidateSet.has(normalise(skillName))) {
      bucket.matched += 1;
      bucket.matched_skills.push(skillName);
      matchedWeight += weight;
      matchedDomainSkills.push({
        skill_name: skillName,
        skill: skillName,
        domain_name: row.domain_name ?? row.domain ?? targetDomain,
        proficiency_level: level,
        weight,
        is_core: isCore,
        status: "Matched",
      });
    } else {
      bucket.missing += 1;
      bucket.missing_skills.push(skillName);
      const recommendation =
        level === "High"
          ? `Critical gap — High proficiency required for core ${targetDomain} roles.`
          : level === "Medium"
            ? `Moderate gap — Medium proficiency recommended to strengthen ${targetDomain} competency.`
            : `Foundational / bonus gap — Low proficiency required as a supporting skill in ${targetDomain}.`;

      missingDomainSkills.push({
        skill_name: skillName,
        skill: skillName,
        domain_name: row.domain_name ?? row.domain ?? targetDomain,
        proficiency_level: level,
        priority: level,
        weight,
        is_core: isCore,
        status: "Missing",
        recommendation,
      });
    }
  }

  const readinessScore =
    totalWeight > 0 ? Number(((matchedWeight / totalWeight) * 100).toFixed(2)) : 0;

  return {
    domain_name: targetDomain,
    total_required_skills: domainRows.length,
    matched_count: matchedDomainSkills.length,
    missing_count: missingDomainSkills.length,
    domain_readiness_score: readinessScore,
    matched_domain_skills: matchedDomainSkills,
    missing_domain_skills: missingDomainSkills,
    proficiency_breakdown: breakdown,
  };
};

/**
 * Combines `domain_skill` proficiency levels (`High`, `Medium`, `Low`) with
 * active `job_circular` demand counts to produce prioritized skill gaps.
 */
export const buildDomainSkillGaps = (
  matchedJobs = [],
  targetDomain = "All",
  candidateSkills = [],
  domainSkillRows = defaultDomainSkills,
) => {
  const activeDomainSkills =
    Array.isArray(domainSkillRows) && domainSkillRows.length > 0
      ? domainSkillRows
      : defaultDomainSkills;

  const candidateSet = new Set(candidateSkills.map(normalise).filter(Boolean));
  const scopedJobs =
    targetDomain && normalise(targetDomain) !== "all"
      ? matchedJobs.filter((j) => normalise(j.domain) === normalise(targetDomain))
      : matchedJobs;

  const jobsToInspect = scopedJobs.length > 0 ? scopedJobs : matchedJobs;
  const gapMap = new Map();

  // 1. Seed gapMap from `domain_skill` table for targetDomain (if specific domain)
  if (targetDomain && normalise(targetDomain) !== "all") {
    for (const row of activeDomainSkills) {
      if (normalise(row.domain_name ?? row.domain) !== normalise(targetDomain)) {
        continue;
      }
      const skillName = row.skill_name ?? row.skill;
      const key = normalise(skillName);
      if (!key || candidateSet.has(key)) continue;

      const level = row.proficiency_level ?? row.proficiencyLevel ?? "Medium";
      gapMap.set(key, {
        skill: skillName,
        proficiency_level: level,
        weight: Number(row.weight ?? PROFICIENCY_WEIGHTS[level] ?? 2),
        is_core: Boolean(row.is_core ?? row.isCore ?? level === "High"),
        count: 0,
        roles: [],
        domains: new Set([row.domain_name ?? row.domain]),
        fromDomainTable: true,
      });
    }
  }

  // 2. Enrich with missing skills across active `job_circular` rows
  for (const job of jobsToInspect) {
    for (const missing of job.missing_skills || []) {
      const key = normalise(missing);
      if (!key || candidateSet.has(key)) continue;

      // Look up proficiency level in domain_skill if not already in gapMap
      let domainRow = null;
      if (!gapMap.has(key)) {
        domainRow =
          activeDomainSkills.find(
            (r) =>
              normalise(r.skill_name ?? r.skill) === key &&
              normalise(r.domain_name ?? r.domain) === normalise(job.domain || targetDomain),
          ) ||
          activeDomainSkills.find((r) => normalise(r.skill_name ?? r.skill) === key);
      }

      const defaultLevel = domainRow
        ? (domainRow.proficiency_level ?? domainRow.proficiencyLevel ?? "Medium")
        : "Medium";

      const entry = gapMap.get(key) || {
        skill: missing,
        proficiency_level: defaultLevel,
        weight: Number(domainRow?.weight ?? PROFICIENCY_WEIGHTS[defaultLevel] ?? 2),
        is_core: Boolean(domainRow?.is_core ?? defaultLevel === "High"),
        count: 0,
        roles: [],
        domains: new Set(),
        fromDomainTable: Boolean(domainRow),
      };

      entry.count += 1;
      if (entry.roles.length < 2) {
        entry.roles.push(
          `${job.job_title || job.title} (${job.company_name || job.company})`,
        );
      }
      if (job.domain) {
        entry.domains.add(job.domain);
      }
      gapMap.set(key, entry);
    }
  }

  return [...gapMap.values()]
    .sort((a, b) => {
      // Prioritize skills demanded by active circulars AND by High > Medium > Low proficiency level
      const aHasCircularDemand = a.count > 0 ? 1 : 0;
      const bHasCircularDemand = b.count > 0 ? 1 : 0;
      if (bHasCircularDemand !== aHasCircularDemand) {
        return bHasCircularDemand - aHasCircularDemand;
      }
      const levelDiff =
        (LEVEL_ORDER[a.proficiency_level] ?? 1) -
        (LEVEL_ORDER[b.proficiency_level] ?? 1);
      if (levelDiff !== 0) return levelDiff;
      if (b.count !== a.count) return b.count - a.count;
      return a.skill.localeCompare(b.skill);
    })
    .slice(0, 10)
    .map((entry) => {
      const level = entry.proficiency_level || "Medium";
      const domainLabel =
        targetDomain && normalise(targetDomain) !== "all"
          ? targetDomain
          : [...entry.domains].join(", ") || "target";

      const circularReason =
        entry.count > 0
          ? `Missing in ${entry.count} ${domainLabel} circular${entry.count > 1 ? "s" : ""}: ${entry.roles.join(", ")}.`
          : `Standard ${domainLabel} domain skill benchmark.`;

      return {
        skill: entry.skill,
        proficiency_level: level,
        proficiencyLevel: level,
        priority: level,
        weight: entry.weight,
        is_core: entry.is_core,
        demandCount: entry.count,
        progress: PROGRESS_BY_LEVEL[level] ?? 50,
        reason: `${level} proficiency required in ${domainLabel} (domain_skill). ${circularReason}`,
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
