// const jwt = require("jsonwebtoken");

// // who are you?
// exports.requireLogin = (req, res, next) => {
//   const token = req.headers.authorization?.split(" ")[1];
//   try {
//     req.user = jwt.verify(token, process.env.ACCESS_SECRET);
//     next();
//   } catch {
//     res.status(401).json({ message: "Login required" });
//   }
// };

// // are you allowed?
// exports.requireRole = (role) => (req, res, next) =>
//   req.user.role === role ? next() : res.status(403).json({ message: "Not allowed" });

const jwt = require("jsonwebtoken");

// Verify who the user is.
exports.requireLogin = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Login required"
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.ACCESS_SECRET
    );

    if (!decoded.id || !decoded.role) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token"
      });
    }

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Login required"
    });
  }
};

// Check whether the user has permission.
exports.requireRole = (role) => (req, res, next) => {
  if (req.user?.role !== role) {
    return res.status(403).json({
      success: false,
      message: "Not allowed"
    });
  }

  next();
};