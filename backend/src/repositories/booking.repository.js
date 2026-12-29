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

    // 3. Check for an active reservation.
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

module.exports = {
  reserveSeat,
  getMyBookings,
  getMyBookingById
};