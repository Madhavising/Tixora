
const pool = require("../config/database");

const findPublishedEvents = async ({ limit, cursor }) => {
    const query = `
        SELECT
            e.id::text AS id,
            e.title,
            e.description,
            e.category,
            e.banner_url,
            e.starts_at,
            e.ends_at,
            e.price::text AS price,
            e.currency,
            v.name AS venue_name,
            v.city AS venue_city

        FROM events e

        INNER JOIN venues v
            ON e.venue_id = v.id

        WHERE e.status = 'published'
          AND (
              $1::bigint IS NULL
              OR e.id < $1::bigint
          )

        ORDER BY e.id DESC

        LIMIT $2;
    `;

    const result = await pool.query(query, [
        cursor || null,
        limit + 1
    ]);

    const hasMore = result.rows.length > limit;

    const events = result.rows.slice(0, limit);

    const nextCursor = hasMore
        ? events[events.length - 1].id
        : null;

    return {
        events,
        hasMore,
        nextCursor
    };
};

const findPublishedEventById = async (id) => {
    const query = `
        SELECT
            e.id::text AS id,
            e.title,
            e.description,
            e.category,
            e.banner_url,
            e.starts_at,
            e.ends_at,
            e.price::text AS price,
            e.currency,
            v.name AS venue_name,
            v.city AS venue_city
        FROM events e
        INNER JOIN venues v ON v.id = e.venue_id
        WHERE e.id = $1::bigint
          AND e.status = 'published';
    `;

    const result = await pool.query(query, [id]);
    return result.rows[0] || null;
};

const findEventSeats = async (id) => {
    const query = `
        SELECT
            s.id::text AS id,
            s.section,
            s.row_label,
            s.seat_number,
            s.seat_type,
            s.price::text AS price,
            CASE
                WHEN s.is_blocked THEN 'blocked'
                WHEN EXISTS (
                    SELECT 1
                    FROM order_items oi
                    WHERE oi.seat_id = s.id
                      AND oi.reservation_status
                          IN ('reserved', 'confirmed')
                ) THEN 'unavailable'
                ELSE 'available'
            END AS availability
        FROM seats s
        WHERE s.event_id = $1::bigint
        ORDER BY s.section, s.row_label,
                 s.seat_number, s.id;
    `;

    const result = await pool.query(query, [id]);
    return result.rows;
};

module.exports = {
    findPublishedEvents,
    findPublishedEventById,
    findEventSeats
};
