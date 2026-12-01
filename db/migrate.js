import { readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "./pool.js";
import { templateData } from "../data/templatesData.js";
import { normalizeDesign } from "../modules/template/template.model.js";
import {
  seedDefaultDomainSkills,
  seedDefaultJobsIfEmpty,
} from "../modules/career/career.repository.js";

const RESUMES_COLUMNS_TO_ADD = [
  ["skills", "LONGTEXT NULL"],
  ["pi_email", "VARCHAR(255) NOT NULL DEFAULT ''"],
  ["pi_phone", "VARCHAR(100) NOT NULL DEFAULT ''"],
  ["pi_location", "VARCHAR(255) NOT NULL DEFAULT ''"],
  ["pi_website", "VARCHAR(255) NOT NULL DEFAULT ''"],
];

const USERS_COLUMNS_TO_ADD = [
  ["role", "ENUM('user','admin','super_admin') NOT NULL DEFAULT 'user'"],
  ["phone", "VARCHAR(50) NOT NULL DEFAULT ''"],
  ["location", "VARCHAR(255) NOT NULL DEFAULT ''"],
  ["bio", "TEXT NULL"],
  ["avatar_url", "MEDIUMTEXT NULL"],
  ["password_changed_at", "DATETIME(3) NULL"],
  [
    "updated_at",
    "DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)",
  ],
];

const addMissingColumns = async (connection, table, columnsToAdd) => {
  const [columns] = await connection.query(
    `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table],
  );
  const existing = new Set(columns.map((column) => column.COLUMN_NAME));

  let applied = 0;
  for (const [name, definition] of columnsToAdd) {
    if (existing.has(name)) continue;
    await connection.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    applied += 1;
  }
  return applied;
};

const TEMPLATES_COLUMNS_TO_ADD = [
  ["design", "JSON NULL"],
];

const ensureIndex = async (connection, table, indexName, columnList) => {
  const [indexes] = await connection.query(
    `SELECT 1 FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
        AND INDEX_NAME = ? LIMIT 1`,
    [table, indexName],
  );
  if (indexes.length === 0) {
    await connection.query(`ALTER TABLE ${table} ADD KEY ${indexName} (${columnList})`);
    return 1;
  }
  return 0;
};

const upgradeExistingResumesTable = async (connection) => {
  let applied = await addMissingColumns(connection, "resumes", RESUMES_COLUMNS_TO_ADD);
  applied += await ensureIndex(connection, "resumes", "idx_resumes_template_id", "template_id");
  return applied;
};

const upgradeExistingUsersTable = async (connection) => {
  const applied = await addMissingColumns(connection, "users", USERS_COLUMNS_TO_ADD);
  await ensureIndex(connection, "users", "idx_users_role", "role");
  return applied;
};

const upgradeExistingTemplatesTable = async (connection) => {
  const applied = await addMissingColumns(connection, "templates", TEMPLATES_COLUMNS_TO_ADD);
  for (const tpl of templateData) {
    if (!tpl.design) continue;
    await connection.execute(
      `UPDATE templates
          SET design = ?, layout_style = ?, version = GREATEST(version, ?)
        WHERE slug = ? AND design IS NULL`,
      [JSON.stringify(normalizeDesign(tpl.design)), tpl.layoutStyle, tpl.version, tpl.id],
    );
  }
  return applied;
};

export const runMigrations = async () => {
  const schemaPath = path.join(import.meta.dirname, "schema.sql");
  const sql = await readFile(schemaPath, "utf8");

  const statements = sql
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      return !trimmed.startsWith("--") && !trimmed.startsWith("#");
    })
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  const connection = await pool.getConnection();
  try {
    for (const statement of statements) {
      await connection.query(statement);
    }
    const upgradedColumns = await upgradeExistingResumesTable(connection);
    if (upgradedColumns > 0) {
      console.log(`Upgraded resumes table (${upgradedColumns} columns added)`);
    }
    const upgradedUserColumns = await upgradeExistingUsersTable(connection);
    if (upgradedUserColumns > 0) {
      console.log(`Upgraded users table (${upgradedUserColumns} columns added)`);
    }
    const upgradedTemplateColumns = await upgradeExistingTemplatesTable(connection);
    if (upgradedTemplateColumns > 0) {
      console.log(`Upgraded templates table (${upgradedTemplateColumns} columns added)`);
    }
  } finally {
    connection.release();
  }

  const seededJobs = await seedDefaultJobsIfEmpty();
  if (seededJobs > 0) {
    console.log(`Seeded ${seededJobs} default job circulars`);
  }

  const seededDomainSkills = await seedDefaultDomainSkills(undefined, { onlyIfEmpty: true });
  if (seededDomainSkills > 0) {
    console.log(`Seeded ${seededDomainSkills} default domain_skill records`);
  }

  return statements.length;
};
