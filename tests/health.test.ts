import request from "supertest";
import { describe, expect, it } from "@jest/globals";
import app from "../src/app";

describe("restaurant API", () => {
  it("reports a healthy service without requiring database credentials", async () => {
    const response = await request(app).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ service: "baron-palace-api", healthy: true });
  });

  it("validates staff login credentials with the account password policy", async () => {
    const malformedEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "not-an-email", password: "ValidPassword123" });
    expect(malformedEmail.status).toBe(400);
    expect(malformedEmail.body.errors).toContainEqual({
      field: "email",
      message: "البريد الإلكتروني غير صالح",
    });

    const shortPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "shisha@restaurant.com", password: "short" });
    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.errors).toContainEqual({
      field: "password",
      message: "كلمة المرور يجب أن تكون 12 حرفًا على الأقل",
    });
  });

  it("rejects malformed orders before attempting database access", async () => {
    const response = await request(app)
      .post("/api/v1/orders")
      .send({ tableCode: "1", items: [] });
    expect(response.status).toBe(400);
    expect(response.body.status).toBe("error");
  });

  it("requires authentication for staff snapshots", async () => {
    const response = await request(app).get("/api/v1/sync?scope=staff");
    expect(response.status).toBe(401);
    expect(response.body.status).toBe("error");
  });

  it("returns a service-unavailable response when Neon is not configured", async () => {
    const previousUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    try {
      const response = await request(app).get("/api/v1/sync?scope=customer&tableCode=1");

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        status: "error",
        code: "DATABASE_NOT_CONFIGURED",
        message: "خدمة قاعدة البيانات غير متاحة حاليًا",
      });
    } finally {
      if (previousUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previousUrl;
    }
  });

  it("explains when DATABASE_URL is an HTTPS URL instead of a PostgreSQL connection string", async () => {
    const previousUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = "https://example.neon.tech";

    try {
      const response = await request(app).get("/api/v1/sync?scope=customer&tableCode=1");

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        status: "error",
        code: "DATABASE_URL_INVALID",
        message: "DATABASE_URL غير صالح؛ استخدم رابط PostgreSQL من Neon وليس رابط HTTPS",
      });
    } finally {
      if (previousUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previousUrl;
    }
  });
});