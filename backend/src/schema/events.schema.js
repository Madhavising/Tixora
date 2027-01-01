
const { z } = require("zod");

const bigintIdSchema = z.string()
  .regex(/^[1-9]\d{0,18}$/, "Invalid ID")
  .refine(value => {
    try {
      return BigInt(value) <= 9223372036854775807n;
    } catch {
      return false;
    }
  }, "ID is too large");

const getEventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  cursor: bigintIdSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  dateFrom: z.string().datetime({ offset: true }).optional(),
  dateTo: z.string().datetime({ offset: true }).optional(),
  sortBy: z.enum(["id", "starts_at", "price", "title", "created_at"]).default("id"),
  sortOrder: z.enum(["asc", "desc"]).default("desc")
}).strict().refine(
  data => !data.dateFrom || !data.dateTo ||
    Date.parse(data.dateFrom) <= Date.parse(data.dateTo),
  { message: "dateFrom must be before or equal to dateTo", path: ["dateTo"] }
);

module.exports = { bigintIdSchema, getEventsQuerySchema };
