const path = require("node:path");
require("dotenv").config({
  path: [path.join(__dirname, "../app/.env"), path.join(__dirname, "../.env")]
});

const fs = require("node:fs/promises");
const pool = require("../app/config/database");

async function initializeDatabase() {
  const projectRoot = path.join(__dirname, "..");
  const schema = await fs.readFile(path.join(projectRoot, "database/schema.sql"), "utf8");
  const seed = await fs.readFile(path.join(projectRoot, "database/seed.sql"), "utf8");

  await pool.query(schema);
  console.log("Database schema applied");
  await pool.query(seed);
  console.log("Fictional sample data applied");
}

initializeDatabase()
  .catch(error => {
    console.error("Database initialization failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
