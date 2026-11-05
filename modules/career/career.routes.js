import express from "express";
import { validate } from "../../middleware/validate.js";
import * as careerController from "./career.controller.js";
import {
  analyseBody,
  createJobBody,
  domainSkillsQuery,
  jobsQuery,
  upsertDomainSkillBody,
} from "./career.validation.js";
import { resumeUpload } from "./career.upload.js";

const router = express.Router();

router.get("/jobs", jobsQuery, validate, careerController.jobs);
router.post("/jobs", createJobBody, validate, careerController.createJob);
router.delete("/jobs/expired", careerController.cleanupExpired);
router.get(
  "/domain-skills",
  domainSkillsQuery,
  validate,
  careerController.domainSkills,
);
router.post(
  "/domain-skills",
  upsertDomainSkillBody,
  validate,
  careerController.upsertDomainSkill,
);
router.post("/analyse", analyseBody, validate, careerController.analyse);
router.post("/analyse-file", resumeUpload.single("resume"), careerController.analysePdf);

export default router;
