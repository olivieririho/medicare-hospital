const path = require("node:path");
require("dotenv").config({
  path: [path.join(__dirname, ".env"), path.join(__dirname, "..", ".env")]
});

const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const pool = require("./config/database");
const { requireAuth } = require("./middleware/auth");
const errorHandler = require("./middleware/errorHandler");

const app = express();
const port = Number(process.env.PORT || 3000);
const publicDirectory = path.join(__dirname, "public");

if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set in production");
}
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"]
    }
  }
}));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  const startedAt = Date.now();
  const requestPath = req.originalUrl.split("?")[0];
  res.on("finish", () => {
    console.log(JSON.stringify({
      level: "info",
      event: "http_request",
      method: req.method,
      path: requestPath,
      status: res.statusCode,
      durationMs: Date.now() - startedAt
    }));
  });
  next();
});
app.use(session({
  secret: process.env.SESSION_SECRET || "development-session-secret-change-me",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 8 * 60 * 60 * 1000
  }
}));

app.get("/dashboard.html", (req, res) => {
  if (!req.session.user) return res.redirect(303, "/login.html");
  res.sendFile(path.join(publicDirectory, "dashboard.html"));
});
app.get("/login.html", (req, res) => {
  res.sendFile(path.join(publicDirectory, "index.html"));
});
app.use(express.static(publicDirectory));

app.get("/health", async (req, res) => {
  let database = "disconnected";
  try {
    await pool.query("SELECT 1");
    database = "connected";
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      event: "database_health_check_failed",
      message: error.message
    }));
  }

  res.status(database === "connected" ? 200 : 503).json({
    status: database === "connected" ? "healthy" : "degraded",
    application: "MediCare API",
    database
  });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/patients", require("./routes/patients"));
app.use("/api/doctors", require("./routes/doctors"));
app.use("/api/appointments", require("./routes/appointments"));
app.use("/api/medical-records", require("./routes/records"));

app.get("/api", requireAuth, (req, res) => {
  res.json({ application: "MediCare API", user: req.session.user });
});

app.use(errorHandler);

if (require.main === module) {
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`MediCare listening on port ${port}`);
  });

  function shutdown(signal) {
    console.log(`${signal} received; shutting down gracefully`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

module.exports = { app, pool };
