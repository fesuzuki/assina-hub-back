const dashboardService = require("../services/dashboard.service");

async function getHomeSnapshot(req, res) {
  const snapshot = await dashboardService.getHomeSnapshot(req.user, req.query);
  res.status(200).json(snapshot);
}

async function getSpendingHistory(req, res) {
  const history = await dashboardService.getSpendingHistory(req.user.id, req.query);
  res.status(200).json(history);
}

async function getReminders(req, res) {
  const reminders = await dashboardService.getReminders(req.user.id, req.query);
  res.status(200).json(reminders);
}

module.exports = { getHomeSnapshot, getSpendingHistory, getReminders };
