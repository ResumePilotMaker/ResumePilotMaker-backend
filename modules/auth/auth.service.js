import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { config } from "../../config/env.js";
import { AppError } from "../../shared/AppError.js";
import * as userRepository from "./user.repository.js";
import { normalizeEmail } from "./user.model.js";

const SALT_ROUNDS = 10;

export const passwordVersion = (passwordChangedAt) =>
  passwordChangedAt ? new Date(passwordChangedAt).getTime() : 0;

const signToken = (userId, passwordChangedAt = null) =>
  jwt.sign({ id: userId, pwv: passwordVersion(passwordChangedAt) }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });

export const register = async ({ name, email, password }) => {
  const normalizedEmail = normalizeEmail(email);

  if (await userRepository.existsByEmail(normalizedEmail)) {
    throw AppError.badRequest("User already exists");
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let user;
  try {
    user = await userRepository.create({
      name,
      email: normalizedEmail,
      passwordHash,
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw AppError.badRequest("User already exists");
    }
    throw error;
  }

  return { user, token: signToken(user._id) };
};

export const login = async ({ email, password }) => {
  const user = await userRepository.findByEmail(normalizeEmail(email));

  if (!user) {
    throw AppError.badRequest("Invalid credentials");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw AppError.badRequest("Invalid credentials");
  }

  const { password: _password, passwordChangedAt, ...publicUser } = user;
  return { user: publicUser, token: signToken(publicUser._id, passwordChangedAt) };
};

export const getUserById = (id) => userRepository.findPublicById(id);

export const getSessionUserById = (id) => userRepository.findSessionById(id);

export { signToken };
