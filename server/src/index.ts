// index.ts
// Express app entry point.

import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { PORT } from "./env.js";
import { attachUser } from "./middleware.js";
import authRoutes from "./routes/auth.routes.js";
import studentRoutes from "./routes/students.routes.js";
import entryRoutes from "./routes/entries.routes.js";
import notificationRoutes from "./routes/notifications.routes.js";

const app = express();

// In dev the Vite client runs on a different port. The proxy in vite.config
// forwards /api requests, so credentials work without CORS — but enable CORS
// with credentials for direct API testing too.
app.use(
  cors({
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
  }),
);

app.use(express.json({ limit: "256kb" }));
app.use(cookieParser());
app.use(attachUser);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/entries", entryRoutes);
app.use("/api/notifications", notificationRoutes);

// 404 for unknown API paths
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    // eslint-disable-next-line no-console
    console.error("[error]", err);
    res.status(500).json({ error: "Internal server error" });
  },
);

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`[server] listening on http://localhost:${PORT}`);
});
