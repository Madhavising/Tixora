
const jwt = require("jsonwebtoken");
const pool = require("../config/database");

// Validate the access token and load current account permissions from PostgreSQL.
// This prevents a disabled user or demoted admin from using an old token.
exports.requireLogin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Login required" });
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      return res.status(401).json({ success: false, message: "Login required" });
    }

    const decoded = jwt.verify(token, process.env.ACCESS_SECRET);
    if (!decoded.id) {
      return res.status(401).json({ success: false, message: "Invalid access token" });
    }

    const result = await pool.query(
      "SELECT id::text AS id, name, email, role, is_active FROM users WHERE id = $1::bigint",
      [decoded.id]
    );
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ success: false, message: "Account not found" });
    }
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: "Account is inactive" });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError" ||
        error.name === "NotBeforeError") {
      return res.status(401).json({ success: false, message: "Login required" });
    }
    return next(error);
  }
};

exports.requireRole = (role) => (req, res, next) => {
  if (req.user?.role !== role) {
    return res.status(403).json({ success: false, message: "Not allowed" });
  }
  return next();
};
