
const pool = require("../config/database");

const EVENT_SORT_COLUMNS = {
  id: "e.id",
  starts_at: "e.starts_at",
  price: "e.price",
  title: "e.title",
  created_at: "e.created_at"
};

const findPublishedEvents = async ({
  limit, cursor, search, category, city, dateFrom, dateTo,
  sortBy = "id", sortOrder = "desc"
}) => {
  // Only values from this allowlist are interpolated into ORDER BY.
  const sortColumn = EVENT_SORT_COLUMNS[sortBy] || EVENT_SORT_COLUMNS.id;
  const direction = sortOrder === "asc" ? "ASC" : "DESC";
  const cursorOperator = direction === "ASC" ? ">" : "<";

  const cursorCondition = sortBy === "id"
    ? "AND ($1::bigint IS NULL OR e.id " + cursorOperator + " $1::bigint)"
    : "AND ($1::bigint IS NULL OR (" +
      sortColumn + " " + cursorOperator +
      " (SELECT cursor_event." + sortBy + " FROM events cursor_event WHERE cursor_event.id = $1::bigint)" +
      " OR (" + sortColumn +
      " = (SELECT cursor_event." + sortBy + " FROM events cursor_event WHERE cursor_event.id = $1::bigint)" +
      " AND e.id " + cursorOperator + " $1::bigint)))";

  const query = [
    "SELECT",
    "  e.id::text AS id, e.title, e.description, e.category, e.banner_url,",
    "  e.starts_at, e.ends_at, e.price::text AS price, e.currency,",
    "  v.name AS venue_name, v.city AS venue_city",
    "FROM events e",
    "INNER JOIN venues v ON e.venue_id = v.id",
    "WHERE e.status = 'published'",
    cursorCondition,
    "AND ($2::text IS NULL OR e.title ILIKE '%' || $2 || '%' OR COALESCE(e.description, '') ILIKE '%' || $2 || '%')",
    "AND ($3::text IS NULL OR LOWER(e.category) = LOWER($3))",
    "AND ($4::text IS NULL OR v.city ILIKE '%' || $4 || '%')",
    "AND ($5::timestamptz IS NULL OR e.starts_at >= $5::timestamptz)",
    "AND ($6::timestamptz IS NULL OR e.starts_at <= $6::timestamptz)",
    "ORDER BY " + sortColumn + " " + direction + ", e.id " + direction,
    "LIMIT $7"
  ].join("\n");

  const result = await pool.query(query, [
    cursor || null, search || null, category || null, city || null,
    dateFrom || null, dateTo || null, limit + 1
  ]);

  const hasMore = result.rows.length > limit;
  const events = result.rows.slice(0, limit);

  return {
    events,
    hasMore,
    nextCursor: hasMore ? events[events.length - 1].id : null
  };
};

const findPublishedEventById = async (id) => {
  const result = await pool.query(
    `
      SELECT e.id::text AS id, e.title, e.description, e.category,
             e.banner_url, e.starts_at, e.ends_at,
             e.price::text AS price, e.currency,
             v.name AS venue_name, v.city AS venue_city
      FROM events e
      INNER JOIN venues v ON v.id = e.venue_id
      WHERE e.id = $1::bigint AND e.status = 'published'
    `,
    [id]
  );
  return result.rows[0] || null;
};

const findEventSeats = async (id) => {
  const result = await pool.query(
    `
      SELECT s.id::text AS id, s.section, s.row_label, s.seat_number,
             s.seat_type, s.price::text AS price,
             CASE
               WHEN s.is_blocked THEN 'blocked'
               WHEN EXISTS (
                 SELECT 1 FROM order_items oi
                 WHERE oi.seat_id = s.id
                   AND oi.reservation_status IN ('reserved', 'confirmed')
               ) THEN 'unavailable'
               ELSE 'available'
             END AS availability
      FROM seats s
      WHERE s.event_id = $1::bigint
      ORDER BY s.section, s.row_label, s.seat_number, s.id
    `,
    [id]
  );
  return result.rows;
};

module.exports = { findPublishedEvents, findPublishedEventById, findEventSeats };
