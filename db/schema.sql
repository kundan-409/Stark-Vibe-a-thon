-- TableTap database schema (PostgreSQL 12+)
-- One "bookings" table holds every party: phone bookings, walk-ins and people
-- seated from the waiting list. A table is busy when it has a 'seated' row.

CREATE EXTENSION IF NOT EXISTS btree_gist;

DROP TABLE IF EXISTS waitlist, bookings, dining_tables CASCADE;

CREATE TABLE dining_tables (
  id             SERIAL PRIMARY KEY,
  name           TEXT    NOT NULL UNIQUE,
  seats          INT     NOT NULL CHECK (seats BETWEEN 1 AND 20),
  zone           TEXT    NOT NULL DEFAULT 'Inside',
  sort_order     INT     NOT NULL DEFAULT 0,
  needs_cleaning BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE bookings (
  id          SERIAL PRIMARY KEY,
  table_id    INT         NOT NULL REFERENCES dining_tables(id),
  guest_name  TEXT        NOT NULL,
  phone       TEXT,
  party_size  INT         NOT NULL CHECK (party_size BETWEEN 1 AND 20),
  start_at    TIMESTAMPTZ NOT NULL,
  end_at      TIMESTAMPTZ NOT NULL,
  source      TEXT        NOT NULL DEFAULT 'booking'
              CHECK (source IN ('booking', 'walkin', 'waitlist')),
  status      TEXT        NOT NULL DEFAULT 'booked'
              CHECK (status IN ('booked', 'seated', 'done', 'cancelled', 'no_show')),
  note        TEXT,
  seated_at   TIMESTAMPTZ,
  left_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_at > start_at),
  -- The database itself refuses two active parties on one table at the same time.
  -- Even if two staff phones book the same slot at the same second, only one wins.
  CONSTRAINT no_double_booking EXCLUDE USING gist (
    table_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  ) WHERE (status IN ('booked', 'seated'))
);

CREATE INDEX bookings_start_idx ON bookings (start_at);
CREATE INDEX bookings_status_idx ON bookings (status);

CREATE TABLE waitlist (
  id          SERIAL PRIMARY KEY,
  guest_name  TEXT        NOT NULL,
  phone       TEXT,
  party_size  INT         NOT NULL CHECK (party_size BETWEEN 1 AND 20),
  status      TEXT        NOT NULL DEFAULT 'waiting'
              CHECK (status IN ('waiting', 'seated', 'left')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  done_at     TIMESTAMPTZ
);
