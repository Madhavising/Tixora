
const express = require("express");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");
const pool = require("./config/database");
const eventsRoutes = require("./routes/events.routes");
const venuesRoutes = require("./routes/venues.routes");
const authRoutes = require("./routes/auth.routes");
const adminRoutes = require("./routes/admin.routes");
const bookingRoutes = require("./routes/booking.routes");
const { router: ticketRoutes, adminRouter: adminTicketRoutes } = require("./routes/ticket.routes");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");

const app = express();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

const allowedOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    // Native clients and Postman do not always send an Origin header.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please try again later." }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts. Please try again later." }
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);

app.get("/api/v1/health", async (req, res, next) => {
  try {
    const result = await pool.query("SELECT NOW() AS database_time");
    res.status(200).json({
      success: true,
      message: "Tixora API is running",
      database: "Connected",
      databaseTime: result.rows[0].database_time
    });
  } catch (error) {
    next(error);
  }
});

// Swagger UI uses inline initialization scripts; remove CSP only for this documentation route.
app.use("/api/docs", (req, res, next) => {
  res.removeHeader("Content-Security-Policy");
  next();
}, swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/api/v1/events", eventsRoutes);
app.use("/api/v1/venues", venuesRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use("/api/v1/tickets", ticketRoutes);
app.use("/api/v1/admin/tickets", adminTicketRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.message === "Origin is not allowed by CORS") {
    return res.status(403).json({ success: false, message: "Origin is not allowed by CORS" });
  }
  if (error.status && error.status < 500 && error.message) {
    return res.status(error.status).json({ success: false, message: error.message });
  }

  console.error(error);
  return res.status(500).json({ success: false, message: "Internal server error" });
});

module.exports = app;
