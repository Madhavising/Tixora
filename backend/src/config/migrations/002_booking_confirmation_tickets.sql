
-- Tixora no-payment booking confirmation and ticket revocation.
-- Safe to run once on an existing database; init.sql includes the same definitions for fresh databases.

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN (
    'pending',
    'confirmed',
    'paid',
    'cancelled',
    'expired',
    'refunded',
    'partially_refunded'
  ));

ALTER TABLE tickets
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS tickets_order_item_id_index
  ON tickets(order_item_id);

CREATE INDEX IF NOT EXISTS order_items_event_status_index
  ON order_items(event_id, reservation_status);

CREATE INDEX IF NOT EXISTS events_published_starts_id_index
  ON events(starts_at, id)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS venues_city_name_index
  ON venues(city, name);
