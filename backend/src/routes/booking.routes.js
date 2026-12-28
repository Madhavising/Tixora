const express = require("express");
const { requireLogin } = require("../middleware/auth.middleware");
const { createBooking } = require("../controllers/booking.controller");

const router = express.Router();

router.post("/", requireLogin, createBooking);

module.exports = router;