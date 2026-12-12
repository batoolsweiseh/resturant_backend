import type { StaffRole } from "./auth.types";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      role?: StaffRole;
    }
  }
}

export {};
