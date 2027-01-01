
const swaggerJsdoc = require("swagger-jsdoc");

module.exports = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Tixora API",
      version: "1.0.0",
      description: "Event discovery, seat reservations, booking confirmation and ticket validation. This application does not collect payments and does not integrate a payment provider."
    },
    servers: [{ url: "http://localhost:8080", description: "Local development" }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
      },
      schemas: {
        ApiSuccess: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            data: { type: "object", nullable: true }
          }
        },
        Error: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string" }
          }
        }
      }
    },
    tags: [
      { name: "Authentication" }, { name: "Events" }, { name: "Venues" },
      { name: "Bookings" }, { name: "Tickets" }, { name: "Admin" }
    ],
    paths: {
      "/api/v1/events": {
        get: {
          tags: ["Events"], summary: "List, search, filter and sort published events",
          parameters: [
            { in: "query", name: "search", schema: { type: "string" }, description: "Search title and description" },
            { in: "query", name: "category", schema: { type: "string" } },
            { in: "query", name: "city", schema: { type: "string" } },
            { in: "query", name: "dateFrom", schema: { type: "string", format: "date-time" } },
            { in: "query", name: "dateTo", schema: { type: "string", format: "date-time" } },
            { in: "query", name: "sortBy", schema: { type: "string", enum: ["id", "starts_at", "price", "title", "created_at"], default: "id" } },
            { in: "query", name: "sortOrder", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
            { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 50, default: 10 } },
            { in: "query", name: "cursor", schema: { type: "string" }, description: "ID cursor returned by the previous page" }
          ],
          responses: { "200": { description: "Published events and cursor pagination" }, "400": { description: "Invalid query" } }
        }
      },
      "/api/v1/events/{id}": {
        get: {
          tags: ["Events"], summary: "Get a published event",
          parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Event" }, "404": { description: "Event not found" } }
        }
      },
      "/api/v1/events/{id}/seats": {
        get: {
          tags: ["Events"], summary: "Get event seat availability",
          parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Seat availability" } }
        }
      },
      "/api/v1/venues": {
        get: {
          tags: ["Venues"], summary: "List, search, filter and sort venues",
          parameters: [
            { in: "query", name: "search", schema: { type: "string" } },
            { in: "query", name: "city", schema: { type: "string" } },
            { in: "query", name: "sortBy", schema: { type: "string", enum: ["id", "name", "city", "capacity", "created_at"] } },
            { in: "query", name: "sortOrder", schema: { type: "string", enum: ["asc", "desc"] } },
            { in: "query", name: "limit", schema: { type: "integer" } },
            { in: "query", name: "cursor", schema: { type: "string" } }
          ],
          responses: { "200": { description: "Venues and cursor pagination" } }
        }
      },
      "/api/v1/venues/{id}": {
        get: {
          tags: ["Venues"], summary: "Get venue details",
          parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Venue" }, "404": { description: "Venue not found" } }
        }
      },
      "/api/v1/bookings": {
        post: {
          tags: ["Bookings"], summary: "Reserve one available seat for ten minutes",
          security: [{ bearerAuth: [] }],
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["event_id", "seat_id"], properties: { event_id: { type: "string" }, seat_id: { type: "string" } } } } } },
          responses: { "201": { description: "Pending seat reservation" }, "409": { description: "Seat unavailable" } }
        }
      },
      "/api/v1/bookings/me": {
        get: { tags: ["Bookings"], summary: "Get the authenticated user's bookings", security: [{ bearerAuth: [] }], responses: { "200": { description: "Booking history" } } }
      },
      "/api/v1/bookings/{id}": {
        get: { tags: ["Bookings"], summary: "Get one booking owned by the authenticated user", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Booking details" }, "404": { description: "Booking not found" } } }
      },
      "/api/v1/bookings/{id}/confirm": {
        post: { tags: ["Bookings"], summary: "Confirm an active reservation and issue tickets; no payment is collected", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Confirmed booking and issued ticket QR tokens" }, "409": { description: "Reservation expired or unavailable" } } }
      },
      "/api/v1/bookings/{id}/cancel": {
        post: { tags: ["Bookings"], summary: "Cancel a pending or confirmed booking and revoke its tickets", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Booking cancelled" }, "409": { description: "Booking cannot be cancelled" } } }
      },
      "/api/v1/tickets/me": {
        get: { tags: ["Tickets"], summary: "List the authenticated user's tickets", security: [{ bearerAuth: [] }], responses: { "200": { description: "Tickets" } } }
      },
      "/api/v1/tickets/{id}": {
        get: { tags: ["Tickets"], summary: "Get one ticket owned by the authenticated user", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Ticket" }, "404": { description: "Ticket not found" } } }
      },
      "/api/v1/admin/venues/{id}": {
        patch: { tags: ["Admin"], summary: "Update venue details", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } }, responses: { "200": { description: "Updated venue" } } }
      },
      "/api/v1/admin/events/{id}": {
        patch: { tags: ["Admin"], summary: "Update event details", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } }, responses: { "200": { description: "Updated event" } } }
      },
      "/api/v1/admin/events/{id}/cancel": {
        patch: { tags: ["Admin"], summary: "Safely cancel an event and revoke its tickets", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Event cancelled" } } }
      },
      "/api/v1/admin/events/{id}/seats/{seatId}/block": {
        patch: { tags: ["Admin"], summary: "Block an unreserved seat", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }, { in: "path", name: "seatId", required: true, schema: { type: "string" } }], responses: { "200": { description: "Seat blocked" }, "409": { description: "Seat has an active reservation" } } }
      },
      "/api/v1/admin/events/{id}/seats/{seatId}/unblock": {
        patch: { tags: ["Admin"], summary: "Unblock an unreserved seat", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }, { in: "path", name: "seatId", required: true, schema: { type: "string" } }], responses: { "200": { description: "Seat unblocked" } } }
      },
      "/api/v1/admin/bookings": {
        get: { tags: ["Admin"], summary: "List all customer bookings", security: [{ bearerAuth: [] }], responses: { "200": { description: "Bookings" } } }
      },
      "/api/v1/admin/bookings/{id}": {
        get: { tags: ["Admin"], summary: "Get one customer booking", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Booking" } } }
      },
      "/api/v1/admin/events/{id}/stats": {
        get: { tags: ["Admin"], summary: "Get event booking and ticket statistics", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Event statistics" } } }
      },
      "/api/v1/admin/tickets/stats": {
        get: { tags: ["Admin"], summary: "Get ticket and check-in statistics", security: [{ bearerAuth: [] }], responses: { "200": { description: "Ticket statistics" } } }
      },
      "/api/v1/admin/users": {
        get: { tags: ["Admin"], summary: "List user accounts", security: [{ bearerAuth: [] }], responses: { "200": { description: "Users" } } }
      },
      "/api/v1/admin/users/{id}/status": {
        patch: { tags: ["Admin"], summary: "Activate or deactivate a user account", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["is_active"], properties: { is_active: { type: "boolean" } } } } } }, responses: { "200": { description: "Account status updated" }, "409": { description: "Cannot deactivate the last active admin" } } }
      },
      "/api/v1/admin/tickets/verify": {
        post: { tags: ["Tickets"], summary: "Verify ticket QR token", security: [{ bearerAuth: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["qr_code"], properties: { qr_code: { type: "string" } } } } } }, responses: { "200": { description: "Ticket validity result" } } }
      },
      "/api/v1/admin/tickets/{id}/check-in": {
        post: { tags: ["Tickets"], summary: "Check in a valid ticket", security: [{ bearerAuth: [] }], parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }], responses: { "200": { description: "Ticket checked in" }, "409": { description: "Invalid, revoked or already checked-in ticket" } } }
      }
    }
  },
  apis: []
});
