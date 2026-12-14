import { describe, expect, it } from "@jest/globals";
import { getDatabaseFailure } from "../src/utils/database-error";

describe("database error responses", () => {
  it("explains rejected Neon credentials without exposing driver details", () => {
    expect(getDatabaseFailure({ code: "28P01", password: "secret" })).toEqual({
      statusCode: 503,
      code: "DATABASE_AUTH_FAILED",
      message: "بيانات اتصال Neon غير صحيحة؛ حدّث DATABASE_URL من لوحة Neon",
    });
  });

  it("explains when the database schema has not been applied", () => {
    expect(getDatabaseFailure({ code: "42P01" })).toEqual({
      statusCode: 503,
      code: "DATABASE_SCHEMA_NOT_INITIALIZED",
      message: "مخطط قاعدة البيانات غير مهيأ؛ شغّل database/schema.sql على Neon",
    });
  });

  it("leaves non-database errors for the normal error handler", () => {
    expect(getDatabaseFailure({ code: "23505" })).toBeNull();
    expect(getDatabaseFailure(new Error("failure"))).toBeNull();
  });
});
