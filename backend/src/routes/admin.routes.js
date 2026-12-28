const express = require("express");
const { requireLogin, requireRole } = require("../middleware/auth.middleware");
const adminController = require("../controllers/admin.controller");

const router = express.Router();

router.use(requireLogin, requireRole("admin"));
router.post("/venues", adminController.createVenue);
router.post("/events", adminController.createEvent);

router.post(
  "/events/:id/seats",
  adminController.addEventSeats
);
router.patch("/events/:id/publish", adminController.publishEvent);

module.exports = router;