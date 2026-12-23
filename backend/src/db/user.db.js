const pool = require("../config/database");
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

exports.findById = (id) => one("SELECT * FROM users WHERE id = $1", [id]);
exports.findByEmail = (email) => one("SELECT * FROM users WHERE email = $1", [email]);
exports.findByGithubId = (id) => one("SELECT * FROM users WHERE github_id = $1", [id]);
exports.create = ({ name, email, passwordHash = null, githubId = null }) =>
  one(
    `INSERT INTO users (name, email, password_hash, github_id)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [name, email, passwordHash, githubId]
  );
