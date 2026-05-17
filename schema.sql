-- Reference SQL for the shops table.
-- This matches the Prisma schema exactly (Prisma maps camelCase fields to snake_case in PostgreSQL).
-- You can run this directly in the Supabase SQL editor as an alternative to `npx prisma db push`.

CREATE TABLE IF NOT EXISTS shops (
  id           TEXT        PRIMARY KEY,
  shop         TEXT        UNIQUE NOT NULL,
  access_token TEXT        NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger to auto-update updated_at on row changes
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER shops_updated_at
  BEFORE UPDATE ON shops
  FOR EACH ROW
  EXECUTE PROCEDURE update_updated_at_column();
