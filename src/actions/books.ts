"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/drizzle";
import { bookCategories, books, categories, readingProgress } from "@/db/schema";
import { requireUserForAction } from "@/lib/auth";
import {
  FORMATS,
  SHELVES,
  categoryNameProblem,
  cleanCategoryName,
  duplicateKey,
  isIsoDate,
  validateBook,
  type BookFormValues,
  type FieldErrors,
  type Format,
  type Shelf,
} from "@/lib/books";
import {
  addCategoriesStatement,
  fromDay,
  getDuplicateKeys,
  insertBookStatement,
  updateBookStatements,
} from "@/lib/library";

export type SaveBookResult =
  | { ok: true; bookId: number }
  | { ok: false; errors?: FieldErrors; message: string };

const DUPLICATE_MESSAGE = "This book is already in your library.";

async function ownsBook(userId: number, bookId: number) {
  const [row] = await db
    .select({ id: books.id })
    .from(books)
    .where(and(eq(books.id, bookId), eq(books.userId, userId)));
  return !!row;
}

export async function createBook(values: BookFormValues): Promise<SaveBookResult> {
  const user = await requireUserForAction();
  const result = validateBook(values);
  if (!result.ok) return { ok: false, errors: result.errors, message: "Check the highlighted fields." };

  const existing = await getDuplicateKeys(user.id);
  if (existing.has(duplicateKey(result.value.title, result.value.authors))) {
    return { ok: false, errors: { title: DUPLICATE_MESSAGE }, message: DUPLICATE_MESSAGE };
  }

  const inserted = await insertBookStatement(user.id, result.value);
  revalidatePath("/library");
  revalidatePath("/stats");
  return { ok: true, bookId: Number(inserted.rows[0].book_id) };
}

export async function updateBook(bookId: number, values: BookFormValues): Promise<SaveBookResult> {
  const user = await requireUserForAction();
  if (!(await ownsBook(user.id, bookId))) return { ok: false, message: "That book couldn't be found." };

  const result = validateBook(values);
  if (!result.ok) return { ok: false, errors: result.errors, message: "Check the highlighted fields." };

  const existing = await getDuplicateKeys(user.id, bookId);
  if (existing.has(duplicateKey(result.value.title, result.value.authors))) {
    return { ok: false, errors: { title: DUPLICATE_MESSAGE }, message: DUPLICATE_MESSAGE };
  }

  await db.batch(updateBookStatements(user.id, bookId, result.value));
  revalidatePath("/library");
  revalidatePath("/stats");
  return { ok: true, bookId };
}

/**
 * Moves a book to another shelf. Fills in today's date (from the browser) as
 * the start date when moving to Reading, and as the end date when moving to
 * Finished or DNF, if those dates are empty.
 */
export async function moveBook(
  bookId: number,
  shelf: Shelf,
  localToday: string,
): Promise<{ ok: boolean; message: string }> {
  const user = await requireUserForAction();
  if (!SHELVES.includes(shelf) || !isIsoDate(localToday)) {
    return { ok: false, message: "That shelf isn't valid." };
  }

  const [current] = await db
    .select({ startDate: readingProgress.startDate, endDate: readingProgress.endDate })
    .from(readingProgress)
    .where(and(eq(readingProgress.bookId, bookId), eq(readingProgress.userId, user.id)));
  if (!current) return { ok: false, message: "That book couldn't be found." };

  const startDate =
    shelf !== "wishlist" && !current.startDate ? fromDay(localToday) : current.startDate;
  const endDate =
    (shelf === "finished" || shelf === "dnf") && !current.endDate
      ? fromDay(localToday)
      : current.endDate;

  await db
    .update(readingProgress)
    .set({ readingProgress: shelf, startDate, endDate, updatedAt: new Date() })
    .where(and(eq(readingProgress.bookId, bookId), eq(readingProgress.userId, user.id)));

  revalidatePath("/library");
  revalidatePath("/stats");
  return { ok: true, message: "Moved." };
}

export async function deleteBook(bookId: number): Promise<{ ok: boolean; message: string }> {
  const user = await requireUserForAction();
  // The reading record is removed with it (ON DELETE CASCADE).
  const deleted = await db
    .delete(books)
    .where(and(eq(books.id, bookId), eq(books.userId, user.id)))
    .returning({ id: books.id });
  if (deleted.length === 0) return { ok: false, message: "That book couldn't be found." };

  revalidatePath("/library");
  revalidatePath("/stats");
  return { ok: true, message: "Book deleted." };
}

// ---------- Bulk edits ----------

export type BulkResult = { ok: boolean; message: string };

const MAX_BULK = 2000;

/** Checks a list of book ids from the browser. */
function cleanIds(ids: unknown): number[] | null {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_BULK) return null;
  if (!ids.every((id) => Number.isSafeInteger(id) && id > 0)) return null;
  return [...new Set(ids as number[])];
}

const plural = (n: number) => `${n} ${n === 1 ? "book" : "books"}`;

function bulkDone(message: string): BulkResult {
  revalidatePath("/library");
  revalidatePath("/stats");
  return { ok: true, message };
}

const NO_BOOKS: BulkResult = { ok: false, message: "Choose at least one book." };

/** Moves books to a shelf, filling in empty start and end dates the same way moveBook does. */
export async function bulkMove(ids: number[], shelf: Shelf, localToday: string): Promise<BulkResult> {
  const user = await requireUserForAction();
  const bookIds = cleanIds(ids);
  if (!bookIds) return NO_BOOKS;
  if (!SHELVES.includes(shelf) || !isIsoDate(localToday)) return { ok: false, message: "That shelf isn't valid." };

  const day = fromDay(localToday);
  const fillStart = shelf !== "wishlist";
  const fillEnd = shelf === "finished" || shelf === "dnf";
  const updated = await db
    .update(readingProgress)
    .set({
      readingProgress: shelf,
      startDate: fillStart ? sql`coalesce(${readingProgress.startDate}, ${day})` : sql`${readingProgress.startDate}`,
      endDate: fillEnd ? sql`coalesce(${readingProgress.endDate}, ${day})` : sql`${readingProgress.endDate}`,
      updatedAt: new Date(),
    })
    .where(and(eq(readingProgress.userId, user.id), inArray(readingProgress.bookId, bookIds)))
    .returning({ id: readingProgress.id });
  return bulkDone(`Moved ${plural(updated.length)}.`);
}

export async function bulkSetFormat(ids: number[], format: Format): Promise<BulkResult> {
  const user = await requireUserForAction();
  const bookIds = cleanIds(ids);
  if (!bookIds) return NO_BOOKS;
  if (!FORMATS.includes(format)) return { ok: false, message: "That format isn't valid." };

  const updated = await db
    .update(readingProgress)
    .set({ readingFormat: format, updatedAt: new Date() })
    .where(and(eq(readingProgress.userId, user.id), inArray(readingProgress.bookId, bookIds)))
    .returning({ id: readingProgress.id });
  return bulkDone(`Changed the format of ${plural(updated.length)}.`);
}

/** Adds books to a category by name, creating the category if it's new. */
export async function bulkAddCategory(ids: number[], rawName: string): Promise<BulkResult> {
  const user = await requireUserForAction();
  const bookIds = cleanIds(ids);
  if (!bookIds) return NO_BOOKS;
  const name = cleanCategoryName(String(rawName ?? ""));
  const problem = categoryNameProblem(name);
  if (problem) return { ok: false, message: problem };

  await addCategoriesStatement(user.id, bookIds, [name]);
  // Report the category's saved spelling, which may differ in capital letters.
  const [saved] = await db
    .select({ name: categories.name })
    .from(categories)
    .where(and(eq(categories.userId, user.id), sql`lower(${categories.name}) = lower(${name})`));
  return bulkDone(`Added ${plural(bookIds.length)} to ${saved?.name ?? name}.`);
}

export async function bulkRemoveCategory(ids: number[], categoryId: number): Promise<BulkResult> {
  const user = await requireUserForAction();
  const bookIds = cleanIds(ids);
  if (!bookIds) return NO_BOOKS;

  const [category] = await db
    .select({ name: categories.name })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, user.id)));
  if (!category) return { ok: false, message: "That category couldn't be found." };

  const removed = await db
    .delete(bookCategories)
    .where(and(eq(bookCategories.categoryId, categoryId), inArray(bookCategories.bookId, bookIds)))
    .returning({ id: bookCategories.bookId });
  return bulkDone(`Removed ${plural(removed.length)} from ${category.name}.`);
}

export async function bulkDelete(ids: number[]): Promise<BulkResult> {
  const user = await requireUserForAction();
  const bookIds = cleanIds(ids);
  if (!bookIds) return NO_BOOKS;

  // Reading records and category links go with them (ON DELETE CASCADE).
  const deleted = await db
    .delete(books)
    .where(and(eq(books.userId, user.id), inArray(books.id, bookIds)))
    .returning({ id: books.id });
  return bulkDone(`Deleted ${plural(deleted.length)}.`);
}
