const pool = require("../config/database");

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

module.exports = { createVenue, createEvent, createEventSeats, publishEventById };