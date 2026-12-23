const pool = require("../config/database");

exports.save = (id, userId) =>
  pool.query(
    "INSERT INTO refresh_tokens VALUES ($1, $2, now() + interval '7 days')",
    [id, userId]
  );

// delete and check in one step, so a refresh token works only once
exports.use = async (id) =>
  (await pool.query(
    "DELETE FROM refresh_tokens WHERE id = $1 AND expires_at > now()",
    [id]
  )).rowCount === 1;
