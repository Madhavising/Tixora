
const pool = require("../config/database");

const ticketQuery = `
  SELECT t.id::text AS id, t.qr_code, t.issued_at, t.checked_in_at,
         t.revoked_at,
         oi.id::text AS order_item_id,
         o.id::text AS booking_id, o.status AS booking_status,
         e.id::text AS event_id, e.title AS event_title,
         e.starts_at, e.ends_at, e.status AS event_status,
         v.name AS venue_name, v.address AS venue_address,
         v.city AS venue_city,
         s.section, s.row_label, s.seat_number, s.seat_type
  FROM tickets t
  INNER JOIN order_items oi ON oi.id = t.order_item_id
  INNER JOIN orders o ON o.id = oi.order_id
  INNER JOIN events e ON e.id = oi.event_id
  INNER JOIN venues v ON v.id = e.venue_id
  INNER JOIN seats s ON s.id = oi.seat_id
`;

const getMyTickets = async (userId) => {
  const result = await pool.query(
    ticketQuery + `
      WHERE o.user_id = $1::bigint
      ORDER BY t.issued_at DESC, t.id DESC
    `,
    [userId]
  );
  return result.rows;
};

const getMyTicketById = async ({ ticketId, userId }) => {
  const result = await pool.query(
    ticketQuery + `
      WHERE t.id = $1::bigint AND o.user_id = $2::bigint
    `,
    [ticketId, userId]
  );
  return result.rows[0] || null;
};

const verifyTicket = async (qrCode) => {
  const result = await pool.query(
    ticketQuery + `
      WHERE t.qr_code = $1
    `,
    [qrCode]
  );
  const ticket = result.rows[0] || null;
  if (!ticket) return { valid: false, reason: "Ticket not found" };
  if (ticket.revoked_at) return { valid: false, reason: "Ticket has been revoked", ticket };
  if (ticket.booking_status !== "confirmed") return { valid: false, reason: "Booking is not confirmed", ticket };
  if (ticket.event_status !== "published") return { valid: false, reason: "Event is not active", ticket };
  if (ticket.checked_in_at) return { valid: false, reason: "Ticket has already been checked in", ticket };
  return { valid: true, ticket };
};

const checkInTicket = async (ticketId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT t.id, t.checked_in_at, t.revoked_at,
              o.status AS booking_status, e.status AS event_status,
              e.starts_at, e.ends_at,
              (NOW() < e.starts_at - INTERVAL '6 hours'
               OR NOW() > e.ends_at + INTERVAL '6 hours') AS outside_checkin_window
       FROM tickets t
       INNER JOIN order_items oi ON oi.id = t.order_item_id
       INNER JOIN orders o ON o.id = oi.order_id
       INNER JOIN events e ON e.id = oi.event_id
       WHERE t.id = $1::bigint
       FOR UPDATE OF t, o`,
      [ticketId]
    );

    if (!result.rowCount) {
      const error = new Error("Ticket not found");
      error.statusCode = 404;
      throw error;
    }
    const ticket = result.rows[0];

    if (ticket.revoked_at || ticket.booking_status !== "confirmed" || ticket.event_status !== "published") {
      const error = new Error("Ticket is not valid for check-in");
      error.statusCode = 409;
      throw error;
    }
    if (ticket.checked_in_at) {
      const error = new Error("Ticket has already been checked in");
      error.statusCode = 409;
      throw error;
    }
    if (ticket.outside_checkin_window) {
      const error = new Error("Ticket is outside the check-in window");
      error.statusCode = 409;
      throw error;
    }

    const updated = await client.query(
      "UPDATE tickets SET checked_in_at = NOW() WHERE id = $1::bigint RETURNING id::text AS id, checked_in_at",
      [ticketId]
    );
    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = { getMyTickets, getMyTicketById, verifyTicket, checkInTicket };
