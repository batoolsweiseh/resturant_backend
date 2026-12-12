import { Router } from "express";
import * as controller from "../controllers/restaurant.controller";
import { allowRoles, requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import { tableSchema } from "../schemas/restaurant.schemas";

const router = Router();
router.get("/", controller.listTables);
router.post("/", requireAuth, allowRoles("admin"), validate(tableSchema), controller.createTable);
router.delete("/:code", requireAuth, allowRoles("admin"), controller.deleteTable);

export default router;
