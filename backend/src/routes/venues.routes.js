const express = require("express");

const venuesController = require("../controllers/venues.controller");

const router = express.Router();

// Public venue APIs
router.get("/", venuesController.getVenues);
router.get("/:id", venuesController.getVenueById);

module.exports = router;