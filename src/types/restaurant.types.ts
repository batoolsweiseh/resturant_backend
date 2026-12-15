import type { StaffRole } from "./auth.types";

export type Station = "kitchen" | "bar" | "shisha";
export type OrderStatus = "new" | "preparing" | "ready";
export type ApprovalStatus = "pending" | "approved";
export type FeedbackKind = "review" | "report";

export interface MenuItemInput {
  name: string;
  nameEn?: string;
  description?: string;
  price: number;
  needsPriceCheck?: boolean;
  category: string;
  itemType?: "أكل" | "حلويات" | "مشروبات" | "أراجيل";
  station: Station;
  options?: string;
  image?: string;
  available?: boolean;
  popular?: boolean;
  healthy?: boolean;
  ingredients?: string[];
  note?: string;
}

export interface MenuItem extends MenuItemInput {
  id: string;
  description: string;
  image: string;
  available: boolean;
}

export interface TableInfo {
  code: string;
  label: string;
  seats: number;
  active: boolean;
}

export interface ConfirmOrderInput {
  tableCode: string;
  items: Array<{ menuItemId: string; quantity: number; notes?: string }>;
  notes?: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  station: Station;
  notes?: string;
}

export interface RestaurantOrder {
  id: string;
  orderNumber: number;
  tableCode: string;
  items: OrderItem[];
  notes?: string;
  totalPrice: number;
  status: OrderStatus;
  stationStatuses: Partial<Record<Station, OrderStatus>>;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackInput {
  orderId?: string;
  tableCode: string;
  rating: number;
  kind: FeedbackKind;
  tags?: string[];
  comment?: string;
}

export interface FeedbackRecord {
  id: string;
  orderId: string;
  tableCode: string;
  rating: number;
  kind: FeedbackKind;
  tags: string[];
  comment?: string;
  resolved: boolean;
  createdAt: string;
}

export interface CharcoalInput {
  tableCode: string;
  label: string;
  notes?: string;
}

export interface CharcoalRecord {
  id: string;
  tableCode: string;
  label: string;
  notes?: string;
  status: "new" | "done";
  createdAt: string;
}

export interface SyncSnapshot {
  menu: MenuItem[];
  tables: TableInfo[];
  orders: RestaurantOrder[];
  feedbacks: FeedbackRecord[];
  charcoalRequests: CharcoalRecord[];
  orderSeq: number;
  updatedAt: number;
}

export type StaffRequest = Express.Request & { userId: string; role: StaffRole };
