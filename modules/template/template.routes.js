import express from "express";
import { authMiddleware } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/requireRole.js";
import * as templateController from "./template.controller.js";

const router = express.Router();

router.get("/", templateController.list);
router.post("/seed", authMiddleware, requireAdmin, templateController.seed);
router.get("/:id", templateController.getById);

export default router;
