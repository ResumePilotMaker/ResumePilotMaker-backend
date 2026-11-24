import express from "express";
import { validate } from "../../middleware/validate.js";
import { authMiddleware, optionalAuthMiddleware } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/requireRole.js";
import * as careerController from "./career.controller.js";
import {
  analyseBody,
  createJobBody,
  domainSkillsQuery,
  historyIdParam,
  historyQuery,
  jobsQuery,
  upsertDomainSkillBody,
} from "./career.validation.js";
import { resumeUpload } from "./career.upload.js";

const router = express.Router();

router.get("/jobs", jobsQuery, validate, careerController.jobs);
// Writes are admin-only (they were previously open to anyone).
router.post("/jobs", authMiddleware, requireAdmin, createJobBody, validate, careerController.createJob);
router.delete("/jobs/expired", authMiddleware, requireAdmin, careerController.cleanupExpired);
router.get(
  "/domain-skills",
  domainSkillsQuery,
  validate,
  careerController.domainSkills,
);
router.post(
  "/domain-skills",
  authMiddleware,
  requireAdmin,
  upsertDomainSkillBody,
  validate,
  careerController.upsertDomainSkill,
);
router.post("/analyse", optionalAuthMiddleware, analyseBody, validate, careerController.analyse);
router.post(
  "/analyse-file",
  optionalAuthMiddleware,
  resumeUpload.single("resume"),
  careerController.analysePdf,
);
router.get("/history", authMiddleware, historyQuery, validate, careerController.history);
router.delete(
  "/history/:id",
  authMiddleware,
  historyIdParam,
  validate,
  careerController.removeHistory,
);

export default router;
