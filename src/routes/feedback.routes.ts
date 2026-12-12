import { Router } from "express";
import { z } from "zod";
import * as controller from "../controllers/restaurant.controller";
import { allowRoles, requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { feedbackSchema } from "../schemas/restaurant.schemas";

const router = Router();
router.get("/order/:orderId", controller.getFeedbackForOrder);
router.post("/", validate(feedbackSchema), controller.submitFeedback);
router.get("/", requireAuth, allowRoles("admin"), controller.listFeedback);
router.patch(
  "/:id/resolve",
  requireAuth,
  allowRoles("admin"),
  validate(z.object({ resolved: z.boolean() })),
  controller.resolveFeedback
);

export default router;