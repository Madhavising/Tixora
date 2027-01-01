const express = require("express");
const { requireLogin } = require("../middleware/auth.middleware");
const {
  createBooking,
  getMyBookingsController,
  getMyBookingByIdController,
  confirmBookingController,
  cancelBookingController
} = require("../controllers/booking.controller");

const router = express.Router();
router.use(requireLogin);
router.post("/", createBooking);
// User booking history
router.get("/me", getMyBookingsController);

// Single booking details
router.get("/:id", getMyBookingByIdController);
router.post("/:id/confirm", confirmBookingController);
router.post("/:id/cancel", cancelBookingController);
module.exports = router;