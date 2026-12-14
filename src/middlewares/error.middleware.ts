import { ErrorRequestHandler } from "express";
import { getDatabaseFailure } from "../utils/database-error";

export interface HttpError extends Error {
  statusCode?: number;
  status?: number;
  type?: string;
  code?: string;
}

export const errorHandler: ErrorRequestHandler = (error: HttpError, _req, res, _next) => {
  void _next;
  const databaseFailure = getDatabaseFailure(error);
  if (databaseFailure) {
    res.status(databaseFailure.statusCode).json({
      status: "error",
      code: databaseFailure.code,
      message: databaseFailure.message,
    });
    return;
  }

  const statusCode =
    Number(error.statusCode) ||
    (error.type === "entity.parse.failed" ? 400 : Number(error.status)) ||
    500;
  if (statusCode >= 500 && statusCode !== 503) console.error(error);
  res.status(statusCode).json({
    status: "error",
    code: error.code,
    message: error.code === "DATABASE_URL_INVALID"
      ? "DATABASE_URL غير صالح؛ استخدم رابط PostgreSQL من Neon وليس رابط HTTPS"
      : statusCode === 503
        ? "خدمة قاعدة البيانات غير متاحة حاليًا"
      : statusCode >= 500
        ? "حدث خطأ داخلي في الخادم"
        : statusCode === 400 && error.type === "entity.parse.failed"
          ? "صيغة JSON غير صالحة"
          : error.message,
  });
};
