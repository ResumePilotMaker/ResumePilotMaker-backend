import { templateData } from "../data/templatesData.js";
import { assertConnection, closePool } from "../db/pool.js";
import { runMigrations } from "../db/migrate.js";
import * as templateService from "../modules/template/template.service.js";

const seedTemplates = async () => {
  try {
    await assertConnection();
    await runMigrations();

    if (templateData.length === 0) {
      console.warn("No template data found to seed");
      return;
    }

    const { count } = await templateService.seed(templateData);
    console.log(`Seeded ${count} templates`);
  } catch (error) {
    console.error("Error seeding templates:", error.message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
};

seedTemplates();
