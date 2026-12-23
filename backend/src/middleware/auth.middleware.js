const jwt = require("jsonwebtoken");

// who are you?
exports.requireLogin = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  try {
    req.user = jwt.verify(token, process.env.ACCESS_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Login required" });
  }
};

// are you allowed?
exports.requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : res.status(403).json({ message: "Not allowed" });
