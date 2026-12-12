import { Router } from "express";
import * as controller from "../controllers/restaurant.controller";
import { allowRoles, requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { menuItemSchema, updateMenuItemSchema } from "../schemas/restaurant.schemas";

const router = Router();
router.get("/", controller.listMenu);
router.post("/", requireAuth, allowRoles("admin"), validate(menuItemSchema), controller.createMenuItem);
router.patch("/:id", requireAuth, allowRoles("admin"), validate(updateMenuItemSchema), controller.updateMenuItem);
router.delete("/:id", requireAuth, allowRoles("admin"), controller.deleteMenuItem);

export default router;
