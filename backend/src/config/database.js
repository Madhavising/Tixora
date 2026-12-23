// const {Pool} = require('pg');

// const pool = new Pool({
//     host : process.env.DB_HOST,
//     user : process.env.DB_USER,
//     password : process.env.DB_PASSWORD,
//     database : process.env.DB_NAME,
//     port : Number(process.env.DB_PORT || 5432),

//     max: 10,
//     idleTimeoutMillis: 30000,
//     connectionTimeoutMillis: 2000,
// });

// pool.on("error", (err) => {
//     console.error("Unexpected PostgreSQL pool error:", err);
// });

// module.exports = pool;

const { Pool } = require("pg");
module.exports = new Pool({ connectionString: process.env.DATABASE_URL });
