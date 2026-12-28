import { z } from "zod";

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

export const createBookingSchema = z.object({
  event_id: bigintIdSchema,
  seat_id: bigintIdSchema
});