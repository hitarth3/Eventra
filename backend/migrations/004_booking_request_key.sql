ALTER TABLE bookings ADD COLUMN request_key uuid;

CREATE UNIQUE INDEX bookings_request_key_idx
    ON bookings (user_id, event_id, request_key)
    WHERE request_key IS NOT NULL;
