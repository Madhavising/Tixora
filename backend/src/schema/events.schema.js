const { z } = require("zod");

// Validate PostgreSQL BIGINT IDs.
const bigintIdSchema = z.string()
    .regex(/^[1-9]\d{0,18}$/, "Invalid ID")
    .refine(
        value => BigInt(value) <= 9223372036854775807n,
        "ID is too large"
    );

// Validate public event listing filters.
const getEventsQuerySchema = z.object({

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(10),

    cursor: bigintIdSchema.optional(),

    search: z.string()
        .trim()
        .min(1)
        .max(100)
        .optional(),

    category: z.string()
        .trim()
        .min(1)
        .max(100)
        .optional(),

    city: z.string()
        .trim()
        .min(1)
        .max(100)
        .optional(),

    dateFrom: z.string()
        .datetime({ offset: true })
        .optional(),

    dateTo: z.string()
        .datetime({ offset: true })
        .optional(),

}).refine(
    data => {
        if (!data.dateFrom || !data.dateTo) {
            return true;
        }

        return Date.parse(data.dateFrom) <= Date.parse(data.dateTo);
    },
    {
        message: "dateFrom must be before or equal to dateTo",
        path: ["dateTo"]
    }
);

module.exports = {
    bigintIdSchema,
    getEventsQuerySchema
};