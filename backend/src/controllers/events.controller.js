
const { z } = require("zod");
const { getEventsQuerySchema, bigintIdSchema } = require("../schema/events.schema");
const eventsRepository = require("../repositories/events.repository");

const getEvents = async (req, res, next) => {
  try {
    const validation = getEventsQuerySchema.safeParse(req.query);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const filters = validation.data;
    const result = await eventsRepository.findPublishedEvents(filters);

    return res.status(200).json({
      success: true,
      data: result.events,
      pagination: {
        limit: filters.limit,
        hasMore: result.hasMore,
        nextCursor: result.nextCursor,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder
      }
    });
  } catch (error) {
    next(error);
  }
};

const getEventById = async (req, res, next) => {
  try {
    const validation = bigintIdSchema.safeParse(req.params.id);
    if (!validation.success) {
      return res.status(400).json({ success: false, message: "Invalid event ID" });
    }

    const event = await eventsRepository.findPublishedEventById(validation.data);
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    return res.status(200).json({ success: true, data: event });
  } catch (error) {
    next(error);
  }
};

const getEventSeats = async (req, res, next) => {
  try {
    const validation = bigintIdSchema.safeParse(req.params.id);
    if (!validation.success) {
      return res.status(400).json({ success: false, message: "Invalid event ID" });
    }

    const event = await eventsRepository.findPublishedEventById(validation.data);
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    const seats = await eventsRepository.findEventSeats(validation.data);
    return res.status(200).json({ success: true, data: seats });
  } catch (error) {
    next(error);
  }
};

module.exports = { getEvents, getEventById, getEventSeats };
