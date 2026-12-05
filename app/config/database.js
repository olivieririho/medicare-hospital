const { Pool, types } = require("pg");

const databaseUrl = process.env.DATABASE_URL?.trim();
const useTls = process.env.DB_SSL === "true";
const pool = new Pool({
  ...(databaseUrl
    ? { connectionString: databaseUrl }
    : {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD
      }),
  ...(useTls
    ? {
        ssl: {
          rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false"
        }
      }
    : {}),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  types: {
    getTypeParser(oid, format) {
      if (oid === 1082 && format === "text") return value => value;
      return types.getTypeParser(oid, format);
    }
  }
});

pool.on("error", error => {
  console.error(JSON.stringify({
    level: "error",
    event: "database_pool_error",
    message: error.message
  }));
});

module.exports = pool;
