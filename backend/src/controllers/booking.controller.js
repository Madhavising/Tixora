const { createBookingSchema } = require("../schema/booking.schema");
const { reserveSeat } = require("../repositories/booking.repository");

const createBooking = async (req, res, next) => {
  try {
    const validation = createBookingSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues
      });
    }

    const booking = await reserveSeat({
      userId: req.user.id,
      eventId: validation.data.event_id,
      seatId: validation.data.seat_id
    });

    return res.status(201).json({
      success: true,
      message: "Seat reserved successfully",
      data: booking
    });
  } catch (error) {
    if (error.statusCode === 404 ||
        error.statusCode === 409) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    return next(error);
  }
};

module.exports = {
  createBooking
};