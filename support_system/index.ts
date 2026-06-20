import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { initDb } from "./src/db";
import authRoutes from "./src/routes/auth";
import ticketRoutes from "./src/routes/ticket";
import adminRoutes from "./src/routes/admin";

const app = express();
const PORT = Number(process.env.PORT || 3000);

const ALLOWED_ORIGINS = ["http://localhost:3000", "http://localhost:3001"];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked: ${origin}`));
      }
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

initDb();

app.use("/api/auth", authRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/admin", adminRoutes);

app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("[ERROR]", err);
    res.status(err.status || 500).json({
      error: err.message || "Internal Server Error",
    });
  },
);

app.listen(PORT, () => {
  console.log(`server running on http://localhost:${PORT}`);
});
