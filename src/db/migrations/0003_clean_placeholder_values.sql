-- The live column is already varchar(255); this keeps the schema files in step.
ALTER TABLE "books" ALTER COLUMN "isbn" SET DATA TYPE varchar(255);--> statement-breakpoint
-- The old Google Books flow saved made-up "fake-…" ISBNs and page counts of 0
-- when it had no real value. Store those as empty instead.
UPDATE "books" SET "isbn" = NULL WHERE "isbn" LIKE 'fake-%';--> statement-breakpoint
UPDATE "books" SET "page_count" = NULL WHERE "page_count" <= 0;
