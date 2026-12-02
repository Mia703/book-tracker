import Papa from "papaparse";
import { getCurrentUser } from "@/lib/auth";
import { FORMAT_LABELS, RATING_LABELS, SHELF_LABELS, type LibraryBook } from "@/lib/books";
import { TEMPLATE_COLUMNS } from "@/lib/import";
import { getLibrary } from "@/lib/library";

/** Values as they'd be typed into the import template, so the CSV re-imports as-is. */
function toTemplateRow(book: LibraryBook) {
  const values: Record<(typeof TEMPLATE_COLUMNS)[number]["key"], string> = {
    title: book.title,
    shelf: SHELF_LABELS[book.shelf],
    format: book.format ? FORMAT_LABELS[book.format] : "",
    subtitle: book.subtitle ?? "",
    authors: book.authors.join(", "),
    description: book.description ?? "",
    categories: book.categories.join(", "),
    isbn: book.isbn ?? "",
    bookImage: book.bookImage ?? "",
    pageCount: book.pageCount?.toString() ?? "",
    publisher: book.publisher ?? "",
    publishedDate: book.publishedDate ?? "",
    startDate: book.startDate ?? "",
    endDate: book.endDate ?? "",
    rating: book.rating ? RATING_LABELS[book.rating] : "",
    comments: book.comments ?? "",
  };
  return Object.fromEntries(TEMPLATE_COLUMNS.map((c) => [c.heading, values[c.key]]));
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to export your library.", { status: 401 });

  const format = new URL(request.url).searchParams.get("format") === "json" ? "json" : "csv";
  const library = await getLibrary(user.id);
  const date = new Date().toISOString().slice(0, 10);
  const headers = {
    "Content-Disposition": `attachment; filename="shelf-library-${date}.${format}"`,
    "Cache-Control": "no-store",
  };

  if (format === "json") {
    const body = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        account: { firstName: user.firstName, lastName: user.lastName, email: user.email },
        books: library,
      },
      null,
      2,
    );
    return new Response(body, { headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
  }

  // A byte-order mark so Excel opens accented characters correctly.
  const csv = "﻿" + Papa.unparse(library.map(toTemplateRow), { columns: TEMPLATE_COLUMNS.map((c) => c.heading) });
  return new Response(csv, { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
}
