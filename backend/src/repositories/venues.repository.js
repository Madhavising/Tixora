
const pool = require("../config/database");

const VENUE_SORT_COLUMNS = {
  id: "v.id",
  name: "v.name",
  city: "v.city",
  capacity: "v.capacity",
  created_at: "v.created_at"
};

const findVenues = async ({
  limit, cursor, search, city, sortBy = "id", sortOrder = "desc"
}) => {
  const sortColumn = VENUE_SORT_COLUMNS[sortBy] || VENUE_SORT_COLUMNS.id;
  const direction = sortOrder === "asc" ? "ASC" : "DESC";
  const cursorOperator = direction === "ASC" ? ">" : "<";

  const cursorCondition = sortBy === "id"
    ? "AND ($1::bigint IS NULL OR v.id " + cursorOperator + " $1::bigint)"
    : "AND ($1::bigint IS NULL OR (" +
      sortColumn + " " + cursorOperator +
      " (SELECT cursor_venue." + sortBy + " FROM venues cursor_venue WHERE cursor_venue.id = $1::bigint)" +
      " OR (" + sortColumn +
      " = (SELECT cursor_venue." + sortBy + " FROM venues cursor_venue WHERE cursor_venue.id = $1::bigint)" +
      " AND v.id " + cursorOperator + " $1::bigint)))";

  const query = [
    "SELECT v.id::text AS id, v.name, v.address, v.city, v.state,",
    "       v.country, v.postal_code, v.timezone, v.capacity,",
    "       v.latitude, v.longitude",
    "FROM venues v",
    "WHERE TRUE",
    cursorCondition,
    "AND ($2::text IS NULL OR v.name ILIKE '%' || $2 || '%' OR v.address ILIKE '%' || $2 || '%')",
    "AND ($3::text IS NULL OR v.city ILIKE '%' || $3 || '%')",
    "ORDER BY " + sortColumn + " " + direction + ", v.id " + direction,
    "LIMIT $4"
  ].join("\n");

  const result = await pool.query(query, [
    cursor || null, search || null, city || null, limit + 1
  ]);

  const hasMore = result.rows.length > limit;
  const venues = result.rows.slice(0, limit);
  return {
    venues,
    hasMore,
    nextCursor: hasMore ? venues[venues.length - 1].id : null
  };
};

const findVenueById = async (id) => {
  const result = await pool.query(
    `
      SELECT id::text AS id, name, address, city, state, country,
             postal_code, timezone, capacity, latitude, longitude,
             created_at, updated_at
      FROM venues
      WHERE id = $1::bigint
    `,
    [id]
  );
  return result.rows[0] || null;
};

module.exports = { findVenues, findVenueById };
