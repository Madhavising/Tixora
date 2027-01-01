
const fs = require("fs");
const path = require("path");
const pool = require("./database");

const runMigrations = async () => {
  await pool.query(\`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id BIGSERIAL PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  \`);

  const migrationsDirectory = path.join(__dirname, "migrations");
  if (!fs.existsSync(migrationsDirectory)) return;

  const files = fs.readdirSync(migrationsDirectory)
    .filter(file => file.endsWith(".sql"))
    .sort();

  for (const filename of files) {
    const alreadyApplied = await pool.query(
      "SELECT 1 FROM schema_migrations WHERE filename = $1",
      [filename]
    );
    if (alreadyApplied.rowCount) continue;

    const sql = fs.readFileSync(path.join(migrationsDirectory, filename), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [filename]
      );
      await client.query("COMMIT");
      console.log("Applied database migration:", filename);
    } catch (error) {
      await client.query("ROLLBACK");
      throw new Error("Migration " + filename + " failed: " + error.message);
    } finally {
      client.release();
    }
  }
};

module.exports = { runMigrations };
