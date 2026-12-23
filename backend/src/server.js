
require("dotenv").config();

const app = require("./app");
const pool = require("./config/database");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Verify PostgreSQL connection before starting the API
    await pool.query("SELECT 1");

    console.log("PostgreSQL connected successfully");

    const server = app.listen(PORT, () => {
      console.log(`TicketHub API running on port ${PORT}`);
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
