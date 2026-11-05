import { query, withTransaction } from "../../db/pool.js";
import { toJobCircularDocument, toJobCircularRow } from "./career.model.js";
import { defaultJobCirculars } from "./career.data.js";

const JOB_CIRCULAR_COLUMNS = `id, company_name, domain, job_title, description,
  required_skills, location, work_mode, application_deadline, created_at`;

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
       FROM job_circular
      WHERE application_deadline >= CURRENT_DATE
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
