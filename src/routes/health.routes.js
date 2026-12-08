const express = require("express");
const { getDatabaseStatus } = require("../config/database");

const router = express.Router();

router.get("/", (_req, res) => {
  const database = getDatabaseStatus();
  const isHealthy = database === "connected";

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "ok" : "degraded",
    service: "assina-hub-back",
    database,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
