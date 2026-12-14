interface DatabaseFailure {
  statusCode: 503;
  code: string;
  message: string;
}

export function getDatabaseFailure(error: unknown): DatabaseFailure | null {
  if (!error || typeof error !== "object" || !("code" in error)) return null;

  const code = (error as { code?: unknown }).code;
  if (typeof code !== "string") return null;

  if (code === "28P01") {
    return {
      statusCode: 503,
      code: "DATABASE_AUTH_FAILED",
      message: "بيانات اتصال Neon غير صحيحة؛ حدّث DATABASE_URL من لوحة Neon",
    };
  }
  if (code === "3D000") {
    return {
      statusCode: 503,
      code: "DATABASE_NOT_FOUND",
      message: "قاعدة البيانات المحددة في DATABASE_URL غير موجودة",
    };
  }
  if (code === "42P01") {
    return {
      statusCode: 503,
      code: "DATABASE_SCHEMA_NOT_INITIALIZED",
      message: "مخطط قاعدة البيانات غير مهيأ؛ شغّل database/schema.sql على Neon",
    };
  }
  if (code.startsWith("08") || [
    "ECONNREFUSED",
    "ECONNRESET",
    "ENETUNREACH",
    "ENOTFOUND",
    "ETIMEDOUT",
  ].includes(code)) {
    return {
      statusCode: 503,
      code: "DATABASE_UNAVAILABLE",
      message: "تعذر الاتصال بقاعدة البيانات؛ تحقق من DATABASE_URL واتصال Neon",
    };
  }

  return null;
}
