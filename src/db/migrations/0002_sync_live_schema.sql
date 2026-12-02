-- Brings the migration history in line with the live database, which already
-- had these changes applied with `drizzle-kit push`. Every statement is safe to
-- run more than once.
ALTER TABLE "reading_progress" ALTER COLUMN "reading_format" DROP NOT NULL;--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reading_progress_book_id_key') THEN
		ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_book_id_key" UNIQUE("book_id");
	END IF;
END $$;--> statement-breakpoint
-- Every book needs a reading record to appear in the library. Books without
-- one are placed on the Wish list.
INSERT INTO "reading_progress" ("reading_progress", "book_id", "user_id")
SELECT 'wishlist', b."id", b."user_id"
FROM "books" b
WHERE NOT EXISTS (SELECT 1 FROM "reading_progress" r WHERE r."book_id" = b."id");
