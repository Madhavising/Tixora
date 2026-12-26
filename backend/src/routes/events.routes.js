
const express = require("express");

const eventsController = require("../controllers/events.controller");

const router = express.Router();

router.get("/", eventsController.getEvents);
router.get("/:id/seats", eventsController.getEventSeats);
router.get("/:id", eventsController.getEventById);

module.exports = router;
