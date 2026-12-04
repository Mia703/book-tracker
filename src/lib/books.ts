/**
 * Shared book types, labels and validation. Used by both the browser (form
 * checks) and the server (the final say before anything is saved), so it must
 * not import anything server-only.
 */

export const SHELVES = ["reading", "wishlist", "finished", "dnf"] as const;
export const FORMATS = ["paper", "e-book", "audio", "library loan"] as const;
export const RATINGS = [
  "masterpiece",
  "great",
  "good",
  "average",
  "appalling",
] as const;

export type Shelf = (typeof SHELVES)[number];
export type Format = (typeof FORMATS)[number];
export type Rating = (typeof RATINGS)[number];

/** Order shelves appear in tabs, pills and dropdowns. */
export const SHELF_ORDER: Shelf[] = ["wishlist", "reading", "finished", "dnf"];

export const SHELF_LABELS: Record<Shelf, string> = {
  reading: "Reading",
  wishlist: "Wish List",
  finished: "Finished",
  dnf: "DNF",
};

/**
 * Accessible names. They start with the visible label so voice control still
 * works (WCAG 2.5.3), then spell out the abbreviation.
 */
export const SHELF_FULL_LABELS: Record<Shelf, string> = {
  ...SHELF_LABELS,
  dnf: "DNF (Did Not Finish)",
};

export const FORMAT_LABELS: Record<Format, string> = {
  paper: "Paper",
  "e-book": "E-book",
  audio: "Audio",
  "library loan": "Library loan",
};

export const RATING_LABELS: Record<Rating, string> = {
  masterpiece: "Masterpiece",
  great: "Great",
  good: "Good",
  average: "Average",
  appalling: "Appalling",
};

export const RATING_SCORES: Record<Rating, number> = {
  masterpiece: 5,
  great: 4,
  good: 3,
  average: 2,
  appalling: 1,
};

export function ratingText(rating: Rating) {
  return `${RATING_LABELS[rating]}, ${RATING_SCORES[rating]} of 5`;
}

/** A book with its reading record, as sent to the browser. Dates are YYYY-MM-DD. */
export type LibraryBook = {
  id: number;
  title: string;
  subtitle: string | null;
  authors: string[];
  description: string | null;
  categories: string[];
  isbn: string | null;
  bookImage: string | null;
  pageCount: number | null;
  publishedDate: string | null;
  publisher: string | null;
  shelf: Shelf;
  format: Format | null;
  rating: Rating | null;
  startDate: string | null;
  endDate: string | null;
  comments: string | null;
  createdAt: string;
};

/** What the add/edit form and the importer send. Everything is a string or list. */
export type BookFormValues = {
  title: string;
  subtitle: string;
  authors: string;
  description: string;
  categories: string;
  isbn: string;
  bookImage: string;
  pageCount: string;
  publishedDate: string;
  publisher: string;
  shelf: string;
  format: string;
  rating: string;
  startDate: string;
  endDate: string;
  comments: string;
};

/** A validated book, ready to save. */
export type BookInput = {
  title: string;
  subtitle: string | null;
  authors: string[];
  description: string | null;
  categories: string[];
  isbn: string | null;
  bookImage: string | null;
  pageCount: number | null;
  publishedDate: string | null;
  publisher: string | null;
  shelf: Shelf;
  format: Format;
  rating: Rating | null;
  startDate: string | null;
  endDate: string | null;
  comments: string | null;
};

/** A category with how many of the user's books are in it. */
export type CategorySummary = { id: number; name: string; count: number };

export type FieldErrors = Partial<Record<keyof BookFormValues, string>>;

export type ValidationResult =
  | { ok: true; value: BookInput }
  | { ok: false; errors: FieldErrors };

export const EMPTY_FORM: BookFormValues = {
  title: "",
  subtitle: "",
  authors: "",
  description: "",
  categories: "",
  isbn: "",
  bookImage: "",
  pageCount: "",
  publishedDate: "",
  publisher: "",
  shelf: "",
  format: "",
  rating: "",
  startDate: "",
  endDate: "",
  comments: "",
};

export function bookToFormValues(book: LibraryBook): BookFormValues {
  return {
    title: book.title,
    subtitle: book.subtitle ?? "",
    authors: book.authors.join(", "),
    description: book.description ?? "",
    categories: book.categories.join(", "),
    isbn: book.isbn ?? "",
    bookImage: book.bookImage ?? "",
    pageCount: book.pageCount?.toString() ?? "",
    publishedDate: book.publishedDate ?? "",
    publisher: book.publisher ?? "",
    shelf: book.shelf,
    format: book.format ?? "",
    rating: book.rating ?? "",
    startDate: book.startDate ?? "",
    endDate: book.endDate ?? "",
    comments: book.comments ?? "",
  };
}

/** Does this shelf use a start date / end date / rating? */
export function shelfUses(shelf: string) {
  return {
    startDate: shelf === "reading" || shelf === "finished" || shelf === "dnf",
    endDate: shelf === "finished" || shelf === "dnf",
    rating: shelf !== "wishlist" && shelf !== "",
  };
}

export function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export const MAX_CATEGORY_LENGTH = 80;

/** Tidies a category name: trims it and collapses runs of spaces. */
export function cleanCategoryName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

/** Category names from a comma list, tidied, with repeats (ignoring case) removed. */
export function splitCategories(value: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of value.split(",")) {
    const name = cleanCategoryName(raw);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    result.push(name);
  }
  return result;
}

/** A problem with a category name, or null if it's fine. */
export function categoryNameProblem(name: string) {
  if (!name) return "Enter a category name.";
  if (name.includes(",")) return "Category names can't contain commas.";
  if (name.length > MAX_CATEGORY_LENGTH) return `Keep category names under ${MAX_CATEGORY_LENGTH} characters.`;
  return null;
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Key used to spot the same book twice: title plus first author, ignoring case. */
export function duplicateKey(title: string, authors: string[]) {
  const clean = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  return `${clean(title)}|${clean(authors[0] ?? "")}`;
}

const LIMITS = {
  title: 255,
  subtitle: 255,
  publisher: 255,
  isbn: 32,
  bookImage: 2000,
  description: 10000,
  comments: 10000,
};

export function validateBook(raw: BookFormValues): ValidationResult {
  const errors: FieldErrors = {};
  const text = (key: keyof BookFormValues) => (raw[key] ?? "").toString().trim();
  const optional = (key: keyof BookFormValues) => text(key) || null;

  const title = text("title");
  if (!title) errors.title = "Enter a title.";

  for (const [key, max] of Object.entries(LIMITS) as [
    keyof typeof LIMITS,
    number,
  ][]) {
    if (text(key).length > max) errors[key] = `Keep this under ${max} characters.`;
  }

  const bookImage = optional("bookImage");
  if (bookImage && !/^https?:\/\/\S+$/i.test(bookImage)) {
    errors.bookImage = "Enter a web address starting with https://";
  }

  let pageCount: number | null = null;
  if (text("pageCount")) {
    pageCount = Number(text("pageCount"));
    if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 100000) {
      errors.pageCount = "Enter a whole number of pages.";
    }
  }

  const shelf = text("shelf") as Shelf;
  if (!SHELVES.includes(shelf)) errors.shelf = "Choose a shelf.";

  const format = text("format") as Format;
  if (!FORMATS.includes(format)) errors.format = "Choose a format.";

  const rating = (optional("rating") as Rating | null) ?? null;
  if (rating && !RATINGS.includes(rating)) errors.rating = "Choose a rating from the list.";

  for (const key of ["publishedDate", "startDate", "endDate"] as const) {
    if (text(key) && !isIsoDate(text(key))) errors[key] = "Enter a valid date.";
  }

  // Dates that don't apply to the chosen shelf are cleared, not rejected.
  const uses = shelfUses(shelf);
  const startDate = uses.startDate ? optional("startDate") : null;
  const endDate = uses.endDate ? optional("endDate") : null;
  if (startDate && endDate && !errors.startDate && !errors.endDate && endDate < startDate) {
    errors.endDate = "The end date can't be before the start date.";
  }

  const categories = splitCategories(text("categories"));
  const longCategory = categories.find((name) => name.length > MAX_CATEGORY_LENGTH);
  if (longCategory) errors.categories = `Keep each category under ${MAX_CATEGORY_LENGTH} characters.`;
  else if (categories.length > 30) errors.categories = "Use 30 categories or fewer.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      title,
      subtitle: optional("subtitle"),
      authors: splitList(text("authors")),
      description: optional("description"),
      categories,
      isbn: optional("isbn"),
      bookImage,
      pageCount,
      publishedDate: optional("publishedDate"),
      publisher: optional("publisher"),
      shelf,
      format,
      rating: uses.rating ? rating : null,
      startDate,
      endDate,
      comments: optional("comments"),
    },
  };
}

/** Formats a YYYY-MM-DD date for display, e.g. "12 Nov 2026". */
export function formatDate(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

/** Today's date as YYYY-MM-DD in the current device's time zone. */
export function today() {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
