
const { venueIdSchema, getVenuesQuerySchema } = require("../schema/venues.schema");
const venuesRepository = require("../repositories/venues.repository");

const getVenues = async (req, res, next) => {
  try {
    const validation = getVenuesQuerySchema.safeParse(req.query);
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
    const result = await venuesRepository.findVenues(filters);
    return res.status(200).json({
      success: true,
      data: result.venues,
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

const getVenueById = async (req, res, next) => {
  try {
    const validation = venueIdSchema.safeParse(req.params.id);
    if (!validation.success) {
      return res.status(400).json({ success: false, message: "Invalid venue ID" });
    }

    const venue = await venuesRepository.findVenueById(validation.data);
    if (!venue) {
      return res.status(404).json({ success: false, message: "Venue not found" });
    }

    return res.status(200).json({ success: true, data: venue });
  } catch (error) {
    next(error);
  }
};

module.exports = { getVenues, getVenueById };
