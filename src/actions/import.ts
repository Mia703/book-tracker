"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/drizzle";
import { requireUserForAction } from "@/lib/auth";
import {
  duplicateKey,
  splitList,
  validateBook,
  type BookFormValues,
  type FieldErrors,
} from "@/lib/books";
import { MAX_IMPORT_ROWS, parseImportFile, type ImportSource } from "@/lib/import";
import { getDuplicateKeys, insertBookStatement } from "@/lib/library";

export type PreviewRow = {
  /** Spreadsheet row number, counting the heading row as 1. */
  line: number;
  values: BookFormValues;
  status: "ready" | "duplicate" | "error";
  problems: string[];
};

export type PreviewResult =
  | { ok: true; source: ImportSource; rows: PreviewRow[] }
  | { ok: false; message: string };

const MAX_FILE_BYTES = 4 * 1024 * 1024;

const FIELD_NAMES: Partial<Record<keyof BookFormValues, string>> = {
  title: "Title",
  subtitle: "Subtitle",
  authors: "Authors",
  description: "Description",
  categories: "Categories",
  isbn: "ISBN",
  publisher: "Publisher",
  comments: "Comments",
  shelf: "Shelf",
  format: "Format",
  rating: "Rating",
  pageCount: "Page count",
  bookImage: "Cover image URL",
  publishedDate: "Published date",
  startDate: "Start date",
  endDate: "End date",
};

const HINTS: Partial<Record<keyof BookFormValues, string>> = {
  shelf: "Use Reading, Wish list, Finished or DNF.",
  format: "Use Paper, E-book, Audio or Library loan.",
  rating: "Use Masterpiece, Great, Good, Average or Appalling.",
  publishedDate: "Use YYYY-MM-DD.",
  startDate: "Use YYYY-MM-DD.",
  endDate: "Use YYYY-MM-DD.",
};

/** Turns validation errors into readable sentences for one spreadsheet row. */
function describeProblems(values: BookFormValues, errors: FieldErrors) {
  return (Object.entries(errors) as [keyof BookFormValues, string][]).map(([field, message]) => {
    const raw = values[field];
    const name = FIELD_NAMES[field] ?? field;
    if (raw.startsWith("invalid:")) {
      return `${name}: "${raw.slice(8)}" isn't recognised. ${HINTS[field] ?? ""}`.trim();
    }
    if (!raw && (field === "shelf" || field === "format" || field === "title")) {
      return `${name} is empty. ${HINTS[field] ?? ""}`.trim();
    }
    return `${name}: ${message}`;
  });
}

/** Step 1: read the file and report what would be imported. Saves nothing. */
export async function previewImport(formData: FormData): Promise<PreviewResult> {
  const user = await requireUserForAction();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a file to import." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: "That file is larger than 4 MB." };

  let parsed;
  try {
    parsed = await parseImportFile(file);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "That file couldn't be read." };
  }

  const seen = await getDuplicateKeys(user.id);
  const rows = parsed.rows.map((values, index): PreviewRow => {
    const line = index + 2;
    const result = validateBook(values);
    if (!result.ok) {
      return { line, values, status: "error", problems: describeProblems(values, result.errors) };
    }
    const key = duplicateKey(result.value.title, result.value.authors);
    if (seen.has(key)) {
      return { line, values, status: "duplicate", problems: ["Already in your library, or listed twice in this file."] };
    }
    seen.add(key);
    return { line, values, status: "ready", problems: [] };
  });

  return { ok: true, source: parsed.source, rows };
}

/** Step 2: save the books the person confirmed. Re-checks everything. */
export async function importBooks(
  rows: BookFormValues[],
): Promise<{ ok: boolean; imported: number; skipped: number; message: string }> {
  const user = await requireUserForAction();
  if (!Array.isArray(rows) || rows.length > MAX_IMPORT_ROWS) {
    return { ok: false, imported: 0, skipped: 0, message: "Nothing was imported. Try the file again." };
  }

  const seen = await getDuplicateKeys(user.id);
  const statements = [];
  let skipped = 0;
  for (const values of rows) {
    const result = validateBook(values);
    if (!result.ok) {
      skipped++;
      continue;
    }
    const key = duplicateKey(result.value.title, splitList(values.authors));
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    statements.push(insertBookStatement(user.id, result.value));
  }

  // Save in batches. Each batch is all-or-nothing.
  let imported = 0;
  for (let i = 0; i < statements.length; i += 100) {
    const batch = statements.slice(i, i + 100);
    await db.batch(batch as [(typeof batch)[number], ...typeof batch]);
    imported += batch.length;
  }

  revalidatePath("/library");
  revalidatePath("/stats");
  return {
    ok: true,
    imported,
    skipped,
    message: `Imported ${imported} ${imported === 1 ? "book" : "books"}${skipped ? `, skipped ${skipped}` : ""}.`,
  };
}
