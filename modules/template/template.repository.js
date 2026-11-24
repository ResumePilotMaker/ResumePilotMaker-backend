import { query, withTransaction } from "../../db/pool.js";
import { normalizeDesign, toTemplateDocument, toTemplateRow } from "./template.model.js";

/**
 * Data access for templates — raw parameterised SQL.
 */

const TEMPLATE_COLUMNS = `id, slug, name, layout_style, category, description,
  tags, styling, design, preview_image, is_active, version, popularity,
  created_at, updated_at`;

export const findAllActive = async () => {
  const rows = await query(
    `SELECT ${TEMPLATE_COLUMNS}
       FROM templates
      WHERE is_active = 1
      ORDER BY popularity DESC, name ASC`,
    [],
  );
  return rows.map(toTemplateDocument);
};

/**
 * Looks up an active template by surrogate id *or* slug.
 *
 * Accepting both keeps older links working: the previous API matched on
 * Mongo's `_id`, while the UI navigates using the slug.
 */
export const findActiveByIdOrSlug = async (identifier) => {
  const rows = await query(
    `SELECT ${TEMPLATE_COLUMNS}
       FROM templates
      WHERE (id = ? OR slug = ?) AND is_active = 1
      LIMIT 1`,
    [identifier, identifier],
  );
  return toTemplateDocument(rows[0]);
};

/**
 * Replaces the whole catalogue in one transaction.
 *
 * Matching the previous deleteMany + insertMany semantics, but atomically: if
 * an insert fails the old catalogue is rolled back intact, rather than leaving
 * the app with zero templates.
 */
export const replaceAll = async (templates) => {
  const rows = templates.map(toTemplateRow);

  await withTransaction(async (connection) => {
    // DELETE, not TRUNCATE: TRUNCATE performs an implicit commit, which would
    // silently end the transaction and make a rollback impossible.
    await connection.execute(`DELETE FROM templates`);

    for (const row of rows) {
      await connection.execute(
        `INSERT INTO templates
           (id, slug, name, layout_style, category, description,
            tags, styling, design, preview_image, is_active, version, popularity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          row.slug,
          row.name,
          row.layout_style,
          row.category,
          row.description,
          row.tags,
          row.styling,
          row.design,
          row.preview_image,
          row.is_active,
          row.version,
          row.popularity,
        ],
      );
    }
  });

  return rows.length;
};

export const countAll = async () => {
  const rows = await query(`SELECT COUNT(*) AS total FROM templates`, []);
  return Number(rows[0]?.total ?? 0);
};

/* Admin: single-template management ---------------------------------------- */

/** Any template (active or not) by surrogate id or slug. */
export const findByIdOrSlug = async (identifier) => {
  const rows = await query(
    `SELECT ${TEMPLATE_COLUMNS}
       FROM templates
      WHERE id = ? OR slug = ?
      LIMIT 1`,
    [identifier, identifier],
  );
  return toTemplateDocument(rows[0]);
};

/** Every template including inactive ones (admin view), enriched with real resume usage counts. */
export const findAll = async () => {
  const [rows, usageRows] = await Promise.all([
    query(`SELECT ${TEMPLATE_COLUMNS} FROM templates ORDER BY popularity DESC, created_at DESC`, []),
    query(`SELECT template_id, COUNT(*) AS total FROM resumes GROUP BY template_id`, []),
  ]);
  const usageMap = new Map(
    usageRows.map((r) => [String(r.template_id), Number(r.total ?? 0)]),
  );
  return rows.map((row) => {
    const doc = toTemplateDocument(row);
    return {
      ...doc,
      resumeCount: usageMap.get(doc.id) ?? 0,
    };
  });
};

export const existsBySlug = async (slug) => {
  const rows = await query(`SELECT 1 FROM templates WHERE slug = ? LIMIT 1`, [slug]);
  return rows.length > 0;
};

/** Inserts one template directly into the DB and returns it. */
export const create = async (template) => {
  const row = toTemplateRow(template);
  await query(
    `INSERT INTO templates
       (id, slug, name, layout_style, category, description,
        tags, styling, design, preview_image, is_active, version, popularity)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id, row.slug, row.name, row.layout_style, row.category, row.description,
      row.tags, row.styling, row.design, row.preview_image, row.is_active, row.version, row.popularity,
    ],
  );
  return findByIdOrSlug(row.id);
};

const TEMPLATE_UPDATABLE = {
  name: ["name", (v) => String(v).trim()],
  layoutStyle: ["layout_style", (v) => String(v).trim()],
  category: ["category", (v) => v],
  description: ["description", (v) => (v === null ? null : String(v))],
  tags: ["tags", (v) => JSON.stringify(v)],
  styling: ["styling", (v) => JSON.stringify(v)],
  design: ["design", (v) => JSON.stringify(normalizeDesign(v))],
  previewImage: ["preview_image", (v) => (v === null ? null : String(v))],
  isActive: ["is_active", (v) => (v ? 1 : 0)],
  version: ["version", (v) => Number(v)],
  popularity: ["popularity", (v) => Number(v)],
};

/** Partial update by id or slug; null when not found. */
export const update = async (identifier, changes = {}) => {
  const existing = await findByIdOrSlug(identifier);
  if (!existing) return null;
  const sets = ["updated_at = CURRENT_TIMESTAMP(3)"];
  const params = [];
  for (const [key, [column, convert]] of Object.entries(TEMPLATE_UPDATABLE)) {
    if (changes[key] === undefined) continue;
    sets.push(`${column} = ?`);
    params.push(convert(changes[key]));
  }
  await query(`UPDATE templates SET ${sets.join(", ")} WHERE id = ?`, [...params, existing._id]);
  return findByIdOrSlug(existing._id);
};

export const countResumesUsingTemplate = async (slug) => {
  const rows = await query(
    `SELECT COUNT(*) AS total FROM resumes WHERE template_id = ?`,
    [slug],
  );
  return Number(rows[0]?.total ?? 0);
};

export const removeById = async (id) => {
  const result = await query(`DELETE FROM templates WHERE id = ?`, [id]);
  return Number(result?.affectedRows ?? 0) > 0;
};
