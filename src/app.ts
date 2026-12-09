import "dotenv/config";
import express, { Application, Request, Response } from "express";
import cors from "cors";
import compression from "compression";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.routes";
import adminRoutes from "./routes/admin.routes";
import assessmentRoutes from "./routes/assessment.routes";
import prisma from "./lib/prisma";

const app: Application = express();

app.disable("x-powered-by");

// Vercel sits behind a proxy: trust the first hop so req.ip / rate limiting use the real client IP
app.set("trust proxy", 1);

app.use(compression());

// Set CORS_ORIGIN to your frontend URL(s), comma separated. Defaults to "*" until the frontend is deployed.
const allowedOrigins = (process.env.CORS_ORIGIN || "*").split(",").map((o) => o.trim());
app.use(
  cors({
    origin: allowedOrigins.includes("*") ? "*" : allowedOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE", "PUT", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Vercel serverless functions reject request bodies > 4.5MB
app.use(express.json({ limit: "4mb" }));

// NOTE: on serverless each instance has its own memory, so these limits are per-instance (best-effort).
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15000,
  // Students/admins poll GET endpoints every few seconds; many candidates share one campus IP, so don't count GETs
  skip: (req) => req.method === "GET" || req.method === "OPTIONS",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests from this IP, please try again later." },
});
app.use("/api", generalLimiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts, please try again shortly." },
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/admin/forgot-password", authLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/assessment", assessmentRoutes);

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "healthy", timestamp: new Date(), runtime: "vercel-serverless" });
});

// Temporary diagnostics: checks the Neon connection and lists table names (no row data).
// Remove this route (or protect it) once you have verified the deployment.
app.get("/api/db-check", async (_req: Request, res: Response) => {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const rows = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name`;
    res.json({
      connected: true,
      latencyMs: Date.now() - started,
      tableCount: rows.length,
      tables: rows.map((r) => r.table_name),
    });
  } catch (error: any) {
    res.status(500).json({
      connected: false,
      latencyMs: Date.now() - started,
      error: String(error?.message || error).split("\n").slice(-3).join(" ").slice(0, 300),
    });
  }
});

export default app;
