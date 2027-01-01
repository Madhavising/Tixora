const pool = require("../config/database");

const bookingError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const reserveSeat = async ({
  userId,
  eventId,
  seatId
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Check event status and sales window.
    const eventResult = await client.query(
      `SELECT id, currency,
              status = 'published'
              AND starts_at > NOW()
              AND (sales_start_at IS NULL
                   OR sales_start_at <= NOW())
              AND (sales_end_at IS NULL
                   OR sales_end_at > NOW())
              AS can_book
       FROM events
       WHERE id = $1
       FOR SHARE`,
      [eventId]
    );

    if (eventResult.rowCount === 0) {
      throw bookingError(404, "Event not found");
    }

    const event = eventResult.rows[0];

    if (!event.can_book) {
      throw bookingError(409, "Event is not open for booking");
    }

    // 2. Lock the seat until the transaction ends.
    const seatResult = await client.query(
      `SELECT id, price, is_blocked
       FROM seats
       WHERE id = $1 AND event_id = $2
       FOR UPDATE`,
      [seatId, eventId]
    );

    if (seatResult.rowCount === 0) {
      throw bookingError(404, "Seat not found for this event");
    }

    const seat = seatResult.rows[0];

    if (seat.is_blocked) {
      throw bookingError(409, "Seat is blocked");
    }

    // 3. Release an expired reservation for this seat immediately.
    // The seat row is already locked, so another reservation cannot race this cleanup.
    await client.query(
      `WITH expired_orders AS (
         UPDATE orders o
         SET status = 'expired', updated_at = NOW()
         WHERE o.status = 'pending'
           AND o.expires_at <= NOW()
           AND o.id IN (
             SELECT oi.order_id
             FROM order_items oi
             WHERE oi.seat_id = $1
               AND oi.reservation_status = 'reserved'
           )
         RETURNING o.id
       )
       UPDATE order_items
       SET reservation_status = 'released', updated_at = NOW()
       WHERE order_id IN (SELECT id FROM expired_orders)
         AND reservation_status = 'reserved'`,
      [seatId]
    );

    // 4. Check for an active reservation.
    const existing = await client.query(
      `SELECT id
       FROM order_items
       WHERE seat_id = $1
         AND reservation_status IN ('reserved', 'confirmed')
       LIMIT 1`,
      [seatId]
    );

    if (existing.rowCount > 0) {
      throw bookingError(409, "Seat is already reserved");
    }

    // 4. Create a pending order using the database price.
    const orderResult = await client.query(
      `INSERT INTO orders (
         user_id, subtotal_amount, amount,
         currency, expires_at
       )
       VALUES ($1, $2, $2, $3,
               NOW() + INTERVAL '10 minutes')
       RETURNING *`,
      [userId, seat.price, event.currency]
    );

    const order = orderResult.rows[0];

    // 5. Reserve the seat.
    const itemResult = await client.query(
      `INSERT INTO order_items (
         order_id, event_id, seat_id,
         price, reservation_status
       )
       VALUES ($1, $2, $3, $4, 'reserved')
       RETURNING *`,
      [order.id, eventId, seatId, seat.price]
    );

    await client.query("COMMIT");

    return {
      order,
      item: itemResult.rows[0]
    };
  } catch (error) {
    await client.query("ROLLBACK");

    if (
      error.code === "23505" &&
      error.constraint ===
        "order_items_one_active_booking_per_seat"
    ) {
      throw bookingError(409, "Seat is already reserved");
    }

    throw error;
  } finally {
    client.release();
  }
};

const getMyBookings = async ({ userId, limit, cursor }) => {
  const result = await pool.query(
    `SELECT
       o.id::text AS id,
       o.status,
       o.subtotal_amount::text AS subtotal_amount,
       o.discount_amount::text AS discount_amount,
       o.tax_amount::text AS tax_amount,
       o.amount::text AS amount,
       o.currency,
       o.expires_at,
       o.paid_at,
       o.cancelled_at,
       o.created_at,
       o.updated_at,

       COALESCE(
         (
           SELECT jsonb_agg(
             jsonb_build_object(
               'id', oi.id::text,
               'event_id', e.id::text,
               'event_title', e.title,
               'starts_at', e.starts_at,
               'venue_name', v.name,
               'venue_city', v.city,
               'section', s.section,
               'row_label', s.row_label,
               'seat_number', s.seat_number,
               'seat_type', s.seat_type,
               'price', oi.price::text,
               'reservation_status', oi.reservation_status
             )
             ORDER BY oi.id
           )
           FROM order_items oi
           INNER JOIN events e ON e.id = oi.event_id
           INNER JOIN venues v ON v.id = e.venue_id
           INNER JOIN seats s ON s.id = oi.seat_id
           WHERE oi.order_id = o.id
         ),
         '[]'::jsonb
       ) AS items

     FROM orders o
     WHERE o.user_id = $1
       AND ($2::bigint IS NULL OR o.id < $2::bigint)
     ORDER BY o.id DESC
     LIMIT $3`,
    [userId, cursor || null, limit + 1]
  );

  const hasMore = result.rows.length > limit;
  const bookings = result.rows.slice(0, limit);

  return {
    bookings,
    pagination: {
      limit,
      hasMore,
      nextCursor: hasMore
        ? bookings[bookings.length - 1].id
        : null
    }
  };
};

const getMyBookingById = async ({ bookingId, userId }) => {
  const result = await pool.query(
    `SELECT
       o.id::text AS id,
       o.status,
       o.subtotal_amount::text AS subtotal_amount,
       o.discount_amount::text AS discount_amount,
       o.tax_amount::text AS tax_amount,
       o.amount::text AS amount,
       o.currency,
       o.expires_at,
       o.paid_at,
       o.cancelled_at,
       o.created_at,
       o.updated_at,

       COALESCE(
         (
           SELECT jsonb_agg(
             jsonb_build_object(
               'id', oi.id::text,
               'event_id', e.id::text,
               'event_title', e.title,
               'starts_at', e.starts_at,
               'ends_at', e.ends_at,
               'venue_name', v.name,
               'venue_address', v.address,
               'venue_city', v.city,
               'venue_country', v.country,
               'section', s.section,
               'row_label', s.row_label,
               'seat_number', s.seat_number,
               'seat_type', s.seat_type,
               'price', oi.price::text,
               'reservation_status', oi.reservation_status
             )
             ORDER BY oi.id
           )
           FROM order_items oi
           INNER JOIN events e ON e.id = oi.event_id
           INNER JOIN venues v ON v.id = e.venue_id
           INNER JOIN seats s ON s.id = oi.seat_id
           WHERE oi.order_id = o.id
         ),
         '[]'::jsonb
       ) AS items

     FROM orders o
     WHERE o.id = $1::bigint
       AND o.user_id = $2::bigint`,
    [bookingId, userId]
  );

  return result.rows[0] || null;
};


const confirmBooking = async ({ bookingId, userId }) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Lock event rows before the order row. Admin event cancellation uses
    // the same lock order, reducing the chance of deadlocks under concurrency.
    await client.query(
      `SELECT e.id
       FROM events e
       WHERE e.id IN (
         SELECT DISTINCT oi.event_id
         FROM order_items oi
         WHERE oi.order_id = $1::bigint
       )
       ORDER BY e.id
       FOR SHARE OF e`,
      [bookingId]
    );

    const orderResult = await client.query(
      `SELECT id, status, expires_at, (expires_at IS NOT NULL AND expires_at <= NOW()) AS is_expired
       FROM orders
       WHERE id = $1::bigint AND user_id = $2::bigint
       FOR UPDATE`,
      [bookingId, userId]
    );
    if (!orderResult.rowCount) throw bookingError(404, "Booking not found");
    const order = orderResult.rows[0];

    // Confirmation is idempotent: retrying returns the same issued tickets.
    if (order.status === "confirmed") {
      const existingTickets = await client.query(
        `SELECT t.id::text AS id, t.qr_code, t.issued_at,
                oi.id::text AS order_item_id
         FROM tickets t
         INNER JOIN order_items oi ON oi.id = t.order_item_id
         WHERE oi.order_id = $1::bigint AND t.revoked_at IS NULL
         ORDER BY t.id`,
        [bookingId]
      );
      await client.query("COMMIT");
      return { status: "confirmed", alreadyConfirmed: true, tickets: existingTickets.rows };
    }

    if (order.status !== "pending") {
      throw bookingError(409, "Only pending bookings can be confirmed");
    }

    if (order.is_expired) {
      await client.query(
        "UPDATE order_items SET reservation_status = 'released', updated_at = NOW() WHERE order_id = $1::bigint AND reservation_status = 'reserved'",
        [bookingId]
      );
      await client.query(
        "UPDATE orders SET status = 'expired', updated_at = NOW() WHERE id = $1::bigint",
        [bookingId]
      );
      await client.query("COMMIT");
      return { expired: true };
    }

    const itemsResult = await client.query(
      `SELECT oi.id, oi.seat_id, oi.event_id, s.is_blocked,
              e.status AS event_status, e.starts_at,
              (e.starts_at <= NOW()) AS event_has_started,
              (e.sales_start_at IS NULL OR e.sales_start_at <= NOW()) AS sales_started,
              (e.sales_end_at IS NULL OR e.sales_end_at > NOW()) AS sales_open
       FROM order_items oi
       INNER JOIN seats s ON s.id = oi.seat_id
       INNER JOIN events e ON e.id = oi.event_id
       WHERE oi.order_id = $1::bigint
       FOR UPDATE OF oi, s, e`,
      [bookingId]
    );

    if (!itemsResult.rowCount) throw bookingError(409, "Booking has no reserved seats");
    for (const item of itemsResult.rows) {
      if (item.is_blocked) throw bookingError(409, "A reserved seat has been blocked");
      if (item.event_status !== "published" || item.event_has_started ||
          !item.sales_started || !item.sales_open) {
        throw bookingError(409, "Event is no longer available for confirmation");
      }
    }

    const invalidReservation = await client.query(
      "SELECT COUNT(*)::int AS count FROM order_items WHERE order_id = $1::bigint AND reservation_status <> 'reserved'",
      [bookingId]
    );
    if (invalidReservation.rows[0].count > 0) {
      throw bookingError(409, "Booking reservation is no longer active");
    }

    await client.query(
      "UPDATE order_items SET reservation_status = 'confirmed', updated_at = NOW() WHERE order_id = $1::bigint AND reservation_status = 'reserved'",
      [bookingId]
    );

    await client.query(
      "UPDATE orders SET status = 'confirmed', expires_at = NULL, updated_at = NOW() WHERE id = $1::bigint",
      [bookingId]
    );

    for (const item of itemsResult.rows) {
      const qrCode = require("crypto").randomBytes(32).toString("base64url");
      await client.query(
        "INSERT INTO tickets (order_item_id, qr_code) VALUES ($1::bigint, $2) ON CONFLICT (order_item_id) DO NOTHING",
        [item.id, qrCode]
      );
    }

    const tickets = await client.query(
      `SELECT t.id::text AS id, t.qr_code, t.issued_at,
              oi.id::text AS order_item_id
       FROM tickets t
       INNER JOIN order_items oi ON oi.id = t.order_item_id
       WHERE oi.order_id = $1::bigint AND t.revoked_at IS NULL
       ORDER BY t.id`,
      [bookingId]
    );

    await client.query("COMMIT");
    return { status: "confirmed", alreadyConfirmed: false, tickets: tickets.rows };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const cancelBooking = async ({ bookingId, userId }) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Acquire event locks before the order lock, matching event cancellation
    // and confirmation lock ordering.
    await client.query(
      `SELECT e.id
       FROM events e
       WHERE e.id IN (
         SELECT DISTINCT oi.event_id
         FROM order_items oi
         INNER JOIN orders o ON o.id = oi.order_id
         WHERE o.id = $1::bigint AND o.user_id = $2::bigint
       )
       ORDER BY e.id
       FOR SHARE OF e`,
      [bookingId, userId]
    );

    const orderResult = await client.query(
      `SELECT id, status
       FROM orders
       WHERE id = $1::bigint AND user_id = $2::bigint
       FOR UPDATE`,
      [bookingId, userId]
    );
    if (!orderResult.rowCount) throw bookingError(404, "Booking not found");

    const order = orderResult.rows[0];
    if (order.status === "cancelled") {
      await client.query("COMMIT");
      return { id: String(bookingId), status: "cancelled", alreadyCancelled: true };
    }
    if (!["pending", "confirmed"].includes(order.status)) {
      throw bookingError(409, "This booking can no longer be cancelled");
    }

    const events = await client.query(
      `SELECT e.id, e.starts_at
       FROM order_items oi
       INNER JOIN events e ON e.id = oi.event_id
       WHERE oi.order_id = $1::bigint
       FOR SHARE OF e`,
      [bookingId]
    );
    if (events.rows.some(event => new Date(event.starts_at) <= new Date())) {
      throw bookingError(409, "A booking cannot be cancelled after its event has started");
    }

    await client.query(
      "UPDATE tickets SET revoked_at = COALESCE(revoked_at, NOW()) WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id = $1::bigint)",
      [bookingId]
    );
    await client.query(
      "UPDATE order_items SET reservation_status = 'released', updated_at = NOW() WHERE order_id = $1::bigint AND reservation_status IN ('reserved', 'confirmed')",
      [bookingId]
    );
    const result = await client.query(
      `UPDATE orders
       SET status = 'cancelled', cancelled_at = COALESCE(cancelled_at, NOW()), updated_at = NOW()
       WHERE id = $1::bigint
       RETURNING id::text AS id, status, cancelled_at`,
      [bookingId]
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  reserveSeat,
  getMyBookings,
  getMyBookingById,
  confirmBooking,
  cancelBooking
};