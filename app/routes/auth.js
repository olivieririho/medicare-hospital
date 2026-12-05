const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { login, logout, currentUser } = require("../controllers/authController");

const router = express.Router();

router.post("/login", login);
router.post("/logout", logout);
router.get("/me", requireAuth, currentUser);

module.exports = router;
