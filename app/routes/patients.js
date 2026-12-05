const express = require("express");
const { requireAuth, requireAdmin, asyncRoute } = require("../middleware/auth");
const controller = require("../controllers/patientsController");

const router = express.Router();

router.get("/", requireAuth, asyncRoute(controller.list));
router.post("/", requireAuth, asyncRoute(controller.create));
router.put("/:id", requireAuth, asyncRoute(controller.update));
router.delete("/:id", requireAdmin, asyncRoute(controller.remove));

module.exports = router;
