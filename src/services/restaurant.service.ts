import { PoolClient, QueryResultRow } from "pg";
import { query, withTransaction } from "../config/database";
import { StaffRole } from "../types/auth.types";
import {
  ApprovalStatus,
  CharcoalInput,
  CharcoalRecord,
  ConfirmOrderInput,
  FeedbackInput,
  FeedbackRecord,
  MenuItem,
  MenuItemInput,
  OrderStatus,
  RestaurantOrder,
  StaffRequest,
  Station,
  SyncSnapshot,
  TableInfo,
} from "../types/restaurant.types";

const menuFields =
  "id,name,name_en,description,price,needs_price_check,category,item_type,station,options,image,available,popular,healthy,ingredients,note";

interface MenuRow extends QueryResultRow {
  id: string;
  name: string;
  name_en: string | null;
  description: string | null;
  price: number | string;
  needs_price_check: boolean | null;
  category: string;
  item_type: MenuItem["itemType"] | null;
  station: Station;
  options: string | null;
  image: string | null;
  available: boolean;
  popular: boolean | null;
  healthy: boolean | null;
  ingredients: string[] | null;
  note: string | null;
}

interface OrderItemRow extends QueryResultRow {
  order_id: string;
  menu_item_id: string;
  name: string;
  price: number | string;
  quantity: number;
  station: Station;
  notes: string | null;
}

interface OrderRow extends QueryResultRow {
  id: string;
  order_number: number | string;
  table_code: string;
  items?: OrderItemRow[];
  notes: string | null;
  total_price: number | string;
  status: OrderStatus;
  station_statuses: Partial<Record<Station, OrderStatus>> | null;
  approval_status: ApprovalStatus;
  created_at: string | Date;
  updated_at: string | Date;
}

interface FeedbackRow extends QueryResultRow {
  id: string;
  order_id: string | null;
  table_code: string;
  rating: number;
  kind: "review" | "report";
  tags: string[] | null;
  comment: string | null;
  resolved: boolean;
  created_at: string | Date;
}

interface CharcoalRow extends QueryResultRow {
  id: string;
  table_code: string;
  label: string;
  notes: string | null;
  status: "new" | "done";
  created_at: string | Date;
}

function isoDate(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : value;
}

function mapMenu(row: MenuRow): MenuItem {
  return {
    id: String(row.id),
    name: row.name,
    nameEn: row.name_en ?? undefined,
    description: row.description ?? "",
    price: Number(row.price),
    needsPriceCheck: row.needs_price_check ?? undefined,
    category: row.category,
    itemType: row.item_type ?? undefined,
    station: row.station,
    options: row.options ?? undefined,
    image: row.image ?? "",
    available: Boolean(row.available),
    popular: row.popular ?? undefined,
    healthy: row.healthy ?? undefined,
    ingredients: row.ingredients ?? undefined,
    note: row.note ?? undefined,
  };
}

function mapOrder(row: OrderRow): RestaurantOrder {
  return {
    id: String(row.id),
    orderNumber: Number(row.order_number),
    tableCode: row.table_code,
    items: (row.items ?? []).map((item) => ({
      menuItemId: String(item.menu_item_id),
      name: item.name,
      price: Number(item.price),
      quantity: Number(item.quantity),
      station: item.station,
      notes: item.notes ?? undefined,
    })),
    notes: row.notes ?? undefined,
    totalPrice: Number(row.total_price),
    status: row.status,
    stationStatuses: row.station_statuses ?? {},
    approvalStatus: row.approval_status ?? "pending",
    createdAt: isoDate(row.created_at),
    updatedAt: isoDate(row.updated_at),
  };
}

function mapFeedback(row: FeedbackRow): FeedbackRecord {
  return {
    id: String(row.id),
    orderId: row.order_id ?? "",
    tableCode: row.table_code,
    rating: Number(row.rating),
    kind: row.kind,
    tags: row.tags ?? [],
    comment: row.comment ?? undefined,
    resolved: Boolean(row.resolved),
    createdAt: isoDate(row.created_at),
  };
}

function mapCharcoalRequest(row: CharcoalRow): CharcoalRecord {
  return {
    id: String(row.id),
    tableCode: row.table_code,
    label: row.label,
    notes: row.notes ?? undefined,
    status: row.status,
    createdAt: isoDate(row.created_at),
  };
}

function httpError(message: string, statusCode: number): Error {
  return Object.assign(new Error(message), { statusCode });
}

async function loadOrders(
  text: string,
  values: unknown[] = [],
  client?: PoolClient
): Promise<OrderRow[]> {
  const result = client
    ? await client.query<OrderRow>(text, values)
    : { rows: await query<OrderRow>(text, values) };
  const orders = result.rows;
  if (orders.length === 0) return [];

  const orderIds = orders.map((order) => order.id);
  const itemResult = client
    ? await client.query<OrderItemRow>(
      "SELECT * FROM order_items WHERE order_id = ANY($1::uuid[])",
      [orderIds]
    )
    : { rows: await query<OrderItemRow>(
      "SELECT * FROM order_items WHERE order_id = ANY($1::uuid[])",
      [orderIds]
    ) };
  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemResult.rows) {
    const items = itemsByOrder.get(item.order_id) ?? [];
    items.push(item);
    itemsByOrder.set(item.order_id, items);
  }
  return orders.map((order) => ({
    ...order,
    items: itemsByOrder.get(order.id) ?? [],
  }));
}

export async function listMenu(): Promise<MenuItem[]> {
  const rows = await query<MenuRow>(
    `SELECT ${menuFields} FROM menu_items ORDER BY category, name`
  );
  return rows.map(mapMenu);
}

function menuToRow(input: Partial<MenuItemInput>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  const fields: Record<keyof MenuItemInput, string> = {
    name: "name",
    nameEn: "name_en",
    description: "description",
    price: "price",
    needsPriceCheck: "needs_price_check",
    category: "category",
    itemType: "item_type",
    station: "station",
    options: "options",
    image: "image",
    available: "available",
    popular: "popular",
    healthy: "healthy",
    ingredients: "ingredients",
    note: "note",
  };
  for (const [key, column] of Object.entries(fields) as [keyof MenuItemInput, string][]) {
    if (input[key] !== undefined) row[column] = input[key];
  }
  return row;
}

function insertStatement(
  table: string,
  row: Record<string, unknown>,
  returning: string
): { text: string; values: unknown[] } {
  const columns = Object.keys(row);
  return {
    text: `INSERT INTO ${table} (${columns.join(", ")})
      VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})
      RETURNING ${returning}`,
    values: Object.values(row),
  };
}

export async function createMenuItem(input: MenuItemInput): Promise<MenuItem> {
  const statement = insertStatement("menu_items", menuToRow(input), menuFields);
  const [row] = await query<MenuRow>(statement.text, statement.values);
  if (!row) throw new Error("تعذر إنشاء الصنف");
  return mapMenu(row);
}

export async function replaceMenu(
  items: Array<MenuItemInput & { id: string }>
): Promise<MenuItem[]> {
  await withTransaction(async (client) => {
    for (const item of items) {
      const row = { id: item.id, ...menuToRow(item) };
      const columns = Object.keys(row);
      const updates = columns
        .filter((column) => column !== "id")
        .map((column) => `${column} = EXCLUDED.${column}`)
        .join(", ");
      const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
      await client.query(
        `INSERT INTO menu_items (${columns.join(", ")})
         VALUES (${placeholders})
         ON CONFLICT (id) DO UPDATE SET ${updates}`,
        Object.values(row)
      );
    }

    if (items.length) {
      await client.query(
        "DELETE FROM menu_items WHERE NOT (id = ANY($1::text[]))",
        [items.map((item) => item.id)]
      );
    } else {
      await client.query("DELETE FROM menu_items");
    }
  });
  return listMenu();
}

export async function updateMenuItem(
  id: string,
  input: Partial<MenuItemInput>
): Promise<MenuItem> {
  const row = menuToRow(input);
  const columns = Object.keys(row);
  const statement = columns.length
    ? {
      text: `UPDATE menu_items SET ${columns.map((column, index) =>
        `${column} = $${index + 1}`).join(", ")} WHERE id = $${columns.length + 1}
        RETURNING ${menuFields}`,
      values: [...Object.values(row), id],
    }
    : {
      text: `SELECT ${menuFields} FROM menu_items WHERE id = $1`,
      values: [id],
    };
  const [updated] = await query<MenuRow>(statement.text, statement.values);
  if (!updated) throw httpError("الصنف غير موجود", 404);
  return mapMenu(updated);
}

export async function deleteMenuItem(id: string): Promise<void> {
  const [deleted] = await query<{ id: string }>(
    "DELETE FROM menu_items WHERE id = $1 RETURNING id",
    [id]
  );
  if (!deleted) throw httpError("الصنف غير موجود", 404);
}

export async function listTables(): Promise<TableInfo[]> {
  return query<TableInfo>(
    "SELECT code, label, seats, active FROM restaurant_tables WHERE active = true ORDER BY code"
  );
}

export async function replaceTables(tables: TableInfo[]): Promise<TableInfo[]> {
  await withTransaction(async (client) => {
    for (const table of tables) {
      await client.query(
        `INSERT INTO restaurant_tables (code, label, seats, active)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (code) DO UPDATE SET
           label = EXCLUDED.label,
           seats = EXCLUDED.seats,
           active = EXCLUDED.active`,
        [table.code, table.label, table.seats, table.active]
      );
    }

    if (tables.length) {
      await client.query(
        "UPDATE restaurant_tables SET active = false WHERE NOT (code = ANY($1::text[]))",
        [tables.map((table) => table.code)]
      );
    } else {
      await client.query("UPDATE restaurant_tables SET active = false");
    }
  });
  return listTables();
}

export async function createTable(input: TableInfo): Promise<TableInfo> {
  const [row] = await query<TableInfo>(
    `INSERT INTO restaurant_tables (code, label, seats, active)
     VALUES ($1, $2, $3, $4)
     RETURNING code, label, seats, active`,
    [input.code, input.label, input.seats, input.active]
  );
  if (!row) throw new Error("تعذر إنشاء الطاولة");
  return row;
}

export async function deleteTable(code: string): Promise<void> {
  const [row] = await query<{ code: string }>(
    "UPDATE restaurant_tables SET active = false WHERE code = $1 RETURNING code",
    [code]
  );
  if (!row) throw httpError("الطاولة غير موجودة", 404);
}

export async function createOrder(input: ConfirmOrderInput): Promise<RestaurantOrder> {
  return withTransaction(async (client) => {
    const tableResult = await client.query<{ code: string; active: boolean }>(
      "SELECT code, active FROM restaurant_tables WHERE code = $1",
      [input.tableCode]
    );
    const table = tableResult.rows[0];
    if (!table || !table.active) throw httpError("الطاولة غير موجودة أو غير مفعلة", 400);

    const menuIds = [...new Set(input.items.map((item) => item.menuItemId))];
    const menuRows = menuIds.length
      ? (await client.query<MenuRow>(
        `SELECT ${menuFields} FROM menu_items WHERE id = ANY($1::text[])`,
        [menuIds]
      )).rows
      : [];
    const menuById = new Map(menuRows.map((row) => [row.id, row]));
    const orderItems = input.items.map((item) => {
      const menuItem = menuById.get(item.menuItemId);
      if (!menuItem || !menuItem.available) {
        throw httpError("أحد الأصناف غير متوفر حاليًا", 400);
      }
      return {
        menu_item_id: String(menuItem.id),
        name: menuItem.name,
        price: Number(menuItem.price),
        quantity: item.quantity,
        station: menuItem.station,
        notes: item.notes?.trim() || null,
      };
    });
    const stations = [...new Set(orderItems.map((item) => item.station))];
    const stationStatuses = Object.fromEntries(stations.map((station) => [station, "new"]));
    const totalPrice = orderItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const inserted = await client.query<OrderRow>(
      `INSERT INTO orders (table_code, notes, total_price, status, station_statuses, approval_status)
       VALUES ($1, $2, $3, 'new', $4, 'pending')
       RETURNING id, order_number, table_code, notes, total_price, status,
         station_statuses, approval_status, created_at, updated_at`,
      [
        input.tableCode,
        input.notes?.trim() || null,
        totalPrice,
        JSON.stringify(stationStatuses),
      ]
    );
    const order = inserted.rows[0];
    if (!order) throw new Error("تعذر إنشاء الطلب");

    for (const item of orderItems) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, name, price, quantity, station, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          order.id, item.menu_item_id, item.name, item.price, item.quantity,
          item.station, item.notes,
        ]
      );
    }
    return mapOrder({ ...order, items: orderItems.map((item) => ({ ...item, order_id: order.id })) });
  });
}

export async function getOrders(station?: Station): Promise<RestaurantOrder[]> {
  const rows = await loadOrders("SELECT * FROM orders ORDER BY created_at DESC");
  const orders = rows.map(mapOrder).filter((order) => order.approvalStatus === "approved");
  if (!station) return orders;
  return orders
    .filter((order) => order.items.some((item) => item.station === station))
    .map((order) => ({
      ...order,
      items: order.items.filter((item) => item.station === station),
    }));
}

export async function getOrdersForTable(tableCode: string): Promise<RestaurantOrder[]> {
  const rows = await loadOrders(
    "SELECT * FROM orders WHERE table_code = $1 ORDER BY created_at DESC LIMIT 20",
    [tableCode]
  );
  return rows.map(mapOrder);
}

export async function getLatestOrderForTable(
  tableCode: string
): Promise<RestaurantOrder | null> {
  return (await getOrdersForTable(tableCode))[0] ?? null;
}

export async function getOrdersForCaptain(): Promise<RestaurantOrder[]> {
  const rows = await loadOrders(
    "SELECT * FROM orders WHERE approval_status = 'pending' ORDER BY created_at DESC"
  );
  return rows.map(mapOrder);
}

export async function approveOrder(id: string): Promise<RestaurantOrder> {
  return withTransaction(async (client) => {
    const updated = await client.query<OrderRow>(
      `UPDATE orders
       SET approval_status = 'approved', updated_at = now()
       WHERE id = $1
       RETURNING id, order_number, table_code, notes, total_price, status,
         station_statuses, approval_status, created_at, updated_at`,
      [id]
    );
    if (!updated.rows[0]) throw httpError("الطلب غير موجود", 404);
    return mapOrder({ ...updated.rows[0], items: (await loadOrders(
      "SELECT * FROM orders WHERE id = $1",
      [id],
      client
    ))[0]?.items });
  });
}

export async function getOrderById(id: string): Promise<RestaurantOrder | null> {
  const rows = await loadOrders("SELECT * FROM orders WHERE id = $1 LIMIT 1", [id]);
  return rows[0] ? mapOrder(rows[0]) : null;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  requestedStation: Station | undefined,
  user: Pick<StaffRequest, "role">
): Promise<RestaurantOrder> {
  return withTransaction(async (client) => {
    const rows = await loadOrders(
      "SELECT * FROM orders WHERE id = $1 FOR UPDATE",
      [id],
      client
    );
    const order = rows[0];
    if (!order) throw httpError("الطلب غير موجود", 404);

    const station: Station | undefined = user.role === "admin"
      ? requestedStation
      : user.role as Station;
    const stationStatuses: Partial<Record<Station, OrderStatus>> = {
      ...(order.station_statuses ?? {}),
    };
    const orderStations = new Set<Station>(
      (order.items ?? []).map((item) => item.station)
    );
    if (station) {
      if (!orderStations.has(station)) {
        throw httpError("لا يحتوي الطلب على أصناف لهذه المحطة", 400);
      }
      stationStatuses[station] = status;
    } else {
      for (const orderStation of orderStations) stationStatuses[orderStation] = status;
    }

    const statuses = Object.values(stationStatuses);
    const overall: OrderStatus =
      statuses.length > 0 && statuses.every((value) => value === "ready")
        ? "ready"
        : statuses.some((value) => value !== "new")
          ? "preparing"
          : "new";
    await client.query(
      `UPDATE orders SET status = $1, station_statuses = $2, updated_at = now()
       WHERE id = $3`,
      [overall, JSON.stringify(stationStatuses), id]
    );
    const updated = await loadOrders(
      "SELECT * FROM orders WHERE id = $1",
      [id],
      client
    );
    if (!updated[0]) throw new Error("تعذر تحديث حالة الطلب");
    return mapOrder(updated[0]);
  });
}

export async function submitFeedback(input: FeedbackInput): Promise<FeedbackRecord> {
  return withTransaction(async (client) => {
    const tableResult = await client.query<{ code: string; active: boolean }>(
      "SELECT code, active FROM restaurant_tables WHERE code = $1",
      [input.tableCode]
    );
    const table = tableResult.rows[0];
    if (!table || !table.active) throw httpError("الطاولة غير موجودة أو غير مفعلة", 404);

    if (input.orderId) {
      const order = await client.query<{ id: string }>(
        "SELECT id FROM orders WHERE id = $1 AND table_code = $2",
        [input.orderId, input.tableCode]
      );
      if (!order.rows[0]) throw httpError("الطلب غير موجود لهذه الطاولة", 404);
    }
    if (input.kind === "review" && input.orderId) {
      const existing = await client.query<FeedbackRow>(
        "SELECT * FROM feedback WHERE order_id = $1 AND kind = 'review' LIMIT 1",
        [input.orderId]
      );
      if (existing.rows[0]) return mapFeedback(existing.rows[0]);
    }

    const hasIssue = input.kind === "report" || input.rating <= 3 ||
      (input.tags ?? []).some((tag) => tag !== "كل إشي ممتاز وراقي");
    const inserted = await client.query<FeedbackRow>(
      `INSERT INTO feedback (
        order_id, table_code, rating, kind, tags, comment, resolved
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (order_id) WHERE kind = 'review' AND order_id IS NOT NULL
      DO NOTHING
      RETURNING *`,
      [
        input.orderId ?? null,
        input.tableCode,
        input.rating,
        input.kind,
        input.tags ?? [],
        input.comment?.trim() || null,
        !hasIssue,
      ]
    );
    const row = inserted.rows[0];
    if (row) return mapFeedback(row);

    if (input.kind === "review" && input.orderId) {
      const existing = await client.query<FeedbackRow>(
        "SELECT * FROM feedback WHERE order_id = $1 AND kind = 'review' LIMIT 1",
        [input.orderId]
      );
      if (existing.rows[0]) return mapFeedback(existing.rows[0]);
    }
    throw new Error("تعذر حفظ التقييم");
  });
}

export async function listFeedback(): Promise<FeedbackRecord[]> {
  const rows = await query<FeedbackRow>("SELECT * FROM feedback ORDER BY created_at DESC");
  return rows.map(mapFeedback);
}

export async function listFeedbackForTable(tableCode: string): Promise<FeedbackRecord[]> {
  const rows = await query<FeedbackRow>(
    "SELECT * FROM feedback WHERE table_code = $1 ORDER BY created_at DESC",
    [tableCode]
  );
  return rows.map(mapFeedback);
}

export async function getFeedbackForOrder(
  orderId: string
): Promise<FeedbackRecord | null> {
  const [row] = await query<FeedbackRow>(
    "SELECT * FROM feedback WHERE order_id = $1 AND kind = 'review' LIMIT 1",
    [orderId]
  );
  return row ? mapFeedback(row) : null;
}

export async function resolveFeedback(
  id: string,
  resolved: boolean
): Promise<FeedbackRecord> {
  const [row] = await query<FeedbackRow>(
    "UPDATE feedback SET resolved = $1 WHERE id = $2 RETURNING *",
    [resolved, id]
  );
  if (!row) throw httpError("التقييم غير موجود", 404);
  return mapFeedback(row);
}

export async function createCharcoalRequest(
  input: CharcoalInput
): Promise<CharcoalRecord> {
  const [table] = await query<{ code: string; active: boolean }>(
    "SELECT code, active FROM restaurant_tables WHERE code = $1",
    [input.tableCode]
  );
  if (!table || !table.active) throw httpError("الطاولة غير موجودة أو غير مفعلة", 404);

  const [row] = await query<CharcoalRow>(
    `INSERT INTO charcoal_requests (table_code, label, notes, status)
     VALUES ($1, $2, $3, 'new')
     RETURNING *`,
    [
      input.tableCode,
      input.label || "تبديل فحم للأرجيلة",
      input.notes?.trim() || null,
    ]
  );
  if (!row) throw new Error("تعذر إرسال طلب الفحم");
  return mapCharcoalRequest(row);
}

export async function listCharcoalRequests(): Promise<CharcoalRecord[]> {
  const rows = await query<CharcoalRow>(
    "SELECT * FROM charcoal_requests ORDER BY created_at DESC"
  );
  return rows.map(mapCharcoalRequest);
}

export async function completeCharcoalRequest(id: string): Promise<CharcoalRecord> {
  const [row] = await query<CharcoalRow>(
    "UPDATE charcoal_requests SET status = 'done', completed_at = now() WHERE id = $1 RETURNING *",
    [id]
  );
  if (!row) throw httpError("طلب الفحم غير موجود", 404);
  return mapCharcoalRequest(row);
}

export async function getAdminSummary() {
  const [allOrders, feedbackRows, menuRows] = await Promise.all([
    loadOrders("SELECT * FROM orders ORDER BY created_at DESC"),
    query<FeedbackRow>(
      `SELECT id, order_id, table_code, rating, kind, resolved, tags, comment, created_at
       FROM feedback`
    ),
    query<MenuRow>(`SELECT ${menuFields} FROM menu_items`),
  ]);
  const mappedFeedback = feedbackRows.map(mapFeedback);
  const reviews = mappedFeedback.filter((item) => item.rating > 0);
  const issueFeedback = mappedFeedback.filter((item) =>
    item.kind === "report" || (item.rating > 0 && item.rating <= 3) ||
    item.tags.some((tag) => tag !== "كل إشي ممتاز وراقي")
  );
  const tagCounts = new Map<string, number>();
  for (const item of mappedFeedback) {
    for (const tag of item.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }

  const menuItems = menuRows.map(mapMenu);
  const menuById = new Map(menuItems.map((item) => [item.id, item]));
  const demand = new Map<string, {
    menuItemId: string; name: string; category: string; station: Station;
    itemType: string; price: number; available: boolean; totalQuantity: number;
    orderCount: number; revenue: number;
  }>();
  for (const order of allOrders) {
    const seen = new Set<string>();
    for (const item of order.items ?? []) {
      const id = String(item.menu_item_id ?? item.name);
      const menuItem = menuById.get(id);
      const current = demand.get(id);
      if (current) {
        current.totalQuantity += item.quantity;
        current.revenue += Number(item.price) * item.quantity;
        if (!seen.has(id)) current.orderCount += 1;
      } else {
        demand.set(id, {
          menuItemId: id,
          name: menuItem?.name ?? item.name,
          category: menuItem?.category ?? "أخرى",
          station: menuItem?.station ?? item.station,
          itemType: menuItem?.itemType ??
            (item.station === "bar" ? "مشروبات" : item.station === "shisha" ? "أراجيل" : "أكل"),
          price: menuItem?.price ?? Number(item.price),
          available: menuItem?.available ?? true,
          totalQuantity: item.quantity,
          orderCount: 1,
          revenue: Number(item.price) * item.quantity,
        });
      }
      seen.add(id);
    }
  }

  const allFeedbacks = mappedFeedback.sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
  const orderedIds = new Set(demand.keys());
  return {
    totalOrders: allOrders.length,
    activeOrders: allOrders.filter((item) => item.status !== "ready").length,
    readyOrders: allOrders.filter((item) => item.status === "ready").length,
    totalRevenue: allOrders.reduce((sum, item) => sum + Number(item.total_price), 0),
    averageRating: reviews.length
      ? Number((
        reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length
      ).toFixed(1))
      : 0,
    feedbackCount: mappedFeedback.length,
    issueCount: issueFeedback.length,
    unresolvedIssueCount: issueFeedback.filter((item) => !item.resolved).length,
    tagBreakdown: [...tagCounts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count),
    recentFeedbacks: allFeedbacks.slice(0, 5),
    allFeedbacks,
    topOrderedItems: [...demand.values()].sort(
      (a, b) => b.totalQuantity - a.totalQuantity || b.revenue - a.revenue
    ),
    unorderedItems: menuItems.filter((item) => !orderedIds.has(item.id)),
    orderedDishCount: orderedIds.size,
    totalMenuCount: menuItems.length,
  };
}

export async function getSyncSnapshot(
  scope: "staff" | "customer",
  tableCode?: string,
  staffRole?: StaffRole
): Promise<SyncSnapshot> {
  const [menu, tables, orders, feedbacks, charcoalRequests] = await Promise.all([
    listMenu(),
    listTables(),
    scope === "staff"
      ? staffRole === "captain"
        ? getOrdersForCaptain()
        : getOrders(staffRole === "admin" ? undefined : staffRole as Station | undefined)
      : tableCode ? getOrdersForTable(tableCode) : Promise.resolve([]),
    scope === "staff" && staffRole === "admin"
      ? listFeedback()
      : scope === "customer" && tableCode
        ? listFeedbackForTable(tableCode)
        : Promise.resolve([]),
    scope === "staff" && (staffRole === "admin" || staffRole === "shisha")
      ? listCharcoalRequests()
      : Promise.resolve([]),
  ]);
  const orderSeq = orders.reduce(
    (max, order) => Math.max(max, order.orderNumber),
    102
  );
  return {
    menu,
    tables,
    orders,
    feedbacks,
    charcoalRequests,
    orderSeq,
    updatedAt: Date.now(),
  };
}
