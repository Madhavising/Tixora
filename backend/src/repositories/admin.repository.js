const pool = require("../config/database");

const getEvents = async ({ limit, cursor }) => {
  const result = await pool.query(
    `SELECT
       e.id::text AS id,
       e.title,
       e.description,
       e.category,
       e.banner_url,
       e.starts_at,
       e.ends_at,
       e.price::text AS price,
       e.currency,
       e.status,
       e.venue_id::text AS venue_id,
       v.name AS venue_name,
       v.city AS venue_city,
       v.country AS venue_country,
       e.created_at
     FROM events e
     INNER JOIN venues v ON v.id = e.venue_id
     WHERE ($1::bigint IS NULL OR e.id < $1::bigint)
     ORDER BY e.id DESC
     LIMIT $2`,
    [cursor || null, limit + 1]
  );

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

const getEventById = async (eventId) => {
  const result = await pool.query(
    `SELECT
       e.id::text AS id,
       e.title,
       e.description,
       e.category,
       e.banner_url,
       e.starts_at,
       e.ends_at,
       e.sales_start_at,
       e.sales_end_at,
       e.price::text AS price,
       e.currency,
       e.status,
       e.venue_id::text AS venue_id,
       v.name AS venue_name,
       v.address AS venue_address,
       v.city AS venue_city,
       v.state AS venue_state,
       v.country AS venue_country,
       v.capacity AS venue_capacity,
       e.created_at,
       e.updated_at
     FROM events e
     INNER JOIN venues v ON v.id = e.venue_id
     WHERE e.id = $1::bigint`,
    [eventId]
  );

  return result.rows[0] || null;
};



const getVenues = async ({ limit, cursor }) => {
  const result = await pool.query(
    `SELECT
       id::text AS id,
       name,
       address,
       city,
       country,
       capacity,
       created_at
     FROM venues
     WHERE ($1::bigint IS NULL OR id < $1::bigint)
     ORDER BY id DESC
     LIMIT $2`,
    [cursor || null, limit + 1]
  );

  const hasMore = result.rows.length > limit;
  const venues = result.rows.slice(0, limit);
  return {
    venues,
    hasMore,
    nextCursor: hasMore ? venues[venues.length - 1].id : null
  };
};

const getVenueById = async (venueId) => {
  const result = await pool.query(
    `SELECT
       id::text AS id,
       name,
       address,
       city,
       country,
       capacity,
       created_at
     FROM venues
     WHERE id = $1`,
    [venueId]
  );

  return result.rows[0] || null;
};

const createVenue = async (venue) => {
  const { name, address, city, country, capacity } = venue;

  const result = await pool.query(
    `INSERT INTO venues (name, address, city, country, capacity)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id::text AS id, name, address, city, country, capacity`,
    [name, address, city, country, capacity]
  );

  return result.rows[0];
};

const createEvent = async (event, organizerId) => {
  const result = await pool.query(
    `INSERT INTO events (
       venue_id, organizer_id, title, description, category,
       starts_at, ends_at, price, currency, status
     )
     SELECT v.id, $2::bigint, $3, $4, $5,
            $6::timestamptz, $7::timestamptz, $8, $9, 'draft'
     FROM venues v
     WHERE v.id = $1::bigint
     RETURNING id::text AS id, venue_id::text AS venue_id,
               title, status, starts_at, ends_at`,
    [
      event.venue_id, organizerId, event.title,
      event.description ?? null, event.category ?? null,
      event.starts_at, event.ends_at, event.price, event.currency
    ]
  );

  return result.rows[0] || null;
};

const createEventSeats = async (eventId, seats) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query(
      `SELECT id, status
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId]
    );

    if (eventResult.rowCount === 0) {
      const error = new Error("Event not found");
      error.statusCode = 404;
      throw error;
    }

    if (eventResult.rows[0].status !== "draft") {
      const error = new Error(
        "Seats can only be added to draft events"
      );
      error.statusCode = 409;
      throw error;
    }

    const capacityResult = await client.query(
      `SELECT v.capacity,
              (SELECT COUNT(*)::int FROM seats s WHERE s.event_id = e.id) AS existing_seats
       FROM events e
       INNER JOIN venues v ON v.id = e.venue_id
       WHERE e.id = $1::bigint`,
      [eventId]
    );
    if (capacityResult.rows[0].existing_seats + seats.length > capacityResult.rows[0].capacity) {
      const error = new Error("Seat count cannot exceed venue capacity");
      error.statusCode = 409;
      throw error;
    }

    const values = [];
    const placeholders = [];

    seats.forEach((seat, index) => {
      const offset = index * 6;

      placeholders.push(
        `($${offset + 1}, $${offset + 2},
          $${offset + 3}, $${offset + 4},
          $${offset + 5}, $${offset + 6})`
      );

      values.push(
        eventId,
        seat.section,
        seat.row_label,
        seat.seat_number,
        seat.seat_type,
        seat.price
      );
    });

    const result = await client.query(
      `INSERT INTO seats (
         event_id,
         section,
         row_label,
         seat_number,
         seat_type,
         price
       )
       VALUES ${placeholders.join(", ")}
       RETURNING *`,
      values
    );

    await client.query("COMMIT");

    return result.rows;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const publishEventById = async (eventId) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query(
      `SELECT id, status
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId]
    );

    if (eventResult.rowCount === 0) {
      const error = new Error("Event not found");
      error.statusCode = 404;
      throw error;
    }

    if (eventResult.rows[0].status !== "draft") {
      const error = new Error(
        "Only draft events can be published"
      );
      error.statusCode = 409;
      throw error;
    }

    const scheduleResult = await client.query(
      "SELECT starts_at > NOW() AS starts_in_future FROM events WHERE id = $1::bigint",
      [eventId]
    );
    if (!scheduleResult.rows[0].starts_in_future) {
      const error = new Error("An event must start in the future before it can be published");
      error.statusCode = 409;
      throw error;
    }

    const seatsResult = await client.query(
      `SELECT EXISTS (
         SELECT 1
         FROM seats
         WHERE event_id = $1
       ) AS has_seats`,
      [eventId]
    );

    if (!seatsResult.rows[0].has_seats) {
      const error = new Error(
        "Add at least one seat before publishing"
      );
      error.statusCode = 409;
      throw error;
    }

    const result = await client.query(
      `UPDATE events
       SET status = 'published'
       WHERE id = $1
       RETURNING *`,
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

module.exports = {   getEvents,
  getEventById, getVenues, getVenueById,createVenue, createEvent, createEventSeats, publishEventById };