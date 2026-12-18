import { Pool, PoolClient, QueryResultRow } from "pg";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw Object.assign(new Error("خدمة قاعدة البيانات غير مُهيأة"), {
      statusCode: 503,
      code: "DATABASE_NOT_CONFIGURED",
    });
  }

  let connectionUrl: URL;
  try {
    connectionUrl = new URL(connectionString);
  } catch {
    throw Object.assign(new Error("رابط اتصال قاعدة البيانات غير صالح"), {
      statusCode: 503,
      code: "DATABASE_URL_INVALID",
    });
  }
  if (
    !["postgres:", "postgresql:"].includes(connectionUrl.protocol) ||
    !connectionUrl.hostname ||
    !connectionUrl.username ||
    !connectionUrl.password ||
    connectionUrl.pathname.length < 2
  ) {
    throw Object.assign(new Error("رابط اتصال قاعدة البيانات غير صالح"), {
      statusCode: 503,
      code: "DATABASE_URL_INVALID",
    });
  }

  pool = new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  pool.on("error", (error) => {
    console.error("Unexpected idle PostgreSQL client error:", error);
  });
  return pool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  values: unknown[] = []
): Promise<T[]> {
  return (await getPool().query<T>(text, values)).rows;
}

export async function withTransaction<T>(
  action: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await action(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        "Database operation and transaction rollback both failed"
      );
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (!pool) return;
  const currentPool = pool;
  pool = undefined;
  await currentPool.end();
}
