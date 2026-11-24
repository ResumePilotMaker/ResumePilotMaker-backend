import crypto from "node:crypto";
import { query } from "../../db/pool.js";

/**
 * Single-use, expiring tokens for password reset and email change.
 *
 * The raw token only ever exists in the mail (and, in development, the API
 * response). The database stores its SHA-256 hash, so reading the table does
 * not let anyone reset a password.
 */

export const TOKEN_TYPES = Object.freeze({
  PASSWORD_RESET: "password_reset",
  EMAIL_CHANGE: "email_change",
});

export const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

/**
 * Creates a token for (user, type), revoking any earlier unused token of the
 * same type so only the newest link works.
 */
export const issue = async ({ userId, type, ttlMinutes, newEmail = null }) => {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);

  await query(
    `DELETE FROM user_tokens WHERE user_id = ? AND type = ? AND used_at IS NULL`,
    [userId, type],
  );
  await query(
    `INSERT INTO user_tokens (id, user_id, type, token_hash, new_email, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), userId, type, hashToken(token), newEmail, expiresAt],
  );
  return { token, expiresAt };
};

/** Returns the live (unused, unexpired) token row, or null. */
export const findValid = async (token, type) => {
  const rows = await query(
    `SELECT id, user_id, type, new_email, expires_at
       FROM user_tokens
      WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP(3)
      LIMIT 1`,
    [hashToken(token), type],
  );
  return rows[0] || null;
};

const execSql = async (connection, sql, params) => {
  if (connection) {
    const [result] = await connection.execute(sql, params);
    return result;
  }
  return query(sql, params);
};

/** Marks a token used. Returns false if it was already consumed (race). */
export const consume = async (id, connection = null) => {
  const result = await execSql(
    connection,
    `UPDATE user_tokens SET used_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND used_at IS NULL`,
    [id],
  );
  return Number(result?.affectedRows ?? 0) === 1;
};

export const revokeAll = async (userId, type, connection = null) => {
  await execSql(
    connection,
    `DELETE FROM user_tokens WHERE user_id = ? AND type = ? AND used_at IS NULL`,
    [userId, type],
  );
};
