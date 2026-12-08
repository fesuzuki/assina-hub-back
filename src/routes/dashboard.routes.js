const express = require("express");
const dashboardController = require("../controllers/dashboard.controller");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.get("/home", dashboardController.getHomeSnapshot);
router.get("/spending-history", dashboardController.getSpendingHistory);
router.get("/reminders", dashboardController.getReminders);

module.exports = router;
