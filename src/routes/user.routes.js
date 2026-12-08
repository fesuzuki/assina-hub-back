const express = require("express");
const userController = require("../controllers/user.controller");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.get("/me", userController.getProfile);
router.patch("/me", userController.updateProfile);

module.exports = router;
