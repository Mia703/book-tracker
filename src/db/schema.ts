import { sql } from "drizzle-orm";
import {
  bigserial,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

/** ============ ENUMS =  domain constraints */
export const readingStatusEnum = pgEnum("reading_status", [
  "reading",
  "finished",
  "dnf",
  "wishlist",
]);

export const readingFormatEnum = pgEnum("reading_format", [
  "e-book",
  "paper",
  "library loan",
  "audio",
]);

export const ratingEnum = pgEnum("rating", [
  "masterpiece",
  "great",
  "good",
  "average",
  "appalling",
]);

/** ============ TABLES = table definitions */
export const users = pgTable("users", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const books = pgTable("books", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  subtitle: varchar("subtitle", { length: 255 }),
  authors: text("authors").array(),
  description: text("description"),
  // No longer used: categories now live in the categories tables below. Kept
  // until the rebuild is deployed so the live app keeps working; drop it then.
  legacyCategories: text("categories").array(),
  isbn: varchar("isbn", { length: 255 }),
  bookImage: text("book_image"),
  pageCount: integer("page_count"),
  publishedDate: timestamp("published_date"),
  publisher: varchar("publisher", { length: 255 }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const readingProgress = pgTable("reading_progress", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  readingProgress: readingStatusEnum("reading_progress").notNull(),
  rating: ratingEnum("rating"),
  // Nullable: some older records were saved without a format. New books
  // must still choose one (enforced in src/lib/books.ts).
  readingFormat: readingFormatEnum("reading_format"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  comments: text("comments"),
  // One reading record per book.
  bookId: integer("book_id")
    .notNull()
    .unique("reading_progress_book_id_key")
    .references(() => books.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** A user's categories. Names are unique per user, ignoring capital letters. */
export const categories = pgTable(
  "categories",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    name: varchar("name", { length: 80 }).notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("categories_user_name_key").on(t.userId, sql`lower(${t.name})`)],
);

/** Which categories each book is in. */
export const bookCategories = pgTable(
  "book_categories",
  {
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.bookId, t.categoryId] }), index("book_categories_category_idx").on(t.categoryId)],
);
