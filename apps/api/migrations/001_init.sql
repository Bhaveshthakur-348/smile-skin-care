-- Initial schema. Every clinic has its own Neon database with this same schema.
-- Run for all clinics with: npm run db:migrate

-- Seat counter per day + slot. Booking reserves a seat with ONE atomic
-- statement against this row, so two patients can never take the last seat.
--   booked = seats currently taken (goes down on cancel)
--   issued = tokens handed out so far (never goes down, so tokens stay unique)
CREATE TABLE IF NOT EXISTS slot_counters (
  date    date    NOT NULL,
  slot    text    NOT NULL CHECK (slot IN ('morning', 'afternoon', 'evening')),
  booked  integer NOT NULL DEFAULT 0 CHECK (booked >= 0),
  issued  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (date, slot)
);

CREATE TABLE IF NOT EXISTS appointments (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  date             date        NOT NULL,
  slot             text        NOT NULL CHECK (slot IN ('morning', 'afternoon', 'evening')),
  token            integer     NOT NULL,
  name             text        NOT NULL,
  phone            text        NOT NULL,           -- 12-digit WhatsApp format, e.g. 919876543210
  problem          text        NOT NULL,
  photo_key        text,                           -- R2 object key; the photo itself never touches the DB
  status           text        NOT NULL DEFAULT 'booked'
                   CHECK (status IN ('booked', 'arrived', 'done', 'cancelled')),
  reminder_sent_at timestamptz,
  confirmed_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (date, slot, token)
);

CREATE INDEX IF NOT EXISTS appointments_date_idx  ON appointments (date, slot, token);
CREATE INDEX IF NOT EXISTS appointments_phone_idx ON appointments (phone, date);

CREATE TABLE IF NOT EXISTS staff_users (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text        NOT NULL UNIQUE,
  name          text        NOT NULL,
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gallery_items (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title      text        NOT NULL,
  before_key text        NOT NULL,
  after_key  text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
