const express = require("express");
const { requireLogin, requireRole } = require("../middleware/auth.middleware");
const adminController = require("../controllers/admin.controller");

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

module.exports = router;
