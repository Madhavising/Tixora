const express = require("express");
const cookieParser = require("cookie-parser");
const pool = require("./config/database");
const eventsRoutes = require("./routes/events.routes");
const venuesRoutes = require("./routes/venues.routes");
const authRoutes = require("./routes/auth.routes");
const adminRoutes = require("./routes/admin.routes");
const bookingRoutes = require("./routes/booking.routes");

const app = express();

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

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
app.use("/api/v1/venues", venuesRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Errors we raised on purpose (status < 500) keep their message.
// Anything else is logged and hidden from the client.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.status && error.status < 500 && error.message) {
    return res.status(error.status).json({ success: false, message: error.message });
  }

  console.error(error);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

module.exports = app;
