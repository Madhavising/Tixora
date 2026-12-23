const crypto = require("crypto");
const pool = require("../config/database");

// Store only a hash of the token id, so a leaked table cannot be replayed.
const hash = (id) => crypto.createHash("sha256").update(id).digest("hex");

exports.save = (id, userId) =>
  pool.query(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, now() + interval '7 days')`,
    [id, userId, hash(id)]
  );

// delete and check in one step, so a refresh token works only once
exports.use = async (id) =>
  (await pool.query(
    "DELETE FROM refresh_tokens WHERE token_hash = $1 AND expires_at > now()",
    [hash(id)]
  )).rowCount === 1;
