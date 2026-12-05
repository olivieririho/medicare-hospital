const express = require("express");
const { requireAuth, asyncRoute } = require("../middleware/auth");
const controller = require("../controllers/appointmentsController");

const router = express.Router();

router.get("/", requireAuth, asyncRoute(controller.list));
router.post("/", requireAuth, asyncRoute(controller.create));
router.put("/:id", requireAuth, asyncRoute(controller.update));
router.delete("/:id", requireAuth, asyncRoute(controller.cancel));

module.exports = router;
