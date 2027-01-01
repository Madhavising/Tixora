
const test = require("node:test");
const assert = require("node:assert/strict");

const { getEventsQuerySchema } = require("../src/schema/events.schema");
const { getVenuesQuerySchema } = require("../src/schema/venues.schema");
const {
  idSchema,
  updateVenueSchema,
  updateEventSchema,
  activationSchema
} = require("../src/schema/admin-management.schema");
const { createBookingSchema, bookingListQuerySchema } = require("../src/schema/booking.schema");
const { verifyTicketSchema } = require("../src/schema/ticket.schema");

test("event query accepts combined filters and sort", () => {
  const result = getEventsQuerySchema.safeParse({
    search: "Indie",
    category: "Music",
    city: "Noida",
    dateFrom: "2027-01-01T00:00:00Z",
    dateTo: "2027-12-31T23:59:59Z",
    sortBy: "starts_at",
    sortOrder: "asc",
    limit: "5"
  });
  assert.equal(result.success, true);
  assert.equal(result.data.limit, 5);
  assert.equal(result.data.sortBy, "starts_at");
});

test("event query rejects invalid date range", () => {
  const result = getEventsQuerySchema.safeParse({
    dateFrom: "2027-12-31T00:00:00Z",
    dateTo: "2027-01-01T00:00:00Z"
  });
  assert.equal(result.success, false);
});

test("event cursor rejects malformed IDs without throwing", () => {
  assert.equal(getEventsQuerySchema.safeParse({ cursor: "not-an-id" }).success, false);
});

test("venue ID rejects malformed values without throwing", () => {
  assert.equal(getVenuesQuerySchema.safeParse({ cursor: "not-an-id" }).success, false);
});

test("event query rejects unsafe sort fields", () => {
  const result = getEventsQuerySchema.safeParse({ sortBy: "title; DROP TABLE events" });
  assert.equal(result.success, false);
});

test("venue query accepts search, city, and pagination", () => {
  const result = getVenuesQuerySchema.safeParse({
    search: "Arena", city: "Noida", limit: "10", sortBy: "city", sortOrder: "asc"
  });
  assert.equal(result.success, true);
  assert.equal(result.data.limit, 10);
});

test("venue query rejects invalid sort fields", () => {
  assert.equal(getVenuesQuerySchema.safeParse({ sortBy: "password" }).success, false);
});

test("BIGINT validator rejects values outside PostgreSQL BIGINT", () => {
  assert.equal(idSchema.safeParse("9223372036854775808").success, false);
  assert.equal(idSchema.safeParse("not-an-id").success, false);
  assert.equal(idSchema.safeParse("42").success, true);
});

test("venue update requires at least one valid field", () => {
  assert.equal(updateVenueSchema.safeParse({}).success, false);
  assert.equal(updateVenueSchema.safeParse({ city: "Bhopal" }).success, true);
});

test("event update rejects an end before its start", () => {
  assert.equal(updateEventSchema.safeParse({
    starts_at: "2027-02-20T12:00:00Z",
    ends_at: "2027-02-20T11:00:00Z"
  }).success, false);
});

test("booking schema validates event and seat IDs", () => {
  assert.equal(createBookingSchema.safeParse({ event_id: "1", seat_id: "2" }).success, true);
  assert.equal(createBookingSchema.safeParse({ event_id: "1", seat_id: "0" }).success, false);
});

test("booking pagination defaults limit", () => {
  const parsed = bookingListQuerySchema.safeParse({});
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.limit, 20);
});

test("ticket verification requires an opaque QR token", () => {
  assert.equal(verifyTicketSchema.safeParse({ qr_code: "a".repeat(32) }).success, true);
  assert.equal(verifyTicketSchema.safeParse({ qr_code: "short" }).success, false);
});

test("user activation only accepts boolean values", () => {
  assert.equal(activationSchema.safeParse({ is_active: false }).success, true);
  assert.equal(activationSchema.safeParse({ is_active: "false" }).success, false);
});
