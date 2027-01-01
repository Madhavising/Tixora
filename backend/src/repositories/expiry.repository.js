
const pool = require("../config/database");

const expireReservations = async () => {
  const result = await pool.query(\`
    WITH expired_orders AS (
      UPDATE orders
      SET status = 'expired', updated_at = NOW()
      WHERE status = 'pending'
        AND expires_at IS NOT NULL
        AND expires_at <= NOW()
      RETURNING id
    ),
    released_items AS (
      UPDATE order_items
      SET reservation_status = 'released', updated_at = NOW()
      WHERE order_id IN (SELECT id FROM expired_orders)
        AND reservation_status = 'reserved'
      RETURNING id
    )
    SELECT
      (SELECT COUNT(*) FROM expired_orders)::int AS expired_count,
      (SELECT COUNT(*) FROM released_items)::int AS released_count
  \`);
  return result.rows[0];
};

module.exports = { expireReservations };
