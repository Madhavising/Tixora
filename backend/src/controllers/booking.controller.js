const {
  createBookingSchema,
  bigintIdSchema,
  bookingListQuerySchema
} = require("../schema/booking.schema");

const {
  reserveSeat,
  getMyBookings,
  getMyBookingById,
  confirmBooking,
  cancelBooking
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
      message: "Seat reserved successfully for 10 minutes. No payment is collected by this application.",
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


const confirmBookingController = async (req, res, next) => {
  try {
    const validation = bigintIdSchema.safeParse(req.params.id);
    if (!validation.success) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const result = await confirmBooking({
      bookingId: validation.data,
      userId: req.user.id
    });

    if (result.expired) {
      return res.status(409).json({ success: false, message: "Reservation expired. Please book the seat again." });
    }

    return res.status(200).json({
      success: true,
      message: result.alreadyConfirmed
        ? "Booking was already confirmed. No payment was collected."
        : "Booking confirmed without payment collection; tickets issued.",
      data: result
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

const cancelBookingController = async (req, res, next) => {
  try {
    const validation = bigintIdSchema.safeParse(req.params.id);
    if (!validation.success) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const result = await cancelBooking({
      bookingId: validation.data,
      userId: req.user.id
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyCancelled ? "Booking was already cancelled" : "Booking cancelled successfully",
      data: result
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

module.exports = {
  createBooking,
  getMyBookingsController,
  getMyBookingByIdController,
  confirmBookingController,
  cancelBookingController
};