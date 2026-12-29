const { z } = require("zod");

const bigintIdSchema = z.string()
  .regex(/^[1-9]\d{0,18}$/, "Invalid ID")
  .refine(
    (value) => {
      try {
        return BigInt(value) <= 9223372036854775807n;
      } catch {
        return false;
      }
    },
    "Invalid ID"
  );

const createBookingSchema = z.object({
  event_id: bigintIdSchema,
  seat_id: bigintIdSchema
});

const bookingListQuerySchema = z.object({
  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  cursor: bigintIdSchema.optional()
});

module.exports = {
  bigintIdSchema,
  createBookingSchema,
  bookingListQuerySchema
};