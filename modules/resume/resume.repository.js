import { query, withTransaction } from "../../db/pool.js";
import {
  SECTIONS,
  newResumeId,
  normalizeSectionRow,
  toResumeDocument,
  toResumeRow,
} from "./resume.model.js";

const RESUME_COLUMNS = `id, user_id, template_id, title, summary, skills,
  pi_fullname, pi_email, pi_phone, pi_location, pi_website, pi_about, pi_role,
  created_at, updated_at`;

const loadSectionsFor = async (resumeIds, runner = query) => {
  const byResume = new Map(resumeIds.map((id) => [id, {}]));
  if (resumeIds.length === 0) return byResume;

  const placeholders = resumeIds.map(() => "?").join(", ");

  for (const section of SECTIONS) {
    const columns = section.fields.join(", ");
    const rows = await runner(
      `SELECT resume_id, ${columns}
         FROM ${section.table}
        WHERE resume_id IN (${placeholders})
        ORDER BY resume_id, position ASC`,
      resumeIds,
    );

    for (const id of resumeIds) {
      byResume.get(id)[section.key] = [];
    }
    for (const row of rows) {
      byResume.get(row.resume_id)?.[section.key].push(row);
    }
  }

  return byResume;
};

const replaceSections = async (connection, resumeId, payload) => {
  for (const section of SECTIONS) {
    const incoming = payload[section.key];
    if (incoming === undefined) continue;

    await connection.execute(
      `DELETE FROM ${section.table} WHERE resume_id = ?`,
      [resumeId],
    );

    const rows = Array.isArray(incoming) ? incoming : [];
    if (rows.length === 0) continue;

    const columns = ["resume_id", "position", ...section.fields];
    const tuple = `(${columns.map(() => "?").join(", ")})`;
    const values = [];
    for (const [index, row] of rows.entries()) {
      const clean = normalizeSectionRow(section, row);
      values.push(resumeId, index, ...section.fields.map((f) => clean[f]));
    }

    await connection.query(
      `INSERT INTO ${section.table} (${columns.join(", ")})
       VALUES ${rows.map(() => tuple).join(", ")}`,
      values,
    );
  }
};

export const findAllByUser = async (userId) => {
  const rows = await query(
    `SELECT ${RESUME_COLUMNS}
       FROM resumes
      WHERE user_id = ?
      ORDER BY updated_at DESC`,
    [userId],
  );
  if (rows.length === 0) return [];

  const sections = await loadSectionsFor(rows.map((r) => r.id));
  return rows.map((row) => toResumeDocument(row, sections.get(row.id)));
};

export const findByIdForUser = async (id, userId) => {
  const rows = await query(
    `SELECT ${RESUME_COLUMNS}
       FROM resumes
      WHERE id = ? AND user_id = ?
      LIMIT 1`,
    [id, userId],
  );
  if (rows.length === 0) return null;

  const sections = await loadSectionsFor([id]);
  return toResumeDocument(rows[0], sections.get(id));
};

export const create = async (userId, payload) => {
  const id = newResumeId();
  const row = toResumeRow(payload);

  await withTransaction(async (connection) => {
    await connection.execute(
      `INSERT INTO resumes
         (id, user_id, template_id, title, summary, skills,
          pi_fullname, pi_email, pi_phone, pi_location, pi_website,
          pi_about, pi_role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        row.template_id,
        row.title,
        row.summary,
        row.skills,
        row.pi_fullname,
        row.pi_email,
        row.pi_phone,
        row.pi_location,
        row.pi_website,
        row.pi_about,
        row.pi_role,
      ],
    );

    const sectionPayload = {};
    for (const section of SECTIONS) {
      sectionPayload[section.key] = payload[section.key] ?? [];
    }
    await replaceSections(connection, id, sectionPayload);
  });

  return findByIdForUser(id, userId);
};

export const update = async (id, userId, payload) => {
  const existing = await findByIdForUser(id, userId);
  if (!existing) return null;

  const row = toResumeRow(payload, existing);

  await withTransaction(async (connection) => {
    await connection.execute(
      `UPDATE resumes
          SET template_id = ?, title = ?, summary = ?, skills = ?,
              pi_fullname = ?, pi_email = ?, pi_phone = ?, pi_location = ?,
              pi_website = ?, pi_about = ?, pi_role = ?,
              -- Refreshed on every write. The old schema needed a Mongoose
              -- hook for this; here it is simply part of the statement, so the
              -- "most recently edited first" ordering cannot silently break.
              updated_at = CURRENT_TIMESTAMP(3)
        WHERE id = ? AND user_id = ?`,
      [
        row.template_id,
        row.title,
        row.summary,
        row.skills,
        row.pi_fullname,
        row.pi_email,
        row.pi_phone,
        row.pi_location,
        row.pi_website,
        row.pi_about,
        row.pi_role,
        id,
        userId,
      ],
    );

    await replaceSections(connection, id, payload);
  });

  return findByIdForUser(id, userId);
};

export const remove = async (id, userId) => {
  const result = await query(
    `DELETE FROM resumes WHERE id = ? AND user_id = ?`,
    [id, userId],
  );
  return result.affectedRows > 0;
};
