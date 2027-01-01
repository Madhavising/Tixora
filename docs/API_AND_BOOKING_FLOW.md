# Tixora API and booking flow

## Payment scope

Tixora does not collect money and does not integrate Razorpay, Stripe, or another payment provider. The orders.amount and order_items.price fields retain event and seat price information only. They do not prove that a customer paid.

The implemented demo flow is:

1. Browse published events and venue details.
2. Select an available seat.
3. Create a pending reservation with a 10-minute expiry.
4. Confirm the active reservation.
5. Issue one unique random QR token for each reserved seat.
6. The customer views their ticket; an administrator verifies and checks it in.

## API documentation

Run the backend and open http://localhost:8080/api/docs.

## Public discovery

- GET /api/v1/events: search, category, city, dateFrom, dateTo, sortBy, sortOrder, limit, cursor.
- GET /api/v1/events/:id
- GET /api/v1/events/:id/seats
- GET /api/v1/venues: search, city, sortBy, sortOrder, limit, cursor.
- GET /api/v1/venues/:id

Sort values are allowlisted by Zod. Cursor pagination uses the final row's ID and must be repeated with the same filters and sorting settings.

## Booking and tickets

- POST /api/v1/bookings — body: { "event_id": "1", "seat_id": "2" }
- GET /api/v1/bookings/me
- GET /api/v1/bookings/:id
- POST /api/v1/bookings/:id/confirm
- POST /api/v1/bookings/:id/cancel
- GET /api/v1/tickets/me
- GET /api/v1/tickets/:id
- POST /api/v1/admin/tickets/verify — body: { "qr_code": "<opaque token>" }
- POST /api/v1/admin/tickets/:id/check-in

Confirmation is transactional and idempotent. Expired bookings cannot be confirmed. Cancellation releases the seat and revokes issued tickets. Ticket check-in is a one-time transaction and checks the event window.

## Admin operations

- PATCH /api/v1/admin/venues/:id
- PATCH /api/v1/admin/events/:id
- PATCH /api/v1/admin/events/:id/cancel
- PATCH /api/v1/admin/events/:id/seats/:seatId/block
- PATCH /api/v1/admin/events/:id/seats/:seatId/unblock
- GET /api/v1/admin/bookings
- GET /api/v1/admin/bookings/:id
- GET /api/v1/admin/events/:id/stats
- GET /api/v1/admin/tickets/stats
- GET /api/v1/admin/users
- PATCH /api/v1/admin/users/:id/status — body: { "is_active": false }

All admin routes require a current active admin account.

## Existing database upgrade

The backend runs SQL files under src/config/migrations on startup and records each applied filename in schema_migrations. Migration 002_booking_confirmation_tickets.sql adds the confirmed order status and ticket revocation timestamp. For an existing database, take a backup before starting the updated backend for the first time.

## Test commands

From backend:

- npm test
- npm run dev

The test files include schema validation and mocked repository-query checks. Database-backed concurrency and end-to-end tests must also be run against a dedicated test database before production deployment.
