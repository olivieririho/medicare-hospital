const bcrypt = require("bcryptjs");
const pool = require("../config/database");

async function login(req, res) {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  try {
    const result = await pool.query(
      "SELECT id, username, password_hash, role, full_name FROM users WHERE username = $1",
      [username]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const user = result.rows[0];
    if (!await bcrypt.compare(password, user.password_hash)) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    await new Promise((resolve, reject) => {
      req.session.regenerate(error => error ? reject(error) : resolve());
    });
    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role,
      fullName: user.full_name
    };
    req.session.save(error => {
      if (error) return res.status(503).json({ error: "Could not create session" });
      res.json({ user: req.session.user });
    });
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      event: "login_failed",
      message: error.message
    }));
    res.status(503).json({ error: "Authentication service unavailable" });
  }
}

function logout(req, res) {
  req.session.destroy(error => {
    if (error) {
      console.error(JSON.stringify({ level: "error", event: "logout_failed", message: error.message }));
      return res.status(500).json({ error: "Could not end session" });
    }
    res.clearCookie("connect.sid");
    res.json({ message: "Logged out" });
  });
}

function currentUser(req, res) {
  res.json({ user: req.session.user });
}

module.exports = { login, logout, currentUser };
