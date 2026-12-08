const express = require("express");
const subscriptionController = require("../controllers/subscription.controller");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.get("/", subscriptionController.listSubscriptions);
router.post("/", subscriptionController.createSubscription);
router.get("/:id", subscriptionController.getSubscription);
router.put("/:id", subscriptionController.updateSubscription);
router.patch("/:id", subscriptionController.updateSubscription);
router.post("/:id/renew", subscriptionController.renewSubscription);
router.delete("/:id", subscriptionController.deleteSubscription);

module.exports = router;
