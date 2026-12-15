import { Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middlewares/auth.middleware";
import { feedbackSchema, menuItemSchema, tableSchema } from "../schemas/restaurant.schemas";
import * as service from "../services/restaurant.service";
import { Station } from "../types/restaurant.types";

const router = Router();
const syncBodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setMenu"), menu: z.array(menuItemSchema.extend({ id: z.string().min(1) })) }),
  z.object({ action: z.literal("setTables"), tables: z.array(tableSchema) }),
  z.object({
    action: z.literal("confirmOrder"),
    input: z.object({
      tableCode: z.string().trim().min(1).max(32),
      items: z.array(z.object({
        menuItemId: z.string().min(1).max(160),
        quantity: z.number().int().min(1).max(50),
        notes: z.string().max(500).optional(),
      })).min(1).max(100),
      notes: z.string().max(1000).optional(),
    }),
  }),
  z.object({
    action: z.literal("updateOrderStatus"),
    orderId: z.string().uuid(),
    status: z.enum(["new", "preparing", "ready"]),
    station: z.enum(["kitchen", "bar", "shisha"]).optional(),
  }),
  z.object({ action: z.literal("approveOrder"), orderId: z.string().uuid() }),
  z.object({ action: z.literal("submitFeedback"), input: feedbackSchema }),
  z.object({ action: z.literal("resolveFeedback"), feedbackId: z.string().uuid(), resolved: z.boolean() }),
  z.object({
    action: z.literal("requestCharcoal"),
    tableCode: z.string().trim().min(1).max(32),
    label: z.string().max(160),
    notes: z.string().max(500).optional(),
  }),
  z.object({ action: z.literal("completeCharcoal"), requestId: z.string().uuid() }),
]);

type SyncAction = z.infer<typeof syncBodySchema>;

function canPerformAction(
  role: Express.Request["role"],
  action: SyncAction["action"]
): boolean {
  if (!role) return false;
  if (role === "admin") return true;
  if (action === "setMenu" || action === "setTables" || action === "resolveFeedback") return false;
  if (action === "completeCharcoal") return role === "shisha";
  if (action === "approveOrder") return role === "captain";
  if (action === "updateOrderStatus") return role === "kitchen" || role === "bar" || role === "shisha";
  return false;
}

async function getSnapshot(req: Request, res: Response): Promise<void> {
  const scope = req.query.scope === "staff" ? "staff" : "customer";
  const tableCode = typeof req.query.tableCode === "string" ? req.query.tableCode : undefined;
  const snapshot = await service.getSyncSnapshot(scope, tableCode, req.role);
  res.setHeader("Cache-Control", "no-store");
  res.json(snapshot);
}

async function performAction(req: Request, res: Response): Promise<void> {
  const body = syncBodySchema.parse(req.body);
  const protectedAction = ["setMenu", "setTables", "resolveFeedback", "completeCharcoal", "updateOrderStatus", "approveOrder"]
    .includes(body.action);
  if (protectedAction && !canPerformAction(req.role, body.action)) {
    res.status(req.role ? 403 : 401).json({
      status: "error",
      message: req.role ? "لا تملك صلاحية هذا الإجراء" : "يلزم تسجيل الدخول",
    });
    return;
  }

  if (body.action === "setMenu") {
    await service.replaceMenu(body.menu);
    res.json({ store: await service.getSyncSnapshot("staff", undefined, req.role) });
  } else if (body.action === "setTables") {
    await service.replaceTables(body.tables);
    res.json({ store: await service.getSyncSnapshot("staff", undefined, req.role) });
  } else if (body.action === "confirmOrder") {
    const order = await service.createOrder(body.input);
    res.status(201).json({
      order,
      store: await service.getSyncSnapshot("customer", body.input.tableCode),
    });
  } else if (body.action === "updateOrderStatus") {
    const order = await service.updateOrderStatus(
      body.orderId,
      body.status,
      body.station,
      req as Request & { role: "admin" | Station }
    );
    res.json({ order, store: await service.getSyncSnapshot("staff", undefined, req.role) });
  } else if (body.action === "approveOrder") {
    const order = await service.approveOrder(body.orderId);
    res.json({ order, store: await service.getSyncSnapshot("staff", undefined, req.role) });
  } else if (body.action === "submitFeedback") {
    const feedback = await service.submitFeedback(body.input);
    res.status(201).json({
      feedback,
      store: await service.getSyncSnapshot("customer", body.input.tableCode),
    });
  } else if (body.action === "resolveFeedback") {
    const feedback = await service.resolveFeedback(body.feedbackId, body.resolved);
    res.json({ feedback, store: await service.getSyncSnapshot("staff", undefined, req.role) });
  } else if (body.action === "requestCharcoal") {
    const request = await service.createCharcoalRequest(body);
    res.status(201).json({
      request,
      store: await service.getSyncSnapshot("customer", body.tableCode),
    });
  } else {
    const request = await service.completeCharcoalRequest(body.requestId);
    res.json({ request, store: await service.getSyncSnapshot("staff", undefined, req.role) });
  }
}

router.get("/", (req, res, next) => {
  const handler = () => getSnapshot(req, res).catch(next);
  if (req.query.scope === "staff") requireAuth(req, res, () => void handler());
  else void handler();
});

router.post("/", (req, res, next) => {
  const handler = () => performAction(req, res).catch((error: unknown) => {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        status: "error",
        errors: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }
    next(error);
  });
  const action = typeof req.body?.action === "string" ? req.body.action : "";
  const protectedAction = [
    "setMenu",
    "setTables",
    "resolveFeedback",
    "completeCharcoal",
    "updateOrderStatus",
    "approveOrder",
  ].includes(action);
  if (protectedAction) requireAuth(req, res, () => void handler());
  else void handler();
});

export default router;