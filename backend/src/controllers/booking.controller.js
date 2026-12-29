const {
  createBookingSchema,
  bigintIdSchema,
  bookingListQuerySchema
} = require("../schema/booking.schema");

const {
  reserveSeat,
  getMyBookings,
  getMyBookingById
} = require("../repositories/booking.repository");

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

const getMyBookingsController = async (req, res, next) => {
  try {
    const validation = bookingListQuerySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues
      });
    }

    const result = await getMyBookings({
      userId: req.user.id,
      ...validation.data
    });

    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    return next(error);
  }
};

const getMyBookingByIdController = async (req, res, next) => {
  try {
    const validation = bigintIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const booking = await getMyBookingById({
      bookingId: validation.data,
      userId: req.user.id
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    return res.status(200).json({
      success: true,
      data: booking
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createBooking,
  getMyBookingsController,
  getMyBookingByIdController
};