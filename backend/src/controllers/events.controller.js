
const { z } = require("zod");

const eventsRepository = require("../repositories/events.repository");

const getEventsQuerySchema = z.object({
    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(10),

    cursor: z.string()
        .regex(/^[1-9]\d*$/)
        .optional()
});

const getEvents = async (req, res, next) => {
    try {
        // 1. Validate incoming query parameters.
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

        // 2. Get validated values.
        const { limit, cursor } = validation.data;

        // 3. Ask repository to fetch published events.
        const result = await eventsRepository.findPublishedEvents({
            limit,
            cursor
        });

        // 4. Return HTTP response.
        return res.status(200).json({
            success: true,
            data: result.events,
            pagination: {
                limit,
                hasMore: result.hasMore,
                nextCursor: result.nextCursor
            }
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    getEvents
};
