const express = require("express");
const { requireAuth, asyncRoute } = require("../middleware/auth");
const { summary } = require("../controllers/dashboardController");

const router = express.Router();

router.get("/", requireAuth, asyncRoute(summary));

module.exports = router;
