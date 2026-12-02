CREATE TABLE "book_categories" (
	"book_id" integer NOT NULL,
	"category_id" integer NOT NULL,
	CONSTRAINT "book_categories_book_id_category_id_pk" PRIMARY KEY("book_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"name" varchar(80) NOT NULL,
	"user_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "book_categories" ADD CONSTRAINT "book_categories_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_categories" ADD CONSTRAINT "book_categories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "book_categories_category_idx" ON "book_categories" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_user_name_key" ON "categories" USING btree ("user_id",lower("name"));--> statement-breakpoint
-- Copy each book's categories into the new tables.
-- Names that differ only in capital letters become one category, using the
-- most common spelling.
INSERT INTO "categories" ("user_id", "name")
SELECT DISTINCT ON (user_id, lower(name)) user_id, name
FROM (
  SELECT b.user_id, left(regexp_replace(trim(c), '\s+', ' ', 'g'), 80) AS name, count(*) AS uses
  FROM "books" b, unnest(b.categories) AS c
  WHERE trim(c) <> ''
  GROUP BY 1, 2
) named
ORDER BY user_id, lower(name), uses DESC, name;--> statement-breakpoint
INSERT INTO "book_categories" ("book_id", "category_id")
SELECT DISTINCT b.id, cat.id
FROM "books" b
CROSS JOIN LATERAL unnest(b.categories) AS c
JOIN "categories" cat
  ON cat.user_id = b.user_id
  AND lower(cat.name) = lower(left(regexp_replace(trim(c), '\s+', ' ', 'g'), 80));
