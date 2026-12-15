import { Router } from "express";
import * as controller from "../controllers/restaurant.controller";
import { allowRoles, requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { confirmOrderSchema, updateOrderStatusSchema } from "../schemas/restaurant.schemas";

const router = Router();
router.get("/table/:tableCode/latest", controller.getLatestOrderForTable);
router.get("/:id", controller.getOrderById);
router.get("/", requireAuth, allowRoles("kitchen", "bar", "shisha"), controller.listOrders);
router.post("/", validate(confirmOrderSchema), controller.createOrder);
router.patch(
  "/:id/status",
  requireAuth,
  allowRoles("kitchen", "bar", "shisha"),
  validate(updateOrderStatusSchema),
  controller.updateOrderStatus
);
router.patch(
  "/:id/approve",
  requireAuth,
  allowRoles("captain"),
  controller.approveOrder
);

export default router;