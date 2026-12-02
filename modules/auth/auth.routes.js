import express from "express";
import { authMiddleware } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as authController from "./auth.controller.js";
import { loginRules, registerRules } from "./auth.validation.js";
import * as accountController from "../account/account.controller.js";
import { forgotPasswordRules, resetPasswordRules } from "../account/account.validation.js";

const router = express.Router();

router.post("/register", registerRules, validate, authController.register);
router.post("/login", loginRules, validate, authController.login);
router.post("/logout", authMiddleware, authController.logout);
router.get("/me", authMiddleware, authController.getMe);
router.post("/password/forgot", forgotPasswordRules, validate, accountController.forgotPassword);
router.post("/password/reset", resetPasswordRules, validate, accountController.resetPassword);

export default router;
