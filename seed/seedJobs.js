import { assertConnection, closePool } from "../db/pool.js";
import { runMigrations } from "../db/migrate.js";
import { countActiveJobs, seedDefaultJobsIfEmpty } from "../modules/career/career.repository.js";
import { defaultJobCirculars } from "../modules/career/career.data.js";

/**
 * Seeds demo job circulars into the `job_circular` table.
 *
 *   npm run seed:jobs
 */
const seedJobs = async () => {
  try {
    await assertConnection();
    await runMigrations();

    const inserted = await seedDefaultJobsIfEmpty(defaultJobCirculars);
    const total = await countActiveJobs();
    console.log(
      `Job circulars ready: ${total} active rows in job_circular (${inserted} newly inserted)`,
    );
  } catch (error) {
    console.error("Error seeding job circulars:", error.message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
};

seedJobs();
