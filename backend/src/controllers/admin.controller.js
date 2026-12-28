const {
  venueSchema,
  eventSchema,
  createSeatsSchema,
  eventIdSchema
} = require("../schema/admin.schema");

const adminRepository = require("../repositories/admin.repository");


const createVenue = async (req, res, next) => {
  const parsed = venueSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      errors: parsed.error.issues
    });
  }

  try {
    const venue = await adminRepository.createVenue(parsed.data);

    return res.status(201).json({
      success: true,
      data: venue
    });
  } catch (error) {
    next(error);
  }
};

const createEvent = async (req, res, next) => {
  const parsed = eventSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      errors: parsed.error.issues
    });
  }

  try {
    // Use the authenticated user's ID.
    const organizerId = req.user.id;

    const event = await adminRepository.createEvent(
      parsed.data,
      organizerId
    );

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Venue not found"
      });
    }

    return res.status(201).json({
      success: true,
      data: event
    });
  } catch (error) {
    next(error);
  }
};

const addEventSeats = async (req, res, next) => {
  try {
    const idResult = eventIdSchema.safeParse(
      req.params.id
    );

    if (!idResult.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
    }

    const validation = createSeatsSchema.safeParse(
      req.body
    );

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues
      });
    }

    const seats = await adminRepository.createEventSeats(
      idResult.data,
      validation.data.seats
    );

    return res.status(201).json({
      success: true,
      message: "Seats created successfully",
      count: seats.length,
      data: seats
    });

  } catch (error) {
    if (error.statusCode === 404 ||
        error.statusCode === 409) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Duplicate seat in this event"
      });
    }

    return next(error);
  }
};

const publishEvent = async (req, res, next) => {
  try {
    const validation = eventIdSchema.safeParse(
      req.params.id
    );

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
    }

    const event = await adminRepository.publishEventById(validation.data);

    return res.status(200).json({
      success: true,
      message: "Event published successfully",
      data: event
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
  createVenue,
  createEvent,
  addEventSeats,
  publishEvent
};