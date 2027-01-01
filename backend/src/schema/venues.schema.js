
const { z } = require("zod");

const venueIdSchema = z.string()
  .regex(/^[1-9]\d{0,18}$/, "Invalid venue ID")
  .refine(value => {
    try {
      return BigInt(value) <= 9223372036854775807n;
    } catch {
      return false;
    }
  }, "Venue ID is too large");

const getVenuesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  cursor: venueIdSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  sortBy: z.enum(["id", "name", "city", "capacity", "created_at"]).default("id"),
  sortOrder: z.enum(["asc", "desc"]).default("desc")
}).strict();

module.exports = { venueIdSchema, getVenuesQuerySchema };
