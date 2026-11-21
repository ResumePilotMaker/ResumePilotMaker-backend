import { body } from "express-validator";

const PASSWORD_MIN = 6;

const newPasswordRule = (field) =>
  body(field)
    .isString()
    .withMessage(`${field} is required`)
    .isLength({ min: PASSWORD_MIN, max: 128 })
    .withMessage(`Password must be at least ${PASSWORD_MIN} characters long`);

const AVATAR_DATA_URL_PATTERN =
  /^(?:data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+|https?:\/\/\S+)$/i;

export const updateProfileRules = [
  body().custom((value) => {
    const allowed = ["name", "phone", "location", "bio", "avatar_url", "avatarUrl"];
    const keys = Object.keys(value || {});
    if (keys.length === 0 || !keys.some((k) => allowed.includes(k))) {
      throw new Error("Provide at least one of: name, phone, location, bio, avatar_url");
    }
    const unknown = keys.filter((k) => !allowed.includes(k));
    if (unknown.length > 0) {
      throw new Error(`Unknown or read-only field(s): ${unknown.join(", ")}`);
    }
    return true;
  }),
  body("name").optional().isString().trim().notEmpty().withMessage("Name cannot be empty")
    .isLength({ max: 255 }).withMessage("Name must be 255 characters or fewer"),
  body("phone").optional().isString().withMessage("phone must be text").trim()
    .isLength({ max: 50 }).withMessage("phone must be 50 characters or fewer"),
  body("location").optional().isString().withMessage("location must be text").trim()
    .isLength({ max: 255 }).withMessage("location must be 255 characters or fewer"),
  body("bio").optional().isString().withMessage("bio must be text")
    .isLength({ max: 2000 }).withMessage("bio must be 2000 characters or fewer"),
  body(["avatar_url", "avatarUrl"])
    .optional({ nullable: true })
    .isString()
    .withMessage("avatar_url must be text")
    .isLength({ max: 95000 })
    .withMessage("Profile picture is too large (max ~65 KB)")
    .custom((val) => {
      if (val === "" || val === null) return true;
      if (!AVATAR_DATA_URL_PATTERN.test(val.trim())) {
        throw new Error("Invalid profile image format");
      }
      return true;
    }),
];

export const changePasswordRules = [
  body("current_password").isString().notEmpty().withMessage("current_password is required"),
  newPasswordRule("new_password"),
];

export const forgotPasswordRules = [
  body("email").isEmail().withMessage("Valid email is required"),
];

export const resetPasswordRules = [
  body("token").isString().trim().isLength({ min: 32, max: 128 }).withMessage("token is required"),
  newPasswordRule("new_password"),
];

export const changeEmailRules = [
  body("new_email").isEmail().withMessage("Valid new_email is required")
    .isLength({ max: 255 }),
  body("password").isString().notEmpty().withMessage("password is required"),
];

export const confirmEmailRules = [
  body("token").isString().trim().isLength({ min: 32, max: 128 }).withMessage("token is required"),
];
