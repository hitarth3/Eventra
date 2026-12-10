CREATE TABLE bookings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users (id),
    event_id uuid NOT NULL REFERENCES events (id),
    tickets integer NOT NULL CHECK (tickets BETWEEN 1 AND 1000000),
    unit_price_minor integer NOT NULL CHECK (unit_price_minor BETWEEN 0 AND 100000000),
    total_price_minor bigint GENERATED ALWAYS AS (tickets::bigint * unit_price_minor) STORED,
    booked_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
    cancelled_at timestamptz,
    CONSTRAINT bookings_cancellation_timestamp CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

CREATE INDEX bookings_owner_history_idx ON bookings (user_id, booked_at DESC, id);
CREATE INDEX bookings_event_idx ON bookings (event_id);
