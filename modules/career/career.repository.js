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

export const countActiveJobs = async () => {
  const rows = await query(
    `SELECT COUNT(*) AS total
       FROM job_circular
      WHERE application_deadline >= CURRENT_DATE`,
    [],
  );
  return Number(rows[0]?.total ?? 0);
};

export const seedDefaultJobsIfEmpty = async (jobs = defaultJobCirculars) => {
  await purgeExpiredJobs();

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
  await purgeExpiredJobs();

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

export const seedDefaultDomainSkills = async (items = defaultDomainSkills) => {
  const rows = items.map(toDomainSkillRow);
  let inserted = 0;

  await withTransaction(async (connection) => {
    for (const row of rows) {
      const [result] = await connection.execute(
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
      if (Number(result?.affectedRows ?? 0) === 1) {
        inserted += 1;
      }
    }
  });
  return inserted;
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
