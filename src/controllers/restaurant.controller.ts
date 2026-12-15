import { Request, Response } from "express";
import * as service from "../services/restaurant.service";
import { Station } from "../types/restaurant.types";

export const listMenu = async (_req: Request, res: Response) =>
  res.json({ status: "success", data: await service.listMenu() });
export const createMenuItem = async (req: Request, res: Response) =>
  res.status(201).json({ status: "success", data: await service.createMenuItem(req.body) });
export const updateMenuItem = async (req: Request, res: Response) =>
  res.json({ status: "success", data: await service.updateMenuItem(String(req.params.id), req.body) });
export const deleteMenuItem = async (req: Request, res: Response) => {
  await service.deleteMenuItem(String(req.params.id));
  res.status(204).end();
};

export const listTables = async (_req: Request, res: Response) =>
  res.json({ status: "success", data: await service.listTables() });
export const createTable = async (req: Request, res: Response) =>
  res.status(201).json({ status: "success", data: await service.createTable(req.body) });
export const deleteTable = async (req: Request, res: Response) => {
  await service.deleteTable(String(req.params.code));
  res.status(204).end();
};

export const listOrders = async (req: Request, res: Response) => {
  const requestedStation = typeof req.query.station === "string"
    ? req.query.station as Station
    : undefined;
  const station = req.role === "admin" ? requestedStation : req.role as Station;
  res.json({ status: "success", data: await service.getOrders(station) });
};
export const getOrderById = async (req: Request, res: Response) => {
  const order = await service.getOrderById(String(req.params.id));
  if (!order) {
    res.status(404).json({ status: "error", message: "الطلب غير موجود" });
    return;
  }
  res.json({ status: "success", data: order });
};
export const getLatestOrderForTable = async (req: Request, res: Response) =>
  res.json({
    status: "success",
    data: await service.getLatestOrderForTable(String(req.params.tableCode)),
  });
export const createOrder = async (req: Request, res: Response) =>
  res.status(201).json({ status: "success", data: await service.createOrder(req.body) });
export const updateOrderStatus = async (req: Request, res: Response) =>
  res.json({
    status: "success",
    data: await service.updateOrderStatus(
      String(req.params.id),
      req.body.status,
      req.body.station,
      req as Request & { role: "admin" | Station }
    ),
  });
export const approveOrder = async (req: Request, res: Response) =>
  res.json({
    status: "success",
    data: await service.approveOrder(String(req.params.id)),
  });

export const submitFeedback = async (req: Request, res: Response) =>
  res.status(201).json({ status: "success", data: await service.submitFeedback(req.body) });
export const listFeedback = async (_req: Request, res: Response) =>
  res.json({ status: "success", data: await service.listFeedback() });
export const getFeedbackForOrder = async (req: Request, res: Response) =>
  res.json({
    status: "success",
    data: await service.getFeedbackForOrder(String(req.params.orderId)),
  });
export const resolveFeedback = async (req: Request, res: Response) =>
  res.json({
    status: "success",
    data: await service.resolveFeedback(String(req.params.id), req.body.resolved),
  });

export const createCharcoalRequest = async (req: Request, res: Response) =>
  res.status(201).json({ status: "success", data: await service.createCharcoalRequest(req.body) });
export const listCharcoalRequests = async (_req: Request, res: Response) =>
  res.json({ status: "success", data: await service.listCharcoalRequests() });
export const completeCharcoalRequest = async (req: Request, res: Response) =>
  res.json({
    status: "success",
    data: await service.completeCharcoalRequest(String(req.params.id)),
  });
export const getAdminSummary = async (_req: Request, res: Response) =>
  res.json({ status: "success", data: await service.getAdminSummary() });