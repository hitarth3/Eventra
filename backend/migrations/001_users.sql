CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL CONSTRAINT users_email_unique UNIQUE,
    password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'admin')),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
