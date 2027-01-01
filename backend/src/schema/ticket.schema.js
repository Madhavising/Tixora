
const { z } = require("zod");
const { bigintIdSchema } = require("./booking.schema");

const verifyTicketSchema = z.object({
  qr_code: z.string().min(32).max(255)
}).strict();

module.exports = { verifyTicketSchema, bigintIdSchema };
