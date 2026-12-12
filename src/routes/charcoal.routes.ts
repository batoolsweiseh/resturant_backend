import { Router } from "express";
import * as controller from "../controllers/restaurant.controller";
import { allowRoles, requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { charcoalSchema } from "../schemas/restaurant.schemas";

const router = Router();
router.post("/", validate(charcoalSchema), controller.createCharcoalRequest);
router.get("/", requireAuth, allowRoles("shisha"), controller.listCharcoalRequests);
router.patch("/:id/complete", requireAuth, allowRoles("shisha"), controller.completeCharcoalRequest);

export default router;
