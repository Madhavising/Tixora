const express = require("express");
const { requireLogin } = require("../middleware/auth.middleware");
const { createBooking, getMyBookingsController, getMyBookingByIdController } = require("../controllers/booking.controller");

const router = express.Router();
router.use(requireLogin);
router.post("/", createBooking);
// User booking history
router.get("/me", getMyBookingsController);

// Single booking details
router.get("/:id", getMyBookingByIdController);
module.exports = router;