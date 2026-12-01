import crypto from "node:crypto";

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

export const ROLES = Object.freeze({
  USER: "user",
  ADMIN: "admin",
  SUPER_ADMIN: "super_admin",
});

export const ASSIGNABLE_ROLES = Object.freeze([ROLES.USER, ROLES.ADMIN]);

export const isAdminRole = (role) =>
  role === ROLES.ADMIN || role === ROLES.SUPER_ADMIN;

export const USER_SELECT = `id, name, email, role, phone, location, bio, avatar_url,
  password_changed_at, created_at, updated_at`;

export const newUserId = () => crypto.randomUUID();

export const normalizeEmail = (email) => String(email ?? "").trim().toLowerCase();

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

export const toSessionUser = (row) => {
  if (!row) return null;
  return {
    ...toPublicUser(row),
    passwordChangedAt: row.password_changed_at ?? null,
  };
};

export const toAuthUser = (row) => {
  if (!row) return null;
  return {
    ...toPublicUser(row),
    password: row.password,
    passwordChangedAt: row.password_changed_at ?? null,
  };
};
