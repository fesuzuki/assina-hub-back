const express = require("express");
const healthRoutes = require("./health.routes");
const authRoutes = require("./auth.routes");
const userRoutes = require("./user.routes");
const dashboardRoutes = require("./dashboard.routes");
const subscriptionRoutes = require("./subscription.routes");
const activityRoutes = require("./activity.routes");
const brandRoutes = require("./brand.routes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/subscriptions", subscriptionRoutes);
router.use("/activities", activityRoutes);
router.use("/brands", brandRoutes);

module.exports = router;
