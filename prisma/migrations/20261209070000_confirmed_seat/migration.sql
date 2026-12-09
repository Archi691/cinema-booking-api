CREATE UNIQUE INDEX "bookings_confirmed_seat_key"
ON "bookings" ("screening_id", "row_number", "seat_number")
WHERE "status" = 'CONFIRMED';
