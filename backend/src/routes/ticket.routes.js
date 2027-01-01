
const express = require("express");
const { requireLogin, requireRole } = require("../middleware/auth.middleware");
const controller = require("../controllers/ticket.controller");

const router = express.Router();
router.use(requireLogin);
router.get("/me", controller.getMyTickets);
router.get("/:id", controller.getMyTicketById);

const adminRouter = express.Router();
adminRouter.use(requireLogin, requireRole("admin"));
adminRouter.post("/verify", controller.verifyTicket);
adminRouter.post("/:id/check-in", controller.checkInTicket);

module.exports = { router, adminRouter };
