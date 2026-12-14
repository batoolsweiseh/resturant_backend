import { Request, Response } from "express";
import { loginStaff } from "../services/auth.service";
import { getDatabaseFailure } from "../utils/database-error";

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const result = await loginStaff(req.body.email, req.body.password);
    res.json({ status: "success", data: result });
  } catch (error) {
    const databaseFailure = getDatabaseFailure(error);
    if (databaseFailure) {
      res.status(databaseFailure.statusCode).json({
        status: "error",
        code: databaseFailure.code,
        message: databaseFailure.message,
      });
      return;
    }

    const statusCode = Number((error as { statusCode?: number }).statusCode) || 500;
    if (statusCode >= 500) console.error(error);
    res.status(statusCode).json({
      status: "error",
      message: statusCode >= 500 ? "تعذر تسجيل الدخول" : (error as Error).message,
    });
  }
}

export function getSession(req: Request, res: Response): void {
  res.json({ status: "success", data: { staff: { id: req.userId, role: req.role } } });
}