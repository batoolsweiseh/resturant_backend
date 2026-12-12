import "dotenv/config";
import cors from "cors";
import express from "express";
import morgan from "morgan";
import path from "node:path";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import { errorHandler } from "./middlewares/error.middleware";
import adminRouter from "./routes/admin.routes";
import authRouter from "./routes/auth.routes";
import charcoalRouter from "./routes/charcoal.routes";
import feedbackRouter from "./routes/feedback.routes";
import healthRouter from "./routes/health.routes";
import menuRouter from "./routes/menu.routes";
import ordersRouter from "./routes/orders.routes";
import syncRouter from "./routes/sync.routes";
import tablesRouter from "./routes/tables.routes";

const app = express();
const api = "/api/v1";
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.set("trust proxy", 1);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "1mb" }));

if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

app.get("/", (_req, res) =>
  res.json({ status: "success", message: "Baron Palace API is running" })
);
app.use(api, healthRouter);
app.use(`${api}/auth`, authRouter);
app.use(`${api}/menu`, menuRouter);
app.use(`${api}/orders`, ordersRouter);
app.use(`${api}/tables`, tablesRouter);
app.use(`${api}/feedback`, feedbackRouter);
app.use(`${api}/charcoal`, charcoalRouter);
app.use(`${api}/admin`, adminRouter);
app.use(`${api}/sync`, syncRouter);

if (process.env.NODE_ENV !== "production") {
  const swaggerPath = path.resolve(__dirname, "../swagger.yaml");
  const swaggerDocument = YAML.load(swaggerPath);
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}

app.use((_req, res) => {
  res.status(404).json({ status: "error", message: "المسار غير موجود" });
});
app.use(errorHandler);

export default app;