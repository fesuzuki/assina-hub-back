const express = require("express");
const activityController = require("../controllers/activity.controller");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.get("/", activityController.listActivities);
router.post("/", activityController.createActivity);
router.delete("/:id", activityController.deleteActivity);

module.exports = router;
