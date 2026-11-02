import multer from "multer";
import { AppError } from "../../shared/AppError.js";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(AppError.badRequest("Only PDF and DOCX resumes are supported"));
    }
    return callback(null, true);
  },
});

export const assertPdfSignature = (file) => {
  if (!file?.buffer || file.buffer.subarray(0, 5).toString() !== "%PDF-") {
    throw AppError.badRequest("The uploaded file is not a valid PDF");
  }
};

export const assertDocxSignature = (file) => {
  if (!file?.buffer || file.buffer.subarray(0, 2).toString() !== "PK") {
    throw AppError.badRequest("The uploaded file is not a valid DOCX");
  }
};
