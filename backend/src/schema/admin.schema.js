const { z } = require("zod");

const venueSchema = z.object({
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(300),
  city: z.string().trim().min(1).max(100),
  country: z.string().trim().min(1).max(100),
  capacity: z.number().int().positive().max(2147483647)
});

const venueIdSchema = z.string().refine(
  value =>
    /^[1-9]\d{0,18}$/.test(value) &&
    BigInt(value) <= 9223372036854775807n,
  { message: "Invalid venue ID" }
);

const venueListQuerySchema = z.object({
  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  cursor: venueIdSchema.optional()
});

const eventSchema = z.object({
  venue_id: venueIdSchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().optional(),
  category: z.string().trim().max(100).optional(),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }),
  price: z.number().min(0).max(9999999999.99),
  currency: z.string().regex(/^[A-Z]{3}$/).default("INR")
}).refine(
  event => Date.parse(event.ends_at) > Date.parse(event.starts_at),
  {
    message: "End time must be after start time",
    path: ["ends_at"]
  }
);

const eventIdSchema = z.string()
  .regex(/^[1-9]\d{0,18}$/, "Invalid event ID")
  .refine(
    (id) => {
      try {
        return BigInt(id) <= 9223372036854775807n;
      } catch {
        return false;
      }
    },
    "Invalid event ID"
  );
const eventListQuerySchema = z.object({
  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  cursor: eventIdSchema.optional()
});


const seatSchema = z.object({
  section: z.string()
    .trim()
    .min(1)
    .max(50),

  row_label: z.string()
    .trim()
    .min(1)
    .max(20),

  seat_number: z.string()
    .trim()
    .min(1)
    .max(20),

  seat_type: z.enum([
    "standard",
    "premium",
    "vip"
  ]).default("standard"),

  price: z.number()
    .min(0)
    .max(9999999999.99)
    .refine(
      (value) => Number(value.toFixed(2)) === value,
      "Price must have at most 2 decimal places"
    )
});

const createSeatsSchema = z.object({
  seats: z.array(seatSchema)
    .min(1, "At least one seat is required")
    .max(500, "Maximum 500 seats per request")
});

module.exports = {
  venueSchema,
  venueIdSchema,
  venueListQuerySchema,
  eventSchema,
  eventIdSchema,
  eventListQuerySchema,
  seatSchema,
  createSeatsSchema
};