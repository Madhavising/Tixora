
require("dotenv").config();

const app = require("./app");
const pool = require("./config/database");
const { runMigrations } = require("./config/migrate");
const { startReservationExpiryJob } = require("./jobs/reservationExpiry.job");

const PORT = process.env.PORT || 8080;
const REQUIRED_ENV = ["DATABASE_URL", "ACCESS_SECRET", "REFRESH_SECRET"];
const GITHUB_ENV = ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "GITHUB_CALLBACK_URL"];
const missing = REQUIRED_ENV.filter(key => !process.env[key]);

if (missing.length) {
  console.error("Missing environment variables: " + missing.join(", ") + ". See backend/.env.example");
  process.exit(1);
}
if (GITHUB_ENV.some(key => !process.env[key])) {
  console.warn("GitHub login disabled: GitHub OAuth environment variables are not all configured");
}

const startServer = async () => {
  try {
    await pool.query("SELECT 1");
    await runMigrations();

    const server = app.listen(PORT, () => {
      console.log("Tixora API running on port " + PORT);
      startReservationExpiryJob();
    });

    let shuttingDown = false;
    const shutdown = async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log("Shutting down Tixora API...");
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start Tixora:", error.message);
    await pool.end();
    process.exit(1);
  }
};

startServer();
