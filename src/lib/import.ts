import ExcelJS from "exceljs";
import Papa from "papaparse";
import {
  EMPTY_FORM,
  FORMATS,
  RATINGS,
  SHELVES,
  type BookFormValues,
  type Format,
  type Rating,
  type Shelf,
} from "./books";

/** Column headings for the Shelf template and CSV export, in order. */
export const TEMPLATE_COLUMNS = [
  { heading: "Title", key: "title", required: true },
  { heading: "Shelf", key: "shelf", required: true },
  { heading: "Format", key: "format", required: true },
  { heading: "Subtitle", key: "subtitle" },
  { heading: "Authors", key: "authors" },
  { heading: "Description", key: "description" },
  { heading: "Categories", key: "categories" },
  { heading: "ISBN", key: "isbn" },
  { heading: "Cover image URL", key: "bookImage" },
  { heading: "Page count", key: "pageCount" },
  { heading: "Publisher", key: "publisher" },
  { heading: "Published date", key: "publishedDate" },
  { heading: "Start date", key: "startDate" },
  { heading: "End date", key: "endDate" },
  { heading: "Rating", key: "rating" },
  { heading: "Comments", key: "comments" },
] as const satisfies readonly { heading: string; key: keyof BookFormValues; required?: boolean }[];

export const MAX_IMPORT_ROWS = 2000;

export type ImportSource = "shelf" | "goodreads" | "backup";
type Row = Record<string, string>;

const normalise = (value: string) => value.trim().toLowerCase().replace(/[\s_-]+/g, "");

const SHELF_ALIASES: Record<string, Shelf> = {
  reading: "reading",
  currentlyreading: "reading",
  wishlist: "wishlist",
  toread: "wishlist",
  wanttoread: "wishlist",
  finished: "finished",
  read: "finished",
  dnf: "dnf",
  didnotfinish: "dnf",
};

const FORMAT_ALIASES: Record<string, Format> = {
  paper: "paper",
  paperback: "paper",
  hardcover: "paper",
  hardback: "paper",
  print: "paper",
  massmarketpaperback: "paper",
  ebook: "e-book",
  kindle: "e-book",
  kindleedition: "e-book",
  audio: "audio",
  audiobook: "audio",
  audibleaudio: "audio",
  audiocd: "audio",
  libraryloan: "library loan",
};

const RATING_ALIASES: Record<string, Rating> = {
  ...Object.fromEntries(RATINGS.map((r) => [r, r])),
  "5": "masterpiece",
  "4": "great",
  "3": "good",
  "2": "average",
  "1": "appalling",
};

/** Maps a value to an allowed one. Unknown values are kept so validation can flag them. */
function mapValue<T extends string>(value: string, aliases: Record<string, T>, allowed: readonly T[]) {
  if (!value.trim()) return "";
  const match = aliases[normalise(value)];
  if (match) return match;
  return allowed.includes(value as T) ? value : `invalid:${value}`;
}

/** Accepts YYYY-MM-DD, YYYY/MM/DD and full ISO timestamps. Anything else is flagged. */
function mapDate(value: string) {
  const v = value.trim();
  if (!v) return "";
  const match = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!match) return `invalid:${v}`;
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
}

/** Reads a JSON list like ["a","b"] from the old backup, or a comma list. */
function mapList(value: string) {
  const v = value.trim();
  if (v.startsWith("[")) {
    try {
      const list = JSON.parse(v);
      if (Array.isArray(list)) return list.map(String);
    } catch {
      // Fall through to the plain value.
    }
  }
  return v ? [v] : [];
}

function cleanGoodreadsIsbn(value: string) {
  return value.replace(/^="?|"$/g, "").trim();
}

function detectSource(headings: string[]): ImportSource {
  const set = new Set(headings.map(normalise));
  if (set.has("exclusiveshelf")) return "goodreads";
  if (set.has("readingprogress") && set.has("readingformat")) return "backup";
  return "shelf";
}

function fromShelfRow(row: Row): BookFormValues {
  const get = (heading: string) => {
    const key = Object.keys(row).find((k) => normalise(k) === normalise(heading));
    return key ? row[key].trim() : "";
  };
  const values = { ...EMPTY_FORM };
  for (const column of TEMPLATE_COLUMNS) values[column.key] = get(column.heading);
  values.shelf = mapValue(values.shelf, SHELF_ALIASES, SHELVES);
  values.format = mapValue(values.format, FORMAT_ALIASES, FORMATS);
  values.rating = mapValue(values.rating, RATING_ALIASES, RATINGS);
  values.publishedDate = mapDate(values.publishedDate);
  values.startDate = mapDate(values.startDate);
  values.endDate = mapDate(values.endDate);
  return values;
}

function fromGoodreadsRow(row: Row): BookFormValues {
  const authors = [row["Author"], ...(row["Additional Authors"] ?? "").split(",")]
    .map((a) => (a ?? "").trim())
    .filter(Boolean);
  const shelf = normalise(row["Exclusive Shelf"] ?? "");
  const rating = row["My Rating"] && row["My Rating"] !== "0" ? row["My Rating"] : "";
  return {
    ...EMPTY_FORM,
    title: (row["Title"] ?? "").trim(),
    authors: authors.join(", "),
    isbn: cleanGoodreadsIsbn(row["ISBN13"] || row["ISBN"] || ""),
    publisher: (row["Publisher"] ?? "").trim(),
    pageCount: (row["Number of Pages"] ?? "").trim(),
    shelf:
      SHELF_ALIASES[shelf] ?? (shelf.includes("dnf") || shelf.includes("didnotfinish") ? "dnf" : "wishlist"),
    // Goodreads has no reading format, so books default to Paper unless the
    // edition's binding says otherwise.
    format: FORMAT_ALIASES[normalise(row["Binding"] ?? "")] ?? "paper",
    rating: mapValue(rating, RATING_ALIASES, RATINGS),
    endDate: mapDate(row["Date Read"] ?? ""),
    comments: (row["My Review"] ?? "").replace(/<br\s*\/?>/gi, "\n").trim(),
  };
}

function fromBackupRow(row: Row): BookFormValues {
  return {
    ...EMPTY_FORM,
    title: (row.title ?? "").trim(),
    subtitle: (row.subtitle ?? "").trim(),
    authors: mapList(row.authors ?? "").join(", "),
    description: (row.description ?? "").trim(),
    categories: mapList(row.categories ?? "").join(", "),
    isbn: (row.isbn ?? "").trim(),
    bookImage: mapList(row.bookImage ?? "")[0] ?? "",
    pageCount: (row.pageCount ?? "").trim(),
    publisher: (row.publisher ?? "").trim(),
    publishedDate: mapDate(row.publishedDate ?? ""),
    shelf: mapValue(row.readingProgress ?? "", SHELF_ALIASES, SHELVES),
    format: mapValue(row.readingFormat ?? "", FORMAT_ALIASES, FORMATS),
    rating: mapValue(row.rating ?? "", RATING_ALIASES, RATINGS),
    startDate: mapDate(row.startDate ?? ""),
    endDate: mapDate(row.endDate ?? ""),
    comments: (row.comments ?? "").trim(),
  };
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((part) => part.text).join("");
    if ("text" in value) return String(value.text);
    if ("result" in value) return cellToString(value.result as ExcelJS.CellValue);
    if ("error" in value) return "";
  }
  return String(value);
}

async function readRows(file: File): Promise<Row[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await file.arrayBuffer());
    const sheet = workbook.worksheets[0];
    if (!sheet) return [];
    const headings: string[] = [];
    sheet.getRow(1).eachCell((cell, col) => (headings[col] = cellToString(cell.value).trim()));
    const rows: Row[] = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const record: Row = {};
      headings.forEach((heading, col) => {
        if (heading) record[heading] = cellToString(row.getCell(col).value);
      });
      if (Object.values(record).some((v) => v.trim())) rows.push(record);
    });
    return rows;
  }
  if (name.endsWith(".csv")) {
    const text = (await file.text()).replace(/^﻿/, "");
    return Papa.parse<Row>(text, { header: true, skipEmptyLines: "greedy" }).data;
  }
  throw new Error("Choose an Excel (.xlsx) or CSV file.");
}

/** Treats placeholder values from older exports (page count 0, "fake-" ISBNs) as blank. */
function tidy(values: BookFormValues): BookFormValues {
  return {
    ...values,
    pageCount: values.pageCount.trim() === "0" ? "" : values.pageCount,
    isbn: values.isbn.startsWith("fake-") ? "" : values.isbn,
  };
}

/** Reads an uploaded file into form values, one per book, plus which layout it was. */
export async function parseImportFile(file: File) {
  const rows = await readRows(file);
  if (rows.length === 0) throw new Error("That file has no books in it.");
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new Error(`That file has ${rows.length} rows. Import up to ${MAX_IMPORT_ROWS} at a time.`);
  }
  const headings = Object.keys(rows[0]);
  const source = detectSource(headings);
  if (source === "shelf") {
    const present = new Set(headings.map(normalise));
    const missing = TEMPLATE_COLUMNS.filter((c) => "required" in c && !present.has(normalise(c.heading)));
    if (missing.length > 0) {
      throw new Error(`The first row is missing these columns: ${missing.map((c) => c.heading).join(", ")}.`);
    }
  }
  const convert = source === "goodreads" ? fromGoodreadsRow : source === "backup" ? fromBackupRow : fromShelfRow;
  return { source, rows: rows.map((row) => tidy(convert(row))) };
}
