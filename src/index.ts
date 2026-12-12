import "dotenv/config";
import app from "./app";
import { closePool } from "./config/database";

const port = Number(process.env.PORT) || 3001;
if (!process.env.DATABASE_URL) {
  console.error(
    "Missing DATABASE_URL. Copy .env.example to .env and set your Neon connection string."
  );
}
const server = app.listen(port, () => {
  console.log(`Baron Palace API running on port ${port}`);
  if (process.env.NODE_ENV !== "production") {
    console.log(`API docs: http://localhost:${port}/api-docs`);
  }
});

function shutdown(signal: string): void {
  server.close((error) => {
    if (error) {
      console.error(`Failed to close server after ${signal}`, error);
      process.exitCode = 1;
      return;
    }
    closePool()
      .then(() => process.exit(0))
      .catch((closeError: unknown) => {
        console.error(`Failed to close database pool after ${signal}`, closeError);
        process.exitCode = 1;
      });
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
