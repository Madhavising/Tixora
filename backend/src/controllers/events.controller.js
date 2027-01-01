
const { z } = require("zod");
const {
    getEventsQuerySchema
} = require("../schema/events.schema");

const eventsRepository = require("../repositories/events.repository");

// const getEventsQuerySchema = z.object({
//     limit: z.coerce.number()
//         .int()
//         .min(1)
//         .max(50)
//         .default(10),

//     cursor: z.string()
//         .regex(/^[1-9]\d*$/)
//         .optional()
// });

// const getEvents = async (req, res, next) => {
//     try {
//         // 1. Validate incoming query parameters.
//         const validation = getEventsQuerySchema.safeParse(req.query);

//         if (!validation.success) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Invalid query parameters",
//                 errors: validation.error.issues.map(issue => ({
//                     field: issue.path.join("."),
//                     message: issue.message
//                 }))
//             });
//         }

//         // 2. Get validated values.
//         const { limit, cursor } = validation.data;

//         // 3. Ask repository to fetch published events.
//         const result = await eventsRepository.findPublishedEvents({
//             limit,
//             cursor
//         });

//         // 4. Return HTTP response.
//         return res.status(200).json({
//             success: true,
//             data: result.events,
//             pagination: {
//                 limit,
//                 hasMore: result.hasMore,
//                 nextCursor: result.nextCursor
//             }
//         });

//     } catch (error) {
//         next(error);
//     }
// };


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

        // Pass every filter, not just limit and cursor.
        const filters = validation.data;

        const result = await eventsRepository.findPublishedEvents(filters);

        return res.status(200).json({
            success: true,
            data: result.events,
            pagination: {
                limit: filters.limit,
                hasMore: result.hasMore,
                nextCursor: result.nextCursor
            }
        });

    } catch (error) {
        next(error);
    }
};

const eventIdSchema = z.string()
    .regex(/^[1-9]\d{0,18}$/)
    .refine(
        value => BigInt(value) <= 9223372036854775807n,
        "Event ID is too large"
    );

const getEventById = async (req, res, next) => {
    try {
        const validation = eventIdSchema.safeParse(req.params.id);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid event ID"
            });
        }

        const event = await eventsRepository
            .findPublishedEventById(validation.data);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: event
        });
    } catch (error) {
        next(error);
    }
};

const getEventSeats = async (req, res, next) => {
    try {
        const validation = eventIdSchema.safeParse(req.params.id);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid event ID"
            });
        }

        const event = await eventsRepository
            .findPublishedEventById(validation.data);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        const seats = await eventsRepository
            .findEventSeats(validation.data);

        return res.status(200).json({
            success: true,
            data: seats
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getEvents,
    getEventById,
    getEventSeats
};
