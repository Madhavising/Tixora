
const { z } = require("zod");

const idSchema = z.string()
  .regex(/^[1-9]\d{0,18}$/, "Invalid ID")
  .refine(value => {
    try {
      return BigInt(value) <= 9223372036854775807n;
    } catch {
      return false;
    }
  }, "ID is too large");

const updateVenueSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  address: z.string().trim().min(1).max(300).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  state: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().min(1).max(100).optional(),
  postal_code: z.string().trim().max(20).nullable().optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  capacity: z.number().int().positive().max(2147483647).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional()
}).strict().refine(data => Object.keys(data).length > 0, "At least one field is required");

const updateEventSchema = z.object({
  venue_id: idSchema.optional(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10000).nullable().optional(),
  category: z.string().trim().max(100).nullable().optional(),
  banner_url: z.string().url().max(2000).nullable().optional(),
  starts_at: z.string().datetime({ offset: true }).optional(),
  ends_at: z.string().datetime({ offset: true }).optional(),
  sales_start_at: z.string().datetime({ offset: true }).nullable().optional(),
  sales_end_at: z.string().datetime({ offset: true }).nullable().optional(),
  price: z.number().min(0).max(9999999999.99).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional()
}).strict()
  .refine(data => Object.keys(data).length > 0, "At least one field is required")
  .refine(data => !data.starts_at || !data.ends_at ||
    Date.parse(data.ends_at) > Date.parse(data.starts_at),
    { message: "End time must be after start time", path: ["ends_at"] })
  .refine(data => !data.sales_start_at || !data.sales_end_at ||
    Date.parse(data.sales_end_at) > Date.parse(data.sales_start_at),
    { message: "Sales end must be after sales start", path: ["sales_end_at"] });

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: idSchema.optional()
});

const activationSchema = z.object({ is_active: z.boolean() }).strict();

module.exports = {
  idSchema,
  updateVenueSchema,
  updateEventSchema,
  listQuerySchema,
  activationSchema
};
