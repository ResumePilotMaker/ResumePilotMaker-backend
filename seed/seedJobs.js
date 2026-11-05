import { assertConnection, closePool } from "../db/pool.js";
import { runMigrations } from "../db/migrate.js";
import {
  countActiveJobs,
  countDomainSkills,
  seedDefaultDomainSkills,
  seedDefaultJobsIfEmpty,
} from "../modules/career/career.repository.js";
import { defaultDomainSkills, defaultJobCirculars } from "../modules/career/career.data.js";

/**
 * Seeds demo job circulars into `job_circular` and domain skills into `domain_skill`.
 *
 *   npm run seed:jobs
 */
const seedJobs = async () => {
  try {
    await assertConnection();
    await runMigrations();

    const insertedJobs = await seedDefaultJobsIfEmpty(defaultJobCirculars);
    const totalJobs = await countActiveJobs();
    const insertedSkills = await seedDefaultDomainSkills(defaultDomainSkills);
    const totalSkills = await countDomainSkills();
    console.log(
      `Job circulars ready: ${totalJobs} active rows in job_circular (${insertedJobs} newly inserted)`,
    );
    console.log(
      `Domain skills ready: ${totalSkills} rows in domain_skill (${insertedSkills} newly inserted)`,
    );
  } catch (error) {
    console.error("Error seeding job circulars & domain skills:", error.message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
};

seedJobs();
