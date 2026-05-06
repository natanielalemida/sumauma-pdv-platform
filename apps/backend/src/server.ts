import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { routes } from "./routes.js";
import { errorMiddleware } from "./shared/errors.js";
import { auditLog } from "./shared/logger.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(routes);
app.use(errorMiddleware);

app.listen(env.port, () => {
  auditLog("info", "backend_started", {
    port: env.port,
    orderTtlMs: env.orderTtlMs
  });
});
