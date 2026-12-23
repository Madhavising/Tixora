
const express = require("express");
const pool = require("./config/database");
const eventsRoutes = require("./routes/events.routes");
const authRoutes = require("./routes/auth.routes");

const app = express();

app.use(express.json({ limit: "10kb" }));

app.get("/api/v1/health", async (req, res, next) => {
  try {
    const result = await pool.query("SELECT NOW() AS database_time");

    res.status(200).json({
      success: true,
      message: "TicketHub API is running",
      database: "Connected",
      databaseTime: result.rows[0].database_time,
    });
  } catch (error) {
    next(error);
  }
});

// Events API
app.use("/api/v1/events", eventsRoutes);
app.use("/api/auth", authRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use((error, req, res, next) => {
  console.error(error);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

module.exports = app;
