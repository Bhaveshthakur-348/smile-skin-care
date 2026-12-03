-- Home page "Signature treatments & programmes" cards, edited by staff at /admin/showcase/.
-- The background photo lives in R2 (<clinic>/showcase/<uuid>.<ext>); only its key is stored here.

CREATE TABLE IF NOT EXISTS showcase_items (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       text        NOT NULL CHECK (kind IN ('specialty', 'programme')),
  tag        text        NOT NULL,
  icon       text        NOT NULL,
  headline1  text        NOT NULL,
  headline2  text        NOT NULL DEFAULT '',
  summary    text        NOT NULL,
  benefits   text[]      NOT NULL DEFAULT '{}',
  duration   text        NOT NULL DEFAULT '',
  image_key  text,
  position   integer     NOT NULL DEFAULT 0,
  published  boolean     NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS showcase_items_order_idx ON showcase_items (kind, position);
