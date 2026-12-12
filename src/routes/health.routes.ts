import { Router } from "express";

const router = Router();
router.get("/health", (_req, res) => {
  res.json({ status: "success", data: { service: "baron-palace-api", healthy: true } });
});

export default router;
