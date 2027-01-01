
const pool = require("../config/database");

const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const updateVenue = async (venueId, changes) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query("SELECT id FROM venues WHERE id = $1::bigint FOR UPDATE", [venueId]);
    if (!current.rowCount) throw fail(404, "Venue not found");

    if (changes.capacity !== undefined) {
      const count = await client.query(
        `SELECT COALESCE(MAX(seat_count), 0)::int AS seat_count
         FROM (
           SELECT COUNT(*)::int AS seat_count
           FROM seats s
           INNER JOIN events e ON e.id = s.event_id
           WHERE e.venue_id = $1::bigint
           GROUP BY e.id
         ) event_seat_counts`,
        [venueId]
      );
      if (changes.capacity < count.rows[0].seat_count) {
        throw fail(409, "Capacity cannot be lower than the number of seats already configured");
      }
    }

    const columns = {
      name: "name", address: "address", city: "city", state: "state",
      country: "country", postal_code: "postal_code", timezone: "timezone",
      capacity: "capacity", latitude: "latitude", longitude: "longitude"
    };
    const entries = Object.entries(changes).filter(([key]) => columns[key]);
    const values = entries.map(([, value]) => value);
    const sets = entries.map(([key], index) => columns[key] + " = $" + (index + 1));
    sets.push("updated_at = NOW()");
    values.push(venueId);

    const result = await client.query(
      "UPDATE venues SET " + sets.join(", ") +
      " WHERE id = $" + values.length + "::bigint" +
      " RETURNING id::text AS id, name, address, city, state, country, postal_code, timezone, capacity, latitude, longitude, updated_at",
      values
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

const updateEvent = async (eventId, changes) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query(
      "SELECT id, status, venue_id, starts_at, ends_at, sales_start_at, sales_end_at FROM events WHERE id = $1::bigint FOR UPDATE",
      [eventId]
    );
    if (!currentResult.rowCount) throw fail(404, "Event not found");
    const current = currentResult.rows[0];
    if (["cancelled", "completed"].includes(current.status)) {
      throw fail(409, "Cancelled or completed events cannot be updated");
    }

    const nextStartsAt = changes.starts_at ?? current.starts_at;
    const nextEndsAt = changes.ends_at ?? current.ends_at;
    if (new Date(nextEndsAt) <= new Date(nextStartsAt)) {
      throw fail(400, "Event end time must be after its start time");
    }
    const nextSalesStart = changes.sales_start_at === undefined ? current.sales_start_at : changes.sales_start_at;
    const nextSalesEnd = changes.sales_end_at === undefined ? current.sales_end_at : changes.sales_end_at;
    if (nextSalesStart && nextSalesEnd && new Date(nextSalesEnd) <= new Date(nextSalesStart)) {
      throw fail(400, "Sales end time must be after sales start time");
    }

    if (changes.venue_id !== undefined) {
      const venue = await client.query("SELECT capacity FROM venues WHERE id = $1::bigint", [changes.venue_id]);
      if (!venue.rowCount) throw fail(404, "Venue not found");
      const seatCount = await client.query("SELECT COUNT(*)::int AS count FROM seats WHERE event_id = $1::bigint", [eventId]);
      if (seatCount.rows[0].count > venue.rows[0].capacity) {
        throw fail(409, "The selected venue capacity is lower than the event seat count");
      }
    }

    const structuralChange = ["venue_id", "starts_at", "ends_at"].some(key => changes[key] !== undefined);
    if (structuralChange && current.status !== "draft") {
      const active = await client.query(
        "SELECT EXISTS (SELECT 1 FROM order_items WHERE event_id = $1::bigint AND reservation_status IN ('reserved', 'confirmed')) AS has_active",
        [eventId]
      );
      if (active.rows[0].has_active) {
        throw fail(409, "Cannot change venue or schedule while seats are reserved or confirmed");
      }
    }

    const columns = {
      venue_id: "venue_id", title: "title", description: "description",
      category: "category", banner_url: "banner_url", starts_at: "starts_at",
      ends_at: "ends_at", sales_start_at: "sales_start_at", sales_end_at: "sales_end_at",
      price: "price", currency: "currency"
    };
    const entries = Object.entries(changes).filter(([key]) => columns[key]);
    const values = entries.map(([, value]) => value);
    const sets = entries.map(([key], index) => columns[key] + " = $" + (index + 1));
    sets.push("updated_at = NOW()");
    values.push(eventId);

    const result = await client.query(
      "UPDATE events SET " + sets.join(", ") +
      " WHERE id = $" + values.length + "::bigint" +
      " RETURNING id::text AS id, venue_id::text AS venue_id, title, description, category, banner_url, starts_at, ends_at, sales_start_at, sales_end_at, price::text AS price, currency, status, updated_at",
      values
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23503") throw fail(404, "Venue not found");
    throw error;
  } finally {
    client.release();
  }
};

const cancelEvent = async (eventId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      "SELECT id, status FROM events WHERE id = $1::bigint FOR UPDATE",
      [eventId]
    );
    if (!eventResult.rowCount) throw fail(404, "Event not found");
    if (eventResult.rows[0].status === "completed") throw fail(409, "Completed events cannot be cancelled");
    if (eventResult.rows[0].status === "cancelled") {
      await client.query("COMMIT");
      return { id: String(eventId), status: "cancelled", alreadyCancelled: true };
    }

    await client.query(
      `UPDATE tickets t
       SET revoked_at = COALESCE(t.revoked_at, NOW())
       FROM order_items oi
       WHERE t.order_item_id = oi.id
         AND oi.event_id = $1::bigint`,
      [eventId]
    );

    await client.query(
      "UPDATE order_items SET reservation_status = 'released', updated_at = NOW() WHERE event_id = $1::bigint AND reservation_status IN ('reserved', 'confirmed')",
      [eventId]
    );

    await client.query(
      `UPDATE orders o
       SET status = 'cancelled', cancelled_at = COALESCE(cancelled_at, NOW()), updated_at = NOW()
       WHERE status IN ('pending', 'confirmed')
         AND EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND oi.event_id = $1::bigint)
         AND NOT EXISTS (SELECT 1 FROM order_items active WHERE active.order_id = o.id AND active.reservation_status IN ('reserved', 'confirmed'))`,
      [eventId]
    );

    const result = await client.query(
      "UPDATE events SET status = 'cancelled', updated_at = NOW() WHERE id = $1::bigint RETURNING id::text AS id, title, status",
      [eventId]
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

const setSeatBlocked = async ({ eventId, seatId, blocked }) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const seat = await client.query(
      "SELECT id, is_blocked FROM seats WHERE id = $1::bigint AND event_id = $2::bigint FOR UPDATE",
      [seatId, eventId]
    );
    if (!seat.rowCount) throw fail(404, "Seat not found for this event");

    // Clear an expired pending reservation before changing seat availability.
    await client.query(
      `WITH expired_orders AS (
         UPDATE orders o
         SET status = 'expired', updated_at = NOW()
         WHERE o.status = 'pending'
           AND o.expires_at IS NOT NULL
           AND o.expires_at <= NOW()
           AND o.id IN (
             SELECT oi.order_id
             FROM order_items oi
             WHERE oi.seat_id = $1::bigint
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

    const active = await client.query(
      "SELECT EXISTS (SELECT 1 FROM order_items WHERE seat_id = $1::bigint AND reservation_status IN ('reserved', 'confirmed')) AS is_active",
      [seatId]
    );
    if (active.rows[0].is_active) throw fail(409, "Cannot change a seat while it is reserved or confirmed");

    const result = await client.query(
      "UPDATE seats SET is_blocked = $1, updated_at = NOW() WHERE id = $2::bigint RETURNING id::text AS id, event_id::text AS event_id, is_blocked",
      [blocked, seatId]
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

const listBookings = async ({ limit, cursor }) => {
  const result = await pool.query(
    `SELECT o.id::text AS id, o.status, o.amount::text AS amount, o.currency,
            o.expires_at, o.cancelled_at, o.created_at,
            u.id::text AS user_id, u.name AS user_name, u.email AS user_email,
            COUNT(oi.id)::int AS item_count
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE ($1::bigint IS NULL OR o.id < $1::bigint)
     GROUP BY o.id, u.id
     ORDER BY o.id DESC
     LIMIT $2`,
    [cursor || null, limit + 1]
  );
  const hasMore = result.rows.length > limit;
  const bookings = result.rows.slice(0, limit);
  return { bookings, pagination: { limit, hasMore, nextCursor: hasMore ? bookings[bookings.length - 1].id : null } };
};

const getBooking = async (bookingId) => {
  const result = await pool.query(
    `SELECT o.id::text AS id, o.status, o.subtotal_amount::text AS subtotal_amount,
            o.discount_amount::text AS discount_amount, o.tax_amount::text AS tax_amount,
            o.amount::text AS amount, o.currency, o.expires_at, o.paid_at,
            o.cancelled_at, o.created_at, o.updated_at,
            u.id::text AS user_id, u.name AS user_name, u.email AS user_email,
            COALESCE(jsonb_agg(jsonb_build_object(
              'order_item_id', oi.id::text, 'event_id', e.id::text,
              'event_title', e.title, 'seat_id', s.id::text,
              'section', s.section, 'row_label', s.row_label,
              'seat_number', s.seat_number, 'price', oi.price::text,
              'reservation_status', oi.reservation_status,
              'ticket_id', t.id::text, 'checked_in_at', t.checked_in_at,
              'revoked_at', t.revoked_at
            )) FILTER (WHERE oi.id IS NOT NULL), '[]'::jsonb) AS items
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     LEFT JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN events e ON e.id = oi.event_id
     LEFT JOIN seats s ON s.id = oi.seat_id
     LEFT JOIN tickets t ON t.order_item_id = oi.id
     WHERE o.id = $1::bigint
     GROUP BY o.id, u.id`,
    [bookingId]
  );
  return result.rows[0] || null;
};

const getEventStats = async (eventId) => {
  const result = await pool.query(
    `SELECT e.id::text AS event_id, e.title, e.status,
            (SELECT COUNT(*)::int FROM seats s WHERE s.event_id = e.id) AS total_seats,
            (SELECT COUNT(*)::int FROM order_items oi WHERE oi.event_id = e.id AND oi.reservation_status = 'reserved') AS reserved_seats,
            (SELECT COUNT(*)::int FROM order_items oi WHERE oi.event_id = e.id AND oi.reservation_status = 'confirmed') AS confirmed_seats,
            (SELECT COUNT(*)::int FROM order_items oi WHERE oi.event_id = e.id AND oi.reservation_status = 'released') AS released_seats,
            (SELECT COUNT(*)::int FROM tickets t INNER JOIN order_items oi ON oi.id = t.order_item_id WHERE oi.event_id = e.id AND t.revoked_at IS NULL) AS valid_tickets,
            (SELECT COUNT(*)::int FROM tickets t INNER JOIN order_items oi ON oi.id = t.order_item_id WHERE oi.event_id = e.id AND t.checked_in_at IS NOT NULL AND t.revoked_at IS NULL) AS checked_in_tickets
     FROM events e
     WHERE e.id = $1::bigint`,
    [eventId]
  );
  return result.rows[0] || null;
};

const getTicketStats = async () => {
  const result = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE revoked_at IS NULL)::int AS valid_tickets,
            COUNT(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS revoked_tickets,
            COUNT(*) FILTER (WHERE checked_in_at IS NOT NULL AND revoked_at IS NULL)::int AS checked_in_tickets,
            COUNT(*) FILTER (WHERE checked_in_at IS NULL AND revoked_at IS NULL)::int AS not_checked_in_tickets
     FROM tickets`
  );
  return result.rows[0];
};

const listUsers = async ({ limit, cursor }) => {
  const result = await pool.query(
    `SELECT id::text AS id, name, email, role, is_active, created_at
     FROM users
     WHERE ($1::bigint IS NULL OR id < $1::bigint)
     ORDER BY id DESC LIMIT $2`,
    [cursor || null, limit + 1]
  );
  const hasMore = result.rows.length > limit;
  const users = result.rows.slice(0, limit);
  return { users, pagination: { limit, hasMore, nextCursor: hasMore ? users[users.length - 1].id : null } };
};


const updateUserActivation = async ({ userId, isActive }) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      "SELECT id, role, is_active FROM users WHERE id = $1::bigint FOR UPDATE",
      [userId]
    );
    if (!current.rowCount) {
      await client.query("COMMIT");
      return null;
    }

    if (!isActive && current.rows[0].role === "admin" && current.rows[0].is_active) {
      const admins = await client.query(
        "SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND is_active = TRUE"
      );
      if (admins.rows[0].count <= 1) {
        throw fail(409, "The last active administrator cannot be deactivated");
      }
    }

    const result = await client.query(
      "UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2::bigint RETURNING id::text AS id, name, email, role, is_active, updated_at",
      [isActive, userId]
    );
    if (!isActive) {
      await client.query("DELETE FROM refresh_tokens WHERE user_id = $1::bigint", [userId]);
    }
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
  updateVenue, updateEvent, cancelEvent, setSeatBlocked,
  listBookings, getBooking, getEventStats, getTicketStats,
  listUsers, updateUserActivation
};
