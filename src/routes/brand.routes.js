const express = require("express");
const brandController = require("../controllers/brand.controller");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.get("/", brandController.listBrands);

module.exports = router;
