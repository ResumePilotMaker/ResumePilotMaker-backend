import { query } from "../../db/pool.js";
import {
  newUserId,
  ROLES,
  toAuthUser,
  toPublicUser,
  toSessionUser,
  USER_SELECT,
} from "./user.model.js";

/**
 * Data access for users — raw parameterised SQL, no ORM.
 *
 * This layer knows about tables and columns and nothing else: it performs no
 * hashing, no token work and no HTTP. That separation is what allows the
 * service layer to be tested against a fake repository, and keeps SQL out of
 * business logic.
 */

export const findById = async (id) => {
  const rows = await query(
    `SELECT ${USER_SELECT}, password
       FROM users
      WHERE id = ?
      LIMIT 1`,
    [id],
  );
  return toAuthUser(rows[0]);
};

/** Public projection: never includes the hash. */
export const findPublicById = async (id) => {
  const rows = await query(
    `SELECT ${USER_SELECT}
       FROM users
      WHERE id = ?
      LIMIT 1`,
    [id],
  );
  return toPublicUser(rows[0]);
};

/** Public fields + password_changed_at, for the auth middleware. */
export const findSessionById = async (id) => {
  const rows = await query(
    `SELECT ${USER_SELECT}
       FROM users
      WHERE id = ?
      LIMIT 1`,
    [id],
  );
  return toSessionUser(rows[0]);
};

export const findByEmail = async (email) => {
  const rows = await query(
    `SELECT ${USER_SELECT}, password
       FROM users
      WHERE email = ?
      LIMIT 1`,
    [email],
  );
  return toAuthUser(rows[0]);
};

export const existsByEmail = async (email) => {
  const rows = await query(`SELECT 1 FROM users WHERE email = ? LIMIT 1`, [
    email,
  ]);
  return rows.length > 0;
};

/**
 * Inserts a user and returns the public record.
 *
 * The id is generated in the application rather than by the database so the
 * caller knows it without a second round trip (LAST_INSERT_ID does not apply
 * to CHAR(36) keys).
 */
export const create = async ({ name, email, passwordHash, role = ROLES.USER }) => {
  const id = newUserId();
  await query(
    `INSERT INTO users (id, name, email, password, role)
     VALUES (?, ?, ?, ?, ?)`,
    [id, name, email, passwordHash, role],
  );
  return findPublicById(id);
};

/** Partial profile update; only the provided keys are written. */
export const updateProfile = async (id, { name, phone, location, bio, avatarUrl }) => {
  const sets = [];
  const params = [];
  if (name !== undefined) {
    sets.push("name = ?");
    params.push(name);
  }
  if (phone !== undefined) {
    sets.push("phone = ?");
    params.push(phone);
  }
  if (location !== undefined) {
    sets.push("location = ?");
    params.push(location);
  }
  if (bio !== undefined) {
    sets.push("bio = ?");
    params.push(bio);
  }
  if (avatarUrl !== undefined) {
    sets.push("avatar_url = ?");
    params.push(avatarUrl || null);
  }
  if (sets.length > 0) {
    await query(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
  }
  return findPublicById(id);
};

/** Sets a new hash and stamps password_changed_at (invalidates old tokens). */
export const updatePassword = async (
  id,
  passwordHash,
  changedAt = new Date(),
  connection = null,
) => {
  const sql = `UPDATE users SET password = ?, password_changed_at = ? WHERE id = ?`;
  const params = [passwordHash, changedAt, id];
  if (connection) {
    await connection.execute(sql, params);
    return;
  }
  await query(sql, params);
};

export const updateEmail = async (id, email, connection = null) => {
  const sql = `UPDATE users SET email = ? WHERE id = ?`;
  if (connection) {
    await connection.execute(sql, [email, id]);
    const [rows] = await connection.execute(
      `SELECT ${USER_SELECT} FROM users WHERE id = ? LIMIT 1`,
      [id],
    );
    return toPublicUser(rows[0]);
  }
  await query(sql, [email, id]);
  return findPublicById(id);
};

export const updateRole = async (id, role) => {
  await query(`UPDATE users SET role = ? WHERE id = ?`, [role, id]);
  return findPublicById(id);
};

export const removeById = async (id) => {
  const result = await query(`DELETE FROM users WHERE id = ?`, [id]);
  return Number(result?.affectedRows ?? 0) > 0;
};

/** Paginated user list with optional role filter and name/email search. */
export const list = async ({ role = "", search = "", limit = 50, offset = 0 } = {}) => {
  const where = [];
  const params = [];
  if (role) {
    where.push("role = ?");
    params.push(role);
  }
  if (search) {
    where.push("(name LIKE ? OR email LIKE ?)");
    const like = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    params.push(like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  // LIMIT/OFFSET are validated integers; inlined because mysql2 prepared
  // statements reject numeric placeholders for LIMIT on some server versions.
  const safeLimit = Math.max(1, Math.min(200, Number.parseInt(limit, 10) || 50));
  const safeOffset = Math.max(0, Number.parseInt(offset, 10) || 0);
  const rows = await query(
    `SELECT ${USER_SELECT}
       FROM users
       ${whereSql}
      ORDER BY created_at DESC
      LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params,
  );
  const totals = await query(`SELECT COUNT(*) AS total FROM users ${whereSql}`, params);
  return {
    users: rows.map(toPublicUser),
    total: Number(totals[0]?.total ?? 0),
    limit: safeLimit,
    offset: safeOffset,
  };
};

export const findSuperAdmins = async () => {
  const rows = await query(
    `SELECT ${USER_SELECT} FROM users WHERE role = ? ORDER BY created_at ASC`,
    [ROLES.SUPER_ADMIN],
  );
  return rows.map(toPublicUser);
};
