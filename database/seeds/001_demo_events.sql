BEGIN;

WITH new_venue AS (
    INSERT INTO venues (
        name, address, city, state,
        country, timezone, capacity
    )
    VALUES (
        'Tixora Demo Arena',
        'Demo Street',
        'Noida',
        'Uttar Pradesh',
        'India',
        'Asia/Kolkata',
        100
    )
    RETURNING id
),
new_event AS (
    INSERT INTO events (
        venue_id,
        organizer_id,
        title,
        description,
        category,
        starts_at,
        ends_at,
        price,
        currency,
        status
    )
    SELECT
        id,
        1,
        'Indie Music Night',
        'Demo live music event',
        'Music',
        '2027-02-20 18:00:00+05:30',
        '2027-02-20 21:00:00+05:30',
        999,
        'INR',
        'published'
    FROM new_venue
    RETURNING id
)
INSERT INTO seats (
    event_id,
    section,
    row_label,
    seat_number,
    seat_type,
    price
)
SELECT
    new_event.id,
    'A',
    'A',
    n::text,
    'standard',
    999
FROM new_event
CROSS JOIN generate_series(1, 10) AS n;

COMMIT;