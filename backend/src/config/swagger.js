
const swaggerJsdoc = require("swagger-jsdoc");

module.exports = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Tixora API",
      version: "1.0.0",
      description: "Event discovery, seat reservations, bookings and ticket validation. No third-party payment processing is implemented."
    },
    servers: [
      { url: "http://localhost:8080", description: "Local development" }
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
      }
    },
    tags: [
      { name: "Events" }, { name: "Venues" }, { name: "Authentication" },
      { name: "Bookings" }, { name: "Tickets" }, { name: "Admin" }
    ]
  },
  apis: ["./src/routes/*.js"]
});
