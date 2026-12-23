const express = require("express");
const router = express.Router();
const auth = require("../controllers/auth.controller");

router.post("/signup", auth.signup);
router.post("/login", auth.login);
router.post("/refresh", auth.refresh);
router.post("/logout", auth.logout);

// GitHub OAuth. The browser navigates here directly (not via fetch).
router.get("/github", auth.githubStart);
router.get("/github/callback", auth.githubCallback);

module.exports = router;
