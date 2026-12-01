import express from "express";
import { authMiddleware } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as resumeController from "./resume.controller.js";
import { resumePayloadRules } from "./resume.validation.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", resumeController.list);
router.post("/", resumePayloadRules, validate, resumeController.create);
router.get("/:id", resumeController.getById);
router.put("/:id", resumePayloadRules, validate, resumeController.update);
router.post("/:id/duplicate", resumeController.duplicate);
router.delete("/:id", resumeController.remove);

export default router;
