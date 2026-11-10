import bcrypt from "bcrypt";
import { assertConnection, closePool, query } from "../db/pool.js";
import { runMigrations } from "../db/migrate.js";
import { templateData } from "../data/templatesData.js";
import * as templateService from "../modules/template/template.service.js";
import * as userRepository from "../modules/auth/user.repository.js";
import * as resumeRepository from "../modules/resume/resume.repository.js";
import { normalizeEmail } from "../modules/auth/user.model.js";
import {
  seedDefaultDomainSkills,
  seedDefaultJobsIfEmpty,
} from "../modules/career/career.repository.js";
import { defaultDomainSkills, defaultJobCirculars } from "../modules/career/career.data.js";
import { DEMO_ADMIN, DEMO_RESUME, DEMO_RESUME_ID, DEMO_USER } from "./demoData.js";
import { ROLES } from "../modules/auth/user.model.js";

/**
 * Seeds everything the Bruno collection expects, in one idempotent step:
 *
 *   npm run seed:demo
 *
 *   1. templates       (data/templatesData.js)
 *   2. job circulars + domain skills (modules/career/career.data.js)
 *   3. demo user       (seed/demoData.js -> DEMO_USER)
 *   4. demo resume     (seed/demoData.js -> DEMO_RESUME, fixed id DEMO_RESUME_ID)
 *
 * Re-running it resets the demo user's password and the demo resume content,
 * so the collection always starts from a known state.
 */

const SALT_ROUNDS = 10;

/**
 * Creates or resets a demo account: password, role and session version are
 * all reset so Bruno always starts from a known state.
 */
const upsertAccount = async ({ name, email: rawEmail, password }, role) => {
  const email = normalizeEmail(rawEmail);
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const existing = await userRepository.findByEmail(email);

  if (existing) {
    if (existing.role === ROLES.SUPER_ADMIN) {
      throw new Error(`${email} is the super admin; refusing to reset it as a demo account`);
    }
    await query(
      `UPDATE users SET name = ?, password = ?, role = ?, password_changed_at = NULL WHERE id = ?`,
      [name, passwordHash, role, existing._id],
    );
    return { user: existing, created: false };
  }

  const user = await userRepository.create({ name, email, passwordHash, role });
  return { user, created: true };
};

const upsertDemoUser = () => upsertAccount(DEMO_USER, ROLES.USER);

const upsertDemoResume = async (userId) => {
  const rows = await query(`SELECT user_id FROM resumes WHERE id = ? LIMIT 1`, [
    DEMO_RESUME_ID,
  ]);

  if (rows.length && rows[0].user_id !== userId) {
    // The demo user was recreated: re-home the resume rather than failing.
    await query(`UPDATE resumes SET user_id = ? WHERE id = ?`, [userId, DEMO_RESUME_ID]);
  }

  const created = rows.length === 0;
  if (created) {
    // Insert the parent row with the fixed id; update() below fills every
    // column and section through the normal repository path.
    await query(`INSERT INTO resumes (id, user_id) VALUES (?, ?)`, [DEMO_RESUME_ID, userId]);
  }

  await resumeRepository.update(DEMO_RESUME_ID, userId, structuredClone(DEMO_RESUME));
  return { created };
};

const seedDemo = async () => {
  try {
    await assertConnection();
    await runMigrations();

    const { count } = await templateService.seed(templateData);
    console.log(`Templates:      ${count} seeded`);

    const jobs = await seedDefaultJobsIfEmpty(defaultJobCirculars);
    const skills = await seedDefaultDomainSkills(defaultDomainSkills);
    console.log(`Job circulars:  ${jobs} inserted (existing rows kept)`);
    console.log(`Domain skills:  ${skills} missing rows inserted (existing rows kept)`);

    const { user, created: userCreated } = await upsertDemoUser();
    console.log(`Demo user:      ${DEMO_USER.email} (${userCreated ? "created" : "reset"})`);

    const { created: adminCreated } = await upsertAccount(DEMO_ADMIN, ROLES.ADMIN);
    console.log(`Demo admin:     ${DEMO_ADMIN.email} (${adminCreated ? "created" : "reset"})`);

    const { created: resumeCreated } = await upsertDemoResume(user._id);
    console.log(`Demo resume:    ${DEMO_RESUME_ID} (${resumeCreated ? "created" : "reset"})`);

    console.log("\nLogin with:");
    console.log(`  email:    ${DEMO_USER.email}`);
    console.log(`  password: ${DEMO_USER.password}`);
    console.log(`  admin:    ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`);
  } catch (error) {
    console.error("Error seeding demo data:", error.message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
};

seedDemo();
