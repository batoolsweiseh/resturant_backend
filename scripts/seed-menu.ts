import "dotenv/config";
import { INITIAL_MENU_ITEMS } from "../../resturant/lib/mock/menu";
import { INITIAL_TABLES } from "../../resturant/lib/mock/tables";
import { closePool, withTransaction } from "../src/config/database";

async function main(): Promise<void> {
  const menuRows = INITIAL_MENU_ITEMS.map((item) => ({
    id: item.id,
    name: item.name,
    name_en: item.nameEn ?? null,
    description: item.description,
    price: item.price,
    needs_price_check: item.needsPriceCheck ?? null,
    category: item.category,
    item_type: item.itemType ?? null,
    station: item.station,
    options: item.options ?? null,
    image: item.image,
    available: item.available,
    popular: item.popular ?? null,
    healthy: item.healthy ?? null,
    ingredients: item.ingredients ?? [],
    note: item.note ?? null,
  }));
  const tableRows = INITIAL_TABLES.map((table) => ({ ...table }));

  if (process.argv.includes("--dry-run")) {
    console.log(`Would upsert ${menuRows.length} menu items and ${tableRows.length} tables`);
    return;
  }

  await withTransaction(async (client) => {
    for (const row of menuRows) {
      await client.query(
        `INSERT INTO menu_items (
          id, name, name_en, description, price, needs_price_check, category,
          item_type, station, options, image, available, popular, healthy,
          ingredients, note
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          name_en = EXCLUDED.name_en,
          description = EXCLUDED.description,
          price = EXCLUDED.price,
          needs_price_check = EXCLUDED.needs_price_check,
          category = EXCLUDED.category,
          item_type = EXCLUDED.item_type,
          station = EXCLUDED.station,
          options = EXCLUDED.options,
          image = EXCLUDED.image,
          available = EXCLUDED.available,
          popular = EXCLUDED.popular,
          healthy = EXCLUDED.healthy,
          ingredients = EXCLUDED.ingredients,
          note = EXCLUDED.note`,
        [
          row.id, row.name, row.name_en, row.description, row.price,
          row.needs_price_check, row.category, row.item_type, row.station,
          row.options, row.image, row.available, row.popular, row.healthy,
          row.ingredients, row.note,
        ]
      );
    }
    for (const table of tableRows) {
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
  });
  console.log(`Seeded ${menuRows.length} menu items and ${tableRows.length} tables`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to seed restaurant data");
  process.exitCode = 1;
}).finally(() => closePool());
