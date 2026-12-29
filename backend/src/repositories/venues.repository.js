const pool = require("../config/database");

const findVenues = async ({ limit, cursor }) => {
  const query = `
    SELECT
      id::text AS id,
      name,
      address,
      city,
      state,
      country,
      postal_code,
      timezone,
      capacity
    FROM venues
    WHERE (
      $1::bigint IS NULL
      OR id < $1::bigint
    )
    ORDER BY id DESC
    LIMIT $2;
  `;

  const result = await pool.query(query, [
    cursor || null,
    limit + 1
  ]);

  const hasMore = result.rows.length > limit;
  const venues = result.rows.slice(0, limit);

  const nextCursor = hasMore
    ? venues[venues.length - 1].id
    : null;

  return {
    venues,
    hasMore,
    nextCursor
  };
};

const findVenueById = async (id) => {
  const query = `
    SELECT
      id::text AS id,
      name,
      address,
      city,
      state,
      country,
      postal_code,
      timezone,
      capacity
    FROM venues
    WHERE id = $1::bigint;
  `;

  const result = await pool.query(query, [id]);

  return result.rows[0] || null;
};

module.exports = {
  findVenues,
  findVenueById
};