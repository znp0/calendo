BEGIN;

-- Install the UUID GiST operator class in a shared schema for schema-scoped migrations.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

ALTER TABLE "rooms"
  ADD CONSTRAINT "rooms_capacity_positive_check" CHECK ("capacity" > 0);

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_time_range_check" CHECK ("starts_at" < "ends_at");

-- Half-open ranges allow adjacent bookings, and only confirmed bookings occupy a room.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_confirmed_no_overlap_excl"
  EXCLUDE USING gist (
    "room_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  ) WHERE ("status" = 'CONFIRMED');

COMMIT;
