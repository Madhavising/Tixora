const express = require("express");
const { requireLogin, requireRole } = require("../middleware/auth.middleware");
const adminController = require("../controllers/admin.controller");
const managementController = require("../controllers/admin-management.controller");

const router = express.Router();

router.use(requireLogin, requireRole("admin"));

// Venue GET APIs
router.get("/venues", adminController.getVenues);
router.get("/venues/:id", adminController.getVenueById);
// Admin event GET APIs
router.get("/events", adminController.getEvents);
router.get("/events/:id", adminController.getEventById);

router.post("/venues", adminController.createVenue);
router.post("/events", adminController.createEvent);

router.post("/events/:id/seats", adminController.addEventSeats);
router.patch("/events/:id/publish", adminController.publishEvent);

router.patch("/venues/:id", managementController.updateVenue);
router.patch("/events/:id", managementController.updateEvent);
router.patch("/events/:id/cancel", managementController.cancelEvent);
router.patch("/events/:id/seats/:seatId/block", managementController.blockSeat);
router.patch("/events/:id/seats/:seatId/unblock", managementController.unblockSeat);

router.get("/bookings", managementController.listBookings);
router.get("/bookings/:id", managementController.getBooking);
router.get("/events/:id/stats", managementController.getEventStats);
router.get("/tickets/stats", managementController.getTicketStats);
router.get("/users", managementController.listUsers);
router.patch("/users/:id/status", managementController.updateUserActivation);

module.exports = router;
