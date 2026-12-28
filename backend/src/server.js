
require("dotenv").config();

const app = require("./app");
const pool = require("./config/database");
const { startReservationExpiryJob } = require("./jobs/reservationExpiry.job");

// Vite proxies /api to port 8080 (see frontend/vite.config.js)
const PORT = process.env.PORT || 8080;

const REQUIRED_ENV = ["DATABASE_URL", "ACCESS_SECRET", "REFRESH_SECRET"];
const GITHUB_ENV = ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "GITHUB_CALLBACK_URL"];
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(", ")}. See backend/.env.example`);
  process.exit(1);
}
if (GITHUB_ENV.some((k) => !process.env[k])) {
  console.warn("GitHub login disabled: GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET / GITHUB_CALLBACK_URL not all set");
}

const startServer = async () => {
  try {
    // Verify PostgreSQL connection before starting the API
    await pool.query("SELECT 1");

    console.log("PostgreSQL connected successfully");

    const server = app.listen(PORT, () => {
      console.log(`TicketHub API running on port ${PORT}`);
      startReservationExpiryJob();
    });

    const shutdown = async () => {
      console.log("Shutting down server...");

      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start TicketHub:", error.message);
    await pool.end();
    process.exit(1);
  }
};

startServer();
