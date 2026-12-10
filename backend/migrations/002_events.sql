CREATE TABLE events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_code varchar(40) NOT NULL CONSTRAINT events_event_code_unique UNIQUE,
    name varchar(160) NOT NULL,
    venue varchar(160) NOT NULL,
    category varchar(80) NOT NULL,
    starts_at timestamptz NOT NULL,
    ticket_price_minor integer NOT NULL CHECK (ticket_price_minor BETWEEN 0 AND 100000000),
    total_seats integer NOT NULL CHECK (total_seats BETWEEN 0 AND 1000000),
    seats_available integer NOT NULL CHECK (seats_available BETWEEN 0 AND total_seats),
    archived_at timestamptz
);

CREATE INDEX events_active_catalog_idx ON events (starts_at, id) WHERE archived_at IS NULL;
