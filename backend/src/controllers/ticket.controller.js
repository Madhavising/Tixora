
const { bigintIdSchema, verifyTicketSchema } = require("../schema/ticket.schema");
const repository = require("../repositories/ticket.repository");

const getMyTickets = async (req, res, next) => {
  try {
    const tickets = await repository.getMyTickets(req.user.id);
    return res.status(200).json({ success: true, data: tickets });
  } catch (error) { next(error); }
};

const getMyTicketById = async (req, res, next) => {
  const parsed = bigintIdSchema.safeParse(req.params.id);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid ticket ID" });
  try {
    const ticket = await repository.getMyTicketById({ ticketId: parsed.data, userId: req.user.id });
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    return res.status(200).json({ success: true, data: ticket });
  } catch (error) { next(error); }
};

const verifyTicket = async (req, res, next) => {
  const parsed = verifyTicketSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid QR code", errors: parsed.error.issues });
  try {
    const result = await repository.verifyTicket(parsed.data.qr_code);
    return res.status(200).json({ success: true, data: result });
  } catch (error) { next(error); }
};

const checkInTicket = async (req, res, next) => {
  const parsed = bigintIdSchema.safeParse(req.params.id);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid ticket ID" });
  try {
    const ticket = await repository.checkInTicket(parsed.data);
    return res.status(200).json({ success: true, message: "Ticket checked in successfully", data: ticket });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    next(error);
  }
};

module.exports = { getMyTickets, getMyTicketById, verifyTicket, checkInTicket };
