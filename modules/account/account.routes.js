import express from "express";
import { authMiddleware } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as accountController from "./account.controller.js";
import {
  changeEmailRules,
  changePasswordRules,
  confirmEmailRules,
  updateProfileRules,
} from "./account.validation.js";

const router = express.Router();

router.get("/me", authMiddleware, accountController.getProfile);
router.put("/me", authMiddleware, updateProfileRules, validate, accountController.updateProfile);
router.put(
  "/me/password",
  authMiddleware,
  changePasswordRules,
  validate,
  accountController.changePassword,
);
router.post(
  "/me/email",
  authMiddleware,
  changeEmailRules,
  validate,
  accountController.requestEmailChange,
);
router.post("/email/confirm", confirmEmailRules, validate, accountController.confirmEmailChange);

export default router;
