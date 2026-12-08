const activityService = require("../services/activity.service");

async function listActivities(req, res) {
  const activities = await activityService.listActivities(req.user.id, req.query);
  res.status(200).json(activities);
}

async function createActivity(req, res) {
  const activity = await activityService.createActivity(req.user.id, req.body);
  res.status(201).json(activity);
}

async function deleteActivity(req, res) {
  const result = await activityService.deleteActivity(req.params.id, req.user.id);
  res.status(200).json(result);
}

module.exports = { listActivities, createActivity, deleteActivity };
