const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const { version } = require("../package.json");
const { env } = require("./config/env");
const apiRoutes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

function buildCorsOptions() {
  if (!env.corsOrigin || env.corsOrigin === "*") {
    return { origin: true };
  }
  const allowedOrigins = env.corsOrigin
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return { origin: allowedOrigins };
}

function createApp() {
  const app = express();

  // Required behind reverse proxies (e.g. Render) for accurate IP and rate limiting.
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: "1mb" }));

  if (env.nodeEnv !== "test") {
    app.use(morgan(env.isProduction ? "combined" : "dev"));
  }

  app.get("/", (_req, res) => {
    res.status(200).json({
      service: "assina-hub-back",
      status: "ok",
      version,
      health: "/api/health",
    });
  });

  app.use("/api", apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
