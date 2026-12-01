import { query, withTransaction } from "../../db/pool.js";
import {
  toDomainSkillDocument,
  toDomainSkillRow,
  toJobCircularDocument,
  toJobCircularRow,
} from "./career.model.js";
import { defaultDomainSkills, defaultJobCirculars } from "./career.data.js";

const JOB_CIRCULAR_COLUMNS = `id, company_name, domain, job_title, description,
  required_skills, location, work_mode, application_deadline, created_at`;

const DOMAIN_SKILL_COLUMNS = `id, domain_name, skill_name, proficiency_level,
  weight, is_core, created_at, updated_at`;

/**
 * Deletes expired job postings from the database.
 *
 * Matches the blueprint SQL:
 *   DELETE FROM job_circular WHERE application_deadline < CURRENT_DATE;
 */
export const purgeExpiredJobs = async () => {
  const result = await query(
    `DELETE FROM job_circular WHERE application_deadline < CURRENT_DATE`,
    [],
  );
  return Number(result?.affectedRows ?? 0);
};

export const countAllJobs = async () => {
  const rows = await query(`SELECT COUNT(*) AS total FROM job_circular`, []);
  return Number(rows[0]?.total ?? 0);
};

export const countActiveJobs = async () => {
  const rows = await query(
    `SELECT COUNT(*) AS total
       FROM job_circular
      WHERE application_deadline >= CURRENT_DATE`,
    [],
  );
  return Number(rows[0]?.total ?? 0);
};

export const seedDefaultJobsIfEmpty = async (
  jobs = defaultJobCirculars,
  { onlyIfEmpty = true } = {},
) => {
  await purgeExpiredJobs();

  if (onlyIfEmpty && (await countAllJobs()) > 0) {
    return 0;
  }

  const rows = jobs.map(toJobCircularRow);
  let inserted = 0;

  await withTransaction(async (connection) => {
    for (const row of rows) {
      const [result] = await connection.execute(
        `INSERT IGNORE INTO job_circular
           (id, company_name, domain, job_title, description,
            required_skills, location, work_mode, application_deadline)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          row.company_name,
          row.domain,
          row.job_title,
          row.description,
          row.required_skills,
          row.location,
          row.work_mode,
          row.application_deadline,
        ],
      );
      inserted += Number(result?.affectedRows ?? 0);
    }
  });
  return inserted;
};

export const findActiveJobs = async ({ domain = "" } = {}) => {
  const normalizedDomain = String(domain || "").trim();
  const filterByDomain =
    normalizedDomain && normalizedDomain.toLowerCase() !== "all";

  const sql = filterByDomain
    ? `SELECT ${JOB_CIRCULAR_COLUMNS}
         FROM job_circular
        WHERE application_deadline >= CURRENT_DATE
          AND LOWER(domain) = LOWER(?)
        ORDER BY created_at DESC`
    : `SELECT ${JOB_CIRCULAR_COLUMNS}
         FROM job_circular
        WHERE application_deadline >= CURRENT_DATE
        ORDER BY created_at DESC`;

  const params = filterByDomain ? [normalizedDomain] : [];
  const rows = await query(sql, params);
  return rows.map(toJobCircularDocument);
};

export const findDistinctLocations = async () => {
  const rows = await query(
    `SELECT DISTINCT TRIM(location) AS city, work_mode
       FROM job_circular
      WHERE application_deadline >= CURRENT_DATE`,
    [],
  );
  const cities = new Set();
  let hasRemote = false;
  for (const row of rows) {
    if (row.city) cities.add(row.city);
    if (row.work_mode === "Remote") hasRemote = true;
  }
  const sorted = [...cities].sort((a, b) => a.localeCompare(b));
  if (hasRemote && !sorted.some((c) => c.toLowerCase() === "remote")) {
    sorted.push("Remote");
  }
  return sorted;
};

export const findDistinctDomains = async () => {
  const rows = await query(
    `SELECT DISTINCT domain
       FROM (
         SELECT domain FROM job_circular WHERE application_deadline >= CURRENT_DATE
         UNION
         SELECT domain_name AS domain FROM domain_skill
       ) AS combined_domains
      ORDER BY domain ASC`,
    [],
  );
  return rows.map((row) => row.domain).filter(Boolean);
};

export const findById = async (id) => {
  const rows = await query(
    `SELECT ${JOB_CIRCULAR_COLUMNS}
       FROM job_circular
      WHERE id = ?
      LIMIT 1`,
    [id],
  );
  return toJobCircularDocument(rows[0]);
};

export const create = async (payload) => {
  const row = toJobCircularRow(payload);
  await query(
    `INSERT INTO job_circular
       (id, company_name, domain, job_title, description,
        required_skills, location, work_mode, application_deadline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.company_name,
      row.domain,
      row.job_title,
      row.description,
      row.required_skills,
      row.location,
      row.work_mode,
      row.application_deadline,
    ],
  );
  return findById(row.id);
};

export const removeById = async (id) => {
  const result = await query(`DELETE FROM job_circular WHERE id = ?`, [id]);
  return Number(result?.affectedRows ?? 0) > 0;
};

/* ==========================================================================
   domain_skill Repository Methods & Relational Workflows
   ========================================================================== */

export const countDomainSkills = async () => {
  const rows = await query(`SELECT COUNT(*) AS total FROM domain_skill`, []);
  return Number(rows[0]?.total ?? 0);
};

/**
 * Inserts default domain_skill rows that are MISSING. Existing rows are never
 * overwritten, so admin edits (proficiency, weight, is_core) survive restarts.
 * With `onlyIfEmpty`, nothing is inserted unless the table is empty — used at
 * boot so a renamed/removed default domain is not resurrected.
 */
export const seedDefaultDomainSkills = async (
  items = defaultDomainSkills,
  { onlyIfEmpty = false } = {},
) => {
  if (onlyIfEmpty && (await countDomainSkills()) > 0) {
    return 0;
  }
  const rows = items.map(toDomainSkillRow);
  const existingRows = await query(`SELECT domain_name, skill_name FROM domain_skill`, []);
  const existing = new Set(
    existingRows.map((r) => `${r.domain_name.toLowerCase()}\u0000${r.skill_name.toLowerCase()}`),
  );
  const missing = rows.filter(
    (row) => !existing.has(`${row.domain_name.toLowerCase()}\u0000${row.skill_name.toLowerCase()}`),
  );
  if (missing.length === 0) return 0;

  await withTransaction(async (connection) => {
    for (const row of missing) {
      await connection.execute(
        `INSERT INTO domain_skill
           (id, domain_name, skill_name, proficiency_level, weight, is_core)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [row.id, row.domain_name, row.skill_name, row.proficiency_level, row.weight, row.is_core],
      );
    }
  });
  return missing.length;
};


export const findDomainSkills = async ({ domain = "" } = {}) => {
  const normalizedDomain = String(domain || "").trim();
  const filterByDomain =
    normalizedDomain && normalizedDomain.toLowerCase() !== "all";

  const sql = filterByDomain
    ? `SELECT ${DOMAIN_SKILL_COLUMNS}
         FROM domain_skill
        WHERE LOWER(domain_name) = LOWER(?)
        ORDER BY FIELD(proficiency_level, 'High', 'Medium', 'Low'),
                 is_core DESC,
                 skill_name ASC`
    : `SELECT ${DOMAIN_SKILL_COLUMNS}
         FROM domain_skill
        ORDER BY domain_name ASC,
                 FIELD(proficiency_level, 'High', 'Medium', 'Low'),
                 is_core DESC,
                 skill_name ASC`;

  const params = filterByDomain ? [normalizedDomain] : [];
  const rows = await query(sql, params);
  return rows.map(toDomainSkillDocument);
};

export const findDomainSkillById = async (id) => {
  const rows = await query(
    `SELECT ${DOMAIN_SKILL_COLUMNS}
       FROM domain_skill
      WHERE id = ?
      LIMIT 1`,
    [id],
  );
  return toDomainSkillDocument(rows[0]);
};

export const upsertDomainSkill = async (payload) => {
  const row = toDomainSkillRow(payload);
  await query(
    `INSERT INTO domain_skill
       (id, domain_name, skill_name, proficiency_level, weight, is_core)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       proficiency_level = VALUES(proficiency_level),
       weight = VALUES(weight),
       is_core = VALUES(is_core)`,
    [
      row.id,
      row.domain_name,
      row.skill_name,
      row.proficiency_level,
      row.weight,
      row.is_core,
    ],
  );

  const rows = await query(
    `SELECT ${DOMAIN_SKILL_COLUMNS}
       FROM domain_skill
      WHERE domain_name = ? AND skill_name = ?
      LIMIT 1`,
    [row.domain_name, row.skill_name],
  );
  return toDomainSkillDocument(rows[0]);
};

/**
 * WORKFLOW 1 (SQL): Domain Detection via `domain_skill`
 *
 * Matches extracted candidate skills against `domain_skill` and computes:
 * - matched_skill_count: number of matched skills in each domain
 * - weighted_proficiency_score: SUM(weight) where High=3, Medium=2, Low=1
 * - high_proficiency_matches: count of High-proficiency core skills matched
 * - specificity_adjusted_score: weights skills inverse to how many domains share them
 * - domain_coverage_pct: percentage of the domain's total proficiency weight covered
 */
export const detectDomainViaSql = async (candidateSkills = []) => {
  const cleanSkills = candidateSkills
    .map((s) => String(s || "").trim().toLowerCase())
    .filter(Boolean);

  if (cleanSkills.length === 0) {
    return [];
  }

  const placeholders = cleanSkills.map(() => "?").join(", ");
  const sql = `
    SELECT
      ds.domain_name,
      COUNT(*) AS matched_skill_count,
      SUM(ds.weight) AS weighted_proficiency_score,
      SUM(CASE WHEN ds.proficiency_level = 'High' THEN 1 ELSE 0 END) AS high_proficiency_matches,
      ROUND(
        SUM(
          (CASE WHEN ds.is_core = 1 THEN ds.weight * 1.5 ELSE ds.weight END) /
          GREATEST(skill_freq.domain_count, 1)
        ),
        2
      ) AS specificity_adjusted_score,
      ROUND(
        (SUM(ds.weight) / NULLIF(domain_totals.total_weight, 0)) * 100,
        2
      ) AS domain_coverage_pct
    FROM domain_skill ds
    INNER JOIN (
      SELECT domain_name, SUM(weight) AS total_weight
      FROM domain_skill
      GROUP BY domain_name
    ) AS domain_totals
      ON domain_totals.domain_name = ds.domain_name
    INNER JOIN (
      SELECT LOWER(skill_name) AS lower_skill, COUNT(DISTINCT domain_name) AS domain_count
      FROM domain_skill
      GROUP BY LOWER(skill_name)
    ) AS skill_freq
      ON skill_freq.lower_skill = LOWER(ds.skill_name)
    WHERE LOWER(ds.skill_name) IN (${placeholders})
    GROUP BY ds.domain_name, domain_totals.total_weight
    ORDER BY
      specificity_adjusted_score DESC,
      domain_coverage_pct DESC,
      high_proficiency_matches DESC,
      weighted_proficiency_score DESC
  `;

  const rows = await query(sql, cleanSkills);
  return rows.map((row) => ({
    domain_name: row.domain_name,
    matched_skill_count: Number(row.matched_skill_count ?? 0),
    weighted_proficiency_score: Number(row.weighted_proficiency_score ?? 0),
    high_proficiency_matches: Number(row.high_proficiency_matches ?? 0),
    specificity_adjusted_score: Number(row.specificity_adjusted_score ?? 0),
    domain_coverage_pct: Number(row.domain_coverage_pct ?? 0),
  }));
};

/**
 * WORKFLOW 2 (SQL): Skill Gap Analysis against `domain_skill`
 *
 * Compares the candidate's extracted CV skills against all required skills
 * and their `proficiency_level` (High, Medium, Low) for the target domain.
 */
export const analyzeDomainSkillGapViaSql = async (
  domainName,
  candidateSkills = [],
) => {
  const cleanDomain = String(domainName || "").trim();
  if (!cleanDomain) return [];

  const cleanSkills = candidateSkills
    .map((s) => String(s || "").trim().toLowerCase())
    .filter(Boolean);

  if (cleanSkills.length === 0) {
    const rows = await query(
      `SELECT
         ds.id,
         ds.domain_name,
         ds.skill_name,
         ds.proficiency_level,
         ds.weight,
         ds.is_core,
         'Missing' AS gap_status
       FROM domain_skill ds
       WHERE LOWER(ds.domain_name) = LOWER(?)
       ORDER BY FIELD(ds.proficiency_level, 'High', 'Medium', 'Low'),
                ds.is_core DESC,
                ds.skill_name ASC`,
      [cleanDomain],
    );
    return rows;
  }

  const placeholders = cleanSkills.map(() => "?").join(", ");
  const sql = `
    SELECT
      ds.id,
      ds.domain_name,
      ds.skill_name,
      ds.proficiency_level,
      ds.weight,
      ds.is_core,
      CASE
        WHEN LOWER(ds.skill_name) IN (${placeholders}) THEN 'Matched'
        ELSE 'Missing'
      END AS gap_status
    FROM domain_skill ds
    WHERE LOWER(ds.domain_name) = LOWER(?)
    ORDER BY
      FIELD(gap_status, 'Missing', 'Matched'),
      FIELD(ds.proficiency_level, 'High', 'Medium', 'Low'),
      ds.is_core DESC,
      ds.skill_name ASC
  `;

  return query(sql, [...cleanSkills, cleanDomain]);
};

/* ==========================================================================
   Admin: job circular + domain skill management
   ========================================================================== */

/** Every circular, including expired ones (admin view). */
export const findAllJobsForAdmin = async ({ domain = "", includeExpired = true } = {}) => {
  const where = [];
  const params = [];
  if (domain) {
    where.push("LOWER(domain) = LOWER(?)");
    params.push(domain);
  }
  if (!includeExpired) {
    where.push("application_deadline >= CURRENT_DATE");
  }
  const rows = await query(
    `SELECT ${JOB_CIRCULAR_COLUMNS}
       FROM job_circular
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY created_at DESC`,
    params,
  );
  return rows.map(toJobCircularDocument);
};

const JOB_UPDATABLE = {
  company_name: (v) => String(v).trim(),
  domain: (v) => String(v).trim(),
  job_title: (v) => String(v).trim(),
  description: (v) => String(v ?? "").trim(),
  required_skills: (v) =>
    JSON.stringify([...new Set(v.map((s) => String(s).trim()).filter(Boolean))]),
  location: (v) => String(v).trim(),
  work_mode: (v) => v,
  application_deadline: (v) => new Date(v),
};

/** Partial update; returns the updated circular or null when not found. */
export const updateJob = async (id, changes = {}) => {
  const sets = [];
  const params = [];
  for (const [column, convert] of Object.entries(JOB_UPDATABLE)) {
    if (changes[column] === undefined) continue;
    sets.push(`${column} = ?`);
    params.push(convert(changes[column]));
  }
  if (sets.length > 0) {
    const result = await query(
      `UPDATE job_circular SET ${sets.join(", ")} WHERE id = ?`,
      [...params, id],
    );
    if (Number(result?.affectedRows ?? 0) === 0) return null;
  }
  return findById(id);
};

/** Distinct domains with their skill counts. */
export const listDomainSummaries = async () => {
  const rows = await query(
    `SELECT domain_name,
            COUNT(*) AS skill_count,
            SUM(proficiency_level = 'High') AS high_count,
            SUM(proficiency_level = 'Medium') AS medium_count,
            SUM(proficiency_level = 'Low') AS low_count
       FROM domain_skill
      GROUP BY domain_name
      ORDER BY domain_name ASC`,
    [],
  );
  return rows.map((row) => ({
    domain_name: row.domain_name,
    skill_count: Number(row.skill_count),
    high_count: Number(row.high_count),
    medium_count: Number(row.medium_count),
    low_count: Number(row.low_count),
  }));
};

/** Canonical stored spelling of a domain (case-insensitive), or null. */
export const findDomainName = async (domainName) => {
  const rows = await query(
    `SELECT domain_name FROM domain_skill WHERE LOWER(domain_name) = LOWER(?) LIMIT 1`,
    [String(domainName || "").trim()],
  );
  return rows[0]?.domain_name ?? null;
};

/** Existing skill names (lower-cased) for a domain. */
export const findSkillNamesForDomain = async (domainName) => {
  const rows = await query(
    `SELECT skill_name FROM domain_skill WHERE LOWER(domain_name) = LOWER(?)`,
    [domainName],
  );
  return new Set(rows.map((row) => row.skill_name.toLowerCase()));
};

/** Inserts many domain_skill rows atomically. */
export const insertDomainSkills = async (items = []) => {
  const rows = items.map(toDomainSkillRow);
  await withTransaction(async (connection) => {
    for (const row of rows) {
      await connection.execute(
        `INSERT INTO domain_skill
           (id, domain_name, skill_name, proficiency_level, weight, is_core)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [row.id, row.domain_name, row.skill_name, row.proficiency_level, row.weight, row.is_core],
      );
    }
  });
  return findDomainSkills({ domain: rows[0]?.domain_name ?? "" });
};

/** Partial update of one domain_skill row; null when not found. */
export const updateDomainSkillById = async (id, changes = {}) => {
  const sets = [];
  const params = [];
  if (changes.skill_name !== undefined) {
    sets.push("skill_name = ?");
    params.push(String(changes.skill_name).trim());
  }
  if (changes.proficiency_level !== undefined) {
    sets.push("proficiency_level = ?");
    params.push(changes.proficiency_level);
  }
  if (changes.weight !== undefined) {
    sets.push("weight = ?");
    params.push(Number(changes.weight));
  }
  if (changes.is_core !== undefined) {
    sets.push("is_core = ?");
    params.push(changes.is_core ? 1 : 0);
  }
  const existing = await findDomainSkillById(id);
  if (!existing) return null;
  if (sets.length > 0) {
    await query(`UPDATE domain_skill SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
  }
  return findDomainSkillById(id);
};

/** Renames a domain across domain_skill and job_circular in one transaction. */
export const renameDomain = async (from, to) => {
  let updated = 0;
  await withTransaction(async (connection) => {
    const [skills] = await connection.execute(
      `UPDATE domain_skill SET domain_name = ? WHERE LOWER(domain_name) = LOWER(?)`,
      [to, from],
    );
    await connection.execute(
      `UPDATE job_circular SET domain = ? WHERE LOWER(domain) = LOWER(?)`,
      [to, from],
    );
    updated = Number(skills?.affectedRows ?? 0);
  });
  return updated;
};

export const countDomainSkillsForDomain = async (domainName) => {
  const rows = await query(
    `SELECT COUNT(*) AS total FROM domain_skill WHERE LOWER(domain_name) = LOWER(?)`,
    [domainName],
  );
  return Number(rows[0]?.total ?? 0);
};

export const countJobsForDomain = async (domainName) => {
  const rows = await query(
    `SELECT COUNT(*) AS total FROM job_circular WHERE LOWER(domain) = LOWER(?)`,
    [domainName],
  );
  return Number(rows[0]?.total ?? 0);
};

export const deleteDomainSkillById = async (id) => {
  const result = await query(`DELETE FROM domain_skill WHERE id = ?`, [id]);
  return Number(result?.affectedRows ?? 0) > 0;
};

/* ==========================================================================
   Resume Analysis History (`resume_analyses`)
   ========================================================================== */

const parseJsonSafe = (value, fallback) => {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const toCvAnalysisDocument = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    resumeId: row.resume_id ?? null,
    source: row.source,
    fileName: row.file_name ?? null,
    detectedDomain: row.detected_domain ?? null,
    detected_domain: row.detected_domain ?? null,
    selectedDomain: row.selected_domain ?? null,
    selected_domain: row.selected_domain ?? null,
    domainConfidence: row.domain_confidence ?? null,
    readinessScore: Number(row.readiness_score ?? 0),
    domain_readiness_score: Number(row.readiness_score ?? 0),
    topMatchScore: Number(row.top_match_score ?? 0),
    score: Math.round(Number(row.top_match_score ?? 0)),
    extractedSkills: parseJsonSafe(row.extracted_skills, []),
    extracted_skills: parseJsonSafe(row.extracted_skills, []),
    inferredSkills: parseJsonSafe(row.inferred_skills, []),
    inferred_skills: parseJsonSafe(row.inferred_skills, []),
    skillGaps: parseJsonSafe(row.skill_gaps, []),
    skill_gaps: parseJsonSafe(row.skill_gaps, []),
    summary: row.summary ?? "",
    topJobTitle: row.top_job_title ?? null,
    topJobCompany: row.top_job_company ?? null,
    createdAt: row.created_at,
  };
};

export const saveCvAnalysis = async ({
  id,
  userId,
  resumeId = null,
  source = "resume",
  fileName = null,
  detectedDomain = null,
  selectedDomain = null,
  domainConfidence = null,
  readinessScore = 0,
  topMatchScore = 0,
  extractedSkills = [],
  inferredSkills = [],
  skillGaps = [],
  summary = "",
  topJobTitle = null,
  topJobCompany = null,
}) => {
  await query(
    `INSERT INTO resume_analyses
       (id, user_id, resume_id, source, file_name, detected_domain, selected_domain,
        domain_confidence, readiness_score, top_match_score, extracted_skills,
        inferred_skills, skill_gaps, summary, top_job_title, top_job_company)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      userId,
      resumeId || null,
      String(source || "resume").slice(0, 32),
      fileName ? String(fileName).slice(0, 255) : null,
      detectedDomain ? String(detectedDomain).slice(0, 191) : null,
      selectedDomain ? String(selectedDomain).slice(0, 191) : null,
      domainConfidence ? String(domainConfidence).slice(0, 32) : null,
      Number(readinessScore) || 0,
      Number(topMatchScore) || 0,
      JSON.stringify(Array.isArray(extractedSkills) ? extractedSkills : []),
      JSON.stringify(Array.isArray(inferredSkills) ? inferredSkills : []),
      JSON.stringify(Array.isArray(skillGaps) ? skillGaps.slice(0, 10) : []),
      String(summary || ""),
      topJobTitle ? String(topJobTitle).slice(0, 255) : null,
      topJobCompany ? String(topJobCompany).slice(0, 255) : null,
    ],
  );
  const rows = await query(`SELECT * FROM resume_analyses WHERE id = ? LIMIT 1`, [id]);
  return toCvAnalysisDocument(rows[0]);
};

export const findCvAnalysesByUser = async (userId, { limit = 10 } = {}) => {
  const safeLimit = Math.max(1, Math.min(50, Number.parseInt(limit, 10) || 10));
  const rows = await query(
    `SELECT *
       FROM resume_analyses
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ${safeLimit}`,
    [userId],
  );
  return rows.map(toCvAnalysisDocument);
};

export const deleteCvAnalysisForUser = async (id, userId) => {
  const result = await query(
    `DELETE FROM resume_analyses WHERE id = ? AND user_id = ?`,
    [id, userId],
  );
  return Number(result?.affectedRows ?? 0) > 0;
};
