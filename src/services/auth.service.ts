import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "../config/database";
import { StaffRole } from "../types/auth.types";

export async function loginStaff(email: string, password: string) {
  const [staff] = await query<{
    id: string;
    name: string;
    email: string;
    password_hash: string;
    role: StaffRole;
    active: boolean;
  }>(
    `SELECT id, name, email, password_hash, role, active
     FROM restaurant_staff
     WHERE email = $1
     LIMIT 1`,
    [email.toLowerCase()]
  );

  if (
    !staff ||
    !staff.active ||
    !(await bcrypt.compare(password, staff.password_hash))
  ) {
    const authError = new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    Object.assign(authError, { statusCode: 401 });
    throw authError;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }

  const rawLifetime = process.env.JWT_EXPIRES_IN || "8h";
  const lifetime = /^(\d+)(s|m|h|d)$/.exec(rawLifetime);
  if (!lifetime) throw new Error("JWT_EXPIRES_IN must be a duration such as 15m or 8h");
  const factors: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  const expiresIn = Number(lifetime[1]) * factors[lifetime[2]];
  if (!Number.isSafeInteger(expiresIn) || expiresIn <= 0) {
    throw new Error("JWT_EXPIRES_IN must be a positive duration");
  }

  const token = jwt.sign(
    { userId: staff.id, role: staff.role as StaffRole },
    secret,
    { expiresIn }
  );
  const safeStaff = {
    id: staff.id,
    name: staff.name,
    email: staff.email,
    role: staff.role,
    active: staff.active,
  };
  return { token, staff: safeStaff, expiresIn };
}
