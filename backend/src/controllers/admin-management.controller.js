
const {
  idSchema, updateVenueSchema, updateEventSchema, listQuerySchema, activationSchema
} = require("../schema/admin-management.schema");
const repository = require("../repositories/admin-management.repository");

const sendError = (error, next, res) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ success: false, message: error.message });
  }
  return next(error);
};

const withId = async (req, res, next, action) => {
  const parsed = idSchema.safeParse(req.params.id);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid ID" });
  try {
    const data = await action(parsed.data);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return sendError(error, next, res);
  }
};

const updateVenue = (req, res, next) => {
  const parsed = updateVenueSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Validation failed", errors: parsed.error.issues });
  return withId(req, res, next, id => repository.updateVenue(id, parsed.data));
};

const updateEvent = (req, res, next) => {
  const parsed = updateEventSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Validation failed", errors: parsed.error.issues });
  return withId(req, res, next, id => repository.updateEvent(id, parsed.data));
};

const cancelEvent = (req, res, next) => withId(req, res, next, id => repository.cancelEvent(id));

const setSeat = async (req, res, next, blocked) => {
  const event = idSchema.safeParse(req.params.id);
  const seat = idSchema.safeParse(req.params.seatId);
  if (!event.success || !seat.success) return res.status(400).json({ success: false, message: "Invalid event or seat ID" });
  try {
    const data = await repository.setSeatBlocked({ eventId: event.data, seatId: seat.data, blocked });
    return res.status(200).json({ success: true, message: blocked ? "Seat blocked" : "Seat unblocked", data });
  } catch (error) { return sendError(error, next, res); }
};
const blockSeat = (req, res, next) => setSeat(req, res, next, true);
const unblockSeat = (req, res, next) => setSeat(req, res, next, false);

const listBookings = async (req, res, next) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid query parameters", errors: parsed.error.issues });
  try { return res.status(200).json({ success: true, data: await repository.listBookings(parsed.data) }); }
  catch (error) { next(error); }
};
const getBooking = (req, res, next) => withId(req, res, next, async id => {
  const booking = await repository.getBooking(id);
  if (!booking) throw Object.assign(new Error("Booking not found"), { statusCode: 404 });
  return booking;
});
const getEventStats = (req, res, next) => withId(req, res, next, async id => {
  const stats = await repository.getEventStats(id);
  if (!stats) throw Object.assign(new Error("Event not found"), { statusCode: 404 });
  return stats;
});
const getTicketStats = async (req, res, next) => {
  try { return res.status(200).json({ success: true, data: await repository.getTicketStats() }); }
  catch (error) { next(error); }
};
const listUsers = async (req, res, next) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid query parameters", errors: parsed.error.issues });
  try { return res.status(200).json({ success: true, data: await repository.listUsers(parsed.data) }); }
  catch (error) { next(error); }
};
const updateUserActivation = (req, res, next) => {
  const id = idSchema.safeParse(req.params.id);
  const body = activationSchema.safeParse(req.body);
  if (!id.success) return res.status(400).json({ success: false, message: "Invalid user ID" });
  if (!body.success) return res.status(400).json({ success: false, message: "is_active must be a boolean" });
  if (String(req.user.id) === id.data && body.data.is_active === false) {
    return res.status(409).json({ success: false, message: "You cannot deactivate your own account" });
  }
  return (async () => {
    try {
      const user = await repository.updateUserActivation({ userId: id.data, isActive: body.data.is_active });
      if (!user) return res.status(404).json({ success: false, message: "User not found" });
      if (String(req.user.id) === user.id && !user.is_active) {
        // Current request succeeds; subsequent requests will be denied by auth middleware.
      }
      return res.status(200).json({ success: true, data: user });
    } catch (error) { next(error); }
  })();
};

module.exports = {
  updateVenue, updateEvent, cancelEvent, blockSeat, unblockSeat,
  listBookings, getBooking, getEventStats, getTicketStats,
  listUsers, updateUserActivation
};
