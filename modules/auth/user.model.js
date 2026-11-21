import crypto from "node:crypto";

/**
 * The User model: the shape of the table and the translation between a raw
 * database row and the domain object the rest of the app works with.
 *
 * Keeping this mapping in one place means SQL column names never leak past the
 * repository. The API contract still exposes `_id` (not `id`) because the
 * frontend already stores and compares that field — renaming it would be a
 * breaking change for no gain.
 */
export const USER_TABLE = "users";

export const USER_COLUMNS = Object.freeze({
  id: "id",
  name: "name",
  email: "email",
  password: "password",
  role: "role",
  phone: "phone",
  location: "location",
  bio: "bio",
  avatarUrl: "avatar_url",
  passwordChangedAt: "password_changed_at",
  createdAt: "created_at",
  updatedAt: "updated_at",
});

/** Access levels, lowest to highest. */
export const ROLES = Object.freeze({
  USER: "user",
  ADMIN: "admin",
  SUPER_ADMIN: "super_admin",
});

/** Roles that may be granted through the API (super_admin never is). */
export const ASSIGNABLE_ROLES = Object.freeze([ROLES.USER, ROLES.ADMIN]);

export const isAdminRole = (role) =>
  role === ROLES.ADMIN || role === ROLES.SUPER_ADMIN;

/** Columns every user query selects (never the hash unless asked). */
export const USER_SELECT = `id, name, email, role, phone, location, bio, avatar_url,
  password_changed_at, created_at, updated_at`;

export const newUserId = () => crypto.randomUUID();

/** Normalises an email for storage and lookup. */
export const normalizeEmail = (email) => String(email ?? "").trim().toLowerCase();

/**
 * Row -> public user. The password hash is never included, so it cannot be
 * leaked by a controller that forgets to strip it.
 */
export const toPublicUser = (row) => {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    email: row.email,
    role: row.role || ROLES.USER,
    phone: row.phone ?? "",
    location: row.location ?? "",
    bio: row.bio ?? "",
    avatarUrl: row.avatar_url ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
  };
};

/**
 * Row -> user for the auth middleware: public fields plus the instant the
 * password last changed, used to reject tokens issued before it.
 */
export const toSessionUser = (row) => {
  if (!row) return null;
  return {
    ...toPublicUser(row),
    passwordChangedAt: row.password_changed_at ?? null,
  };
};

/** Row -> internal user, including the hash, for password verification only. */
export const toAuthUser = (row) => {
  if (!row) return null;
  return {
    ...toPublicUser(row),
    password: row.password,
    passwordChangedAt: row.password_changed_at ?? null,
  };
};
