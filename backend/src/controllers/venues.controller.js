const { z } = require("zod");
const venuesRepository = require("../repositories/venues.repository");

const venueIdSchema = z.string().regex(/^[1-9]\d*$/);

const venueListQuerySchema = z.object({
  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  cursor: venueIdSchema.optional()
});

const getVenues = async (req, res, next) => {
  try {
    const validation = venueListQuerySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues
      });
    }

    const result = await venuesRepository.findVenues(
      validation.data
    );

    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const getVenueById = async (req, res, next) => {
  try {
    const validation = venueIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid venue ID"
      });
    }

    const venue = await venuesRepository.findVenueById(
      validation.data
    );

    if (!venue) {
      return res.status(404).json({
        success: false,
        message: "Venue not found"
      });
    }

    return res.status(200).json({
      success: true,
      data: venue
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getVenues,
  getVenueById
};