import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { bookCategories, books, categories, readingProgress } from "@/db/schema";
import { duplicateKey, type BookInput, type CategorySummary, type LibraryBook } from "./books";

/** YYYY-MM-DD for a stored timestamp. Stored dates are read as UTC. */
function toDay(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

/** Midnight UTC for a YYYY-MM-DD date, which reads back as the same day. */
export function fromDay(value: string | null) {
  return value ? new Date(`${value}T00:00:00Z`) : null;
}

/** Every book in a user's library with its reading record, newest first. */
export async function getLibrary(userId: number): Promise<LibraryBook[]> {
  const rows = await db
    .select({
      books,
      reading_progress: readingProgress,
      categories: sql<string[]>`coalesce((
        SELECT array_agg(c.name ORDER BY lower(c.name))
        FROM ${bookCategories} bc JOIN ${categories} c ON c.id = bc.category_id
        WHERE bc.book_id = ${books.id}
      ), '{}')`,
    })
    .from(books)
    .innerJoin(readingProgress, eq(readingProgress.bookId, books.id))
    .where(eq(books.userId, userId))
    .orderBy(desc(books.createdAt), desc(books.id));

  return rows.map(({ books: book, reading_progress: progress, categories: bookCategoryNames }) => ({
    id: book.id,
    title: book.title,
    subtitle: book.subtitle,
    authors: book.authors ?? [],
    description: book.description,
    categories: bookCategoryNames ?? [],
    isbn: book.isbn,
    bookImage: book.bookImage,
    pageCount: book.pageCount,
    publishedDate: toDay(book.publishedDate),
    publisher: book.publisher,
    shelf: progress.readingProgress,
    format: progress.readingFormat,
    rating: progress.rating,
    startDate: toDay(progress.startDate),
    endDate: toDay(progress.endDate),
    comments: progress.comments,
    createdAt: book.createdAt.toISOString(),
  }));
}

/** The user's categories with how many books are in each, A to Z. */
export async function getCategories(userId: number): Promise<CategorySummary[]> {
  const rows = await db
    .select({ id: categories.id, name: categories.name, count: sql<number>`count(${bookCategories.bookId})::int` })
    .from(categories)
    .leftJoin(bookCategories, eq(bookCategories.categoryId, categories.id))
    .where(eq(categories.userId, userId))
    .groupBy(categories.id)
    .orderBy(sql`lower(${categories.name})`);
  return rows;
}

/**
 * CTEs that find or create the user's categories with these names, ending in
 * `cat_ids (id)`. Names must already be tidied (see splitCategories).
 */
function categoryIdsCtes(userId: number, names: string[]) {
  return sql`
    names AS (
      SELECT DISTINCT ON (lower(n)) n FROM unnest(${sql.param(names)}::text[]) AS n
    ),
    new_cats AS (
      INSERT INTO categories (user_id, name)
      SELECT ${userId}, n FROM names
      ON CONFLICT (user_id, lower(name)) DO NOTHING
      RETURNING id
    ),
    cat_ids AS (
      SELECT id FROM new_cats
      UNION
      SELECT c.id FROM categories c JOIN names ON lower(c.name) = lower(names.n)
      WHERE c.user_id = ${userId}
    )`;
}

/** Puts books in categories by name, creating any categories that don't exist yet. */
export function addCategoriesStatement(userId: number, bookIds: number[], names: string[]) {
  return db.execute(sql`
    WITH ${categoryIdsCtes(userId, names)}
    INSERT INTO book_categories (book_id, category_id)
    SELECT b.id, cat_ids.id
    FROM books b, cat_ids
    WHERE b.user_id = ${userId} AND b.id = ANY(${sql.param(bookIds)}::int[])
    ON CONFLICT DO NOTHING
  `);
}

/** Duplicate keys for every book the user already has. */
export async function getDuplicateKeys(userId: number, exceptBookId?: number) {
  const rows = await db
    .select({ id: books.id, title: books.title, authors: books.authors })
    .from(books)
    .where(eq(books.userId, userId));
  return new Set(
    rows.filter((row) => row.id !== exceptBookId).map((row) => duplicateKey(row.title, row.authors ?? [])),
  );
}

/**
 * One statement that inserts a book and its reading record together, so a
 * book can never be saved without one. Batch several to import many at once.
 */
export function insertBookStatement(userId: number, input: BookInput) {
  return db.execute(sql`
    WITH new_book AS (
      INSERT INTO books (title, subtitle, authors, description, isbn,
        book_image, page_count, published_date, publisher, user_id)
      VALUES (${input.title}, ${input.subtitle}, ${sql.param(input.authors)}::text[], ${input.description},
        ${input.isbn}, ${input.bookImage}, ${input.pageCount},
        ${input.publishedDate}::timestamp, ${input.publisher}, ${userId})
      RETURNING id, user_id
    ),
    new_progress AS (
      INSERT INTO reading_progress (reading_progress, reading_format, rating, start_date,
        end_date, comments, book_id, user_id)
      SELECT ${input.shelf}::reading_status, ${input.format}::reading_format, ${input.rating}::rating,
        ${input.startDate}::timestamp, ${input.endDate}::timestamp, ${input.comments}, id, user_id
      FROM new_book
      RETURNING book_id
    ),
    ${categoryIdsCtes(userId, input.categories)},
    links AS (
      INSERT INTO book_categories (book_id, category_id)
      SELECT new_book.id, cat_ids.id FROM new_book, cat_ids
    )
    SELECT book_id FROM new_progress
  `);
}

/** Statements that update a book and its reading record. Run them with db.batch. */
export function updateBookStatements(userId: number, bookId: number, input: BookInput) {
  return [
    db
      .update(books)
      .set({
        title: input.title,
        subtitle: input.subtitle,
        authors: input.authors,
        description: input.description,
        isbn: input.isbn,
        bookImage: input.bookImage,
        pageCount: input.pageCount,
        publishedDate: fromDay(input.publishedDate),
        publisher: input.publisher,
      })
      .where(and(eq(books.id, bookId), eq(books.userId, userId))),
    db
      .update(readingProgress)
      .set({
        readingProgress: input.shelf,
        readingFormat: input.format,
        rating: input.rating,
        startDate: fromDay(input.startDate),
        endDate: fromDay(input.endDate),
        comments: input.comments,
        updatedAt: new Date(),
      })
      .where(and(eq(readingProgress.bookId, bookId), eq(readingProgress.userId, userId))),
    // Replace the book's categories with the ones in the form.
    db.delete(bookCategories).where(eq(bookCategories.bookId, bookId)),
    addCategoriesStatement(userId, [bookId], input.categories),
  ] as const;
}
