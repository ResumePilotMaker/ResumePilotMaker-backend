import bcrypt from "bcrypt";
import { pathToFileURL } from "node:url";
import { config } from "../config/env.js";
import { assertConnection, closePool } from "../db/pool.js";
import { runMigrations } from "../db/migrate.js";
import * as userRepository from "../modules/auth/user.repository.js";
import { normalizeEmail, ROLES } from "../modules/auth/user.model.js";

/**
 * Creates (or promotes) the super admin from .env.
 *
 *   npm run create:super-admin                    # create or promote
 *   npm run create:super-admin -- --reset-password # also set SUPER_ADMIN_PASSWORD on an existing account
 *
 * .env:
 *   SUPER_ADMIN_EMAIL=you@example.com     (required)
 *   SUPER_ADMIN_PASSWORD=********         (required when the account does not exist yet, min 8 chars)
 *   SUPER_ADMIN_NAME=Super Admin          (optional, used on creation)
 *
 * Idempotent: running it again changes nothing unless --reset-password is
 * given. The super_admin role can ONLY be granted here, never through the API.
 */

const SALT_ROUNDS = 10;
const MIN_PASSWORD = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ensureSuperAdmin = async ({ email, password, name, resetPassword = false }) => {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || !EMAIL_RE.test(normalizedEmail)) {
    throw new Error("SUPER_ADMIN_EMAIL is missing or not a valid email address");
  }
  const passwordProvided = typeof password === "string" && password.length > 0;
  if (passwordProvided && password.length < MIN_PASSWORD) {
    throw new Error(`SUPER_ADMIN_PASSWORD must be at least ${MIN_PASSWORD} characters`);
  }

  const existing = await userRepository.findByEmail(normalizedEmail);
  let action;
  let user;

  if (!existing) {
    if (!passwordProvided) {
      throw new Error(
        `No account exists for ${normalizedEmail}. Set SUPER_ADMIN_PASSWORD in .env to create it.`,
      );
    }
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    user = await userRepository.create({
      name: String(name || "Super Admin").trim() || "Super Admin",
      email: normalizedEmail,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
    });
    action = "created";
  } else {
    const actions = [];
    if (existing.role !== ROLES.SUPER_ADMIN) {
      await userRepository.updateRole(existing._id, ROLES.SUPER_ADMIN);
      actions.push(`promoted from ${existing.role}`);
    }
    if (resetPassword) {
      if (!passwordProvided) {
        throw new Error("--reset-password needs SUPER_ADMIN_PASSWORD in .env");
      }
      await userRepository.updatePassword(existing._id, await bcrypt.hash(password, SALT_ROUNDS));
      actions.push("password reset");
    }
    user = await userRepository.findPublicById(existing._id);
    action = actions.length ? actions.join(", ") : "already super admin (no changes)";
  }

  const others = (await userRepository.findSuperAdmins()).filter((u) => u._id !== user._id);
  return { user, action, otherSuperAdmins: others };
};

const main = async () => {
  const resetPassword = process.argv.includes("--reset-password");
  try {
    await assertConnection();
    await runMigrations();
    const { user, action, otherSuperAdmins } = await ensureSuperAdmin({
      ...config.superAdmin,
      resetPassword,
    });
    console.log(`Super admin ${user.email}: ${action}`);
    if (otherSuperAdmins.length > 0) {
      console.warn(
        `Warning: other super admin account(s) exist: ${otherSuperAdmins.map((u) => u.email).join(", ")}.\n` +
          `Demote them with: UPDATE users SET role = 'admin' WHERE email IN (...);`,
      );
    }
  } catch (error) {
    console.error(`create:super-admin failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

