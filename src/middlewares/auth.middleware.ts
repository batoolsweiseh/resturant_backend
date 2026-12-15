import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { StaffRole } from "../types/auth.types";

function isStaffRole(role: unknown): role is StaffRole {
  return role === "admin" || role === "captain" || role === "kitchen" || role === "bar" || role === "shisha";
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authorization = req.headers.authorization;
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const secret = process.env.JWT_SECRET;
  if (!token) {
    res.status(401).json({ status: "error", message: "يلزم تسجيل الدخول" });
    return;
  }
  if (!secret || secret.length < 32) {
    res.status(503).json({ status: "error", message: "خدمة تسجيل الدخول غير مهيأة" });
    return;
  }

  try {
    const payload = jwt.verify(token, secret) as JwtPayload;
    if (typeof payload.userId !== "string" || !isStaffRole(payload.role)) {
      res.status(401).json({ status: "error", message: "رمز الدخول غير صالح" });
      return;
    }
    req.userId = payload.userId;
    req.role = payload.role;
    next();
  } catch {
    res.status(401).json({ status: "error", message: "رمز الدخول غير صالح أو منتهي" });
  }
}

export function allowRoles(...roles: StaffRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.role || (!roles.includes(req.role) && req.role !== "admin")) {
      res.status(403).json({ status: "error", message: "لا تملك صلاحية هذا الإجراء" });
      return;
    }
    next();
  };
}
