import { Router } from "express";
import { getAdminSummary } from "../controllers/restaurant.controller";
import { allowRoles, requireAuth } from "../middlewares/auth.middleware";

const router = Router();
router.get("/summary", requireAuth, allowRoles("admin"), getAdminSummary);
export default router;
