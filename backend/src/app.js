const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const authRoutes = require("./routes/auth.routes");
const resumeRoutes = require("./routes/resume.routes");
const chatRoutes = require("./routes/chat.routes");
const agenticRagRoutes = require("./agentic-rag/routes/agenticRagRoutes");
const graphRoutes = require("./routes/graph.routes");
const simulationRoutes = require("./routes/simulation.routes");
const { errorHandler, notFound } = require("./middleware/error.middleware");

const { apiLimiter } = require("./middleware/rateLimit.middleware");

const app = express();
app.disable("x-powered-by");
// Trust no proxy by default; set a validated hop count only behind a known proxy.
if (process.env.TRUST_PROXY_HOPS) {
  const hops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isSafeInteger(hops) || hops < 0 || hops > 10) throw new Error("Invalid TRUST_PROXY_HOPS");
  app.set("trust proxy", hops);
}
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));
app.use("/api", (req, res, next) => req.path === "/health" ? next() : apiLimiter(req, res, next));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "resume-ai-api" }));
app.use("/api/auth", authRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/rag", agenticRagRoutes);
app.use("/api/graph", graphRoutes);
app.use("/api/simulations", simulationRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
