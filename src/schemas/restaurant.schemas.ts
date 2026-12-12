import { z } from "zod";

export const stationSchema = z.enum(["kitchen", "bar", "shisha"]);
export const orderStatusSchema = z.enum(["new", "preparing", "ready"]);

export const menuItemSchema = z.object({
  name: z.string().trim().min(1).max(160),
  nameEn: z.string().max(160).optional(),
  description: z.string().max(2000).default(""),
  price: z.number().finite().min(0),
  needsPriceCheck: z.boolean().optional(),
  category: z.string().trim().min(1).max(120),
  itemType: z.enum(["أكل", "حلويات", "مشروبات", "أراجيل"]).optional(),
  station: stationSchema,
  options: z.string().max(1000).optional(),
  image: z.string().max(2000).default(""),
  available: z.boolean().default(true),
  popular: z.boolean().optional(),
  healthy: z.boolean().optional(),
  ingredients: z.array(z.string().max(120)).optional(),
  note: z.string().max(1000).optional(),
});

export const updateMenuItemSchema = menuItemSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "أدخل حقلًا واحدًا على الأقل للتعديل");

export const tableSchema = z.object({
  code: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1).max(80),
  seats: z.number().int().min(1).max(40),
  active: z.boolean().default(true),
});

export const confirmOrderSchema = z.object({
  tableCode: z.string().trim().min(1).max(32),
  items: z.array(z.object({
    menuItemId: z.string().min(1).max(160),
    quantity: z.number().int().min(1).max(50),
    notes: z.string().max(500).optional(),
  })).min(1).max(100),
  notes: z.string().max(1000).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema,
  station: stationSchema.optional(),
});

export const feedbackSchema = z.object({
  orderId: z.string().uuid().optional(),
  tableCode: z.string().trim().min(1).max(32),
  rating: z.number().int().min(0).max(5),
  kind: z.enum(["review", "report"]).default("review"),
  tags: z.array(z.string().max(100)).max(20).optional(),
  comment: z.string().max(2000).optional(),
}).refine((value) => value.kind === "report" || value.rating > 0, {
  message: "التقييم يجب أن يكون من 1 إلى 5",
  path: ["rating"],
}).refine((value) => value.kind === "report" || Boolean(value.orderId), {
  message: "معرّف الطلب مطلوب للتقييم",
  path: ["orderId"],
});

export const charcoalSchema = z.object({
  tableCode: z.string().trim().min(1).max(32),
  label: z.string().trim().max(160).default("تبديل فحم للأرجيلة"),
  notes: z.string().max(500).optional(),
});