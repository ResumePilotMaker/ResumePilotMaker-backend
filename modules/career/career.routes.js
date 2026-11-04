import express from "express";
import { authMiddleware } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as careerController from "./career.controller.js";
import { analyseBody, jobsQuery } from "./career.validation.js";
import { resumeUpload } from "./career.upload.js";

const router = express.Router();

router.use(authMiddleware);
router.get("/jobs", jobsQuery, validate, careerController.jobs);
router.post("/analyse", analyseBody, validate, careerController.analyse);
router.post("/analyse-file", resumeUpload.single("resume"), careerController.analysePdf);

export default router;
