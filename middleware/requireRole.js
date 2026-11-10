import { AppError } from "../shared/AppError.js";
import { ROLES } from "../modules/auth/user.model.js";

/**
 * Role guards. Always mount AFTER authMiddleware (they read `req.user`).
 *
 * super_admin holds every privilege, so it passes every guard.
 */
export const requireRole = (...allowed) => (req, res, next) => {
  const role = req.user?.role;
  if (!role) {
    return next(AppError.unauthorized("Authentication required"));
  }
  if (role === ROLES.SUPER_ADMIN || allowed.includes(role)) {
    return next();
  }
  return next(AppError.forbidden("You do not have permission to perform this action"));
};

/** admin or super_admin */
export const requireAdmin = requireRole(ROLES.ADMIN);

/** super_admin only */
export const requireSuperAdmin = requireRole();
