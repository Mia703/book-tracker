"use client";

import { ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useId, useSyncExternalStore } from "react";
import {
  FORMAT_LABELS,
  SHELF_LABELS,
  SHELF_ORDER,
  formatDate,
  ratingText,
  type LibraryBook,
  type Shelf,
} from "@/lib/books";
import Cover from "./Cover";

type BookDetailsProps = {
  book: LibraryBook;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (shelf: Shelf) => void;
  /** Shown under the shelf dropdown, e.g. "Moved to Finished". */
  moveStatus?: string;
  busy?: boolean;
  /** Filters the library to a category. */
  onCategory: (name: string) => void;
  /** The category the library is filtered to, if any. */
  activeCategory?: string;
};

// Whether each section is open is remembered on this device, so collapsing
// Comments keeps it collapsed as you move between books.
const remembered = new Map<string, boolean>();
const listeners = new Set<() => void>();

function useRememberedOpen(key: string, fallback: boolean) {
  const open = useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => {
      if (remembered.has(key)) return remembered.get(key)!;
      try {
        const saved = localStorage.getItem(key);
        return saved === null ? fallback : saved === "1";
      } catch {
        return fallback;
      }
    },
    () => fallback,
  );
  function setOpen(next: boolean) {
    remembered.set(key, next);
    try {
      localStorage.setItem(key, next ? "1" : "0");
    } catch {
      // Not saved, but it still opens and closes.
    }
    listeners.forEach((listener) => listener());
  }
  return [open, setOpen] as const;
}

type CollapsibleProps = { title: string; storageKey: string; defaultOpen: boolean; children: React.ReactNode };

/** A section with a heading you can click (or press Enter on) to show or hide it. */
function Collapsible({ title, storageKey, defaultOpen, children }: CollapsibleProps) {
  const [open, setOpen] = useRememberedOpen(storageKey, defaultOpen);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group">
      <summary className="hover:bg-cell -mx-2 flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden size={16} className="transition-transform group-open:rotate-90" />
        {title}
      </summary>
      <div className="mt-1">{children}</div>
    </details>
  );
}

/** The selected book: cover, actions, shelf, categories, details, description and comments. */
export default function BookDetails({
  book,
  onEdit,
  onDelete,
  onMove,
  moveStatus,
  busy,
  onCategory,
  activeCategory,
}: BookDetailsProps) {
  const uid = useId();
  const facts: [string, string | null][] = [
    ["Started", formatDate(book.startDate)],
    ["Finished", book.shelf === "finished" || book.shelf === "dnf" ? (formatDate(book.endDate) ?? "No date") : null],
    ["Pages", book.pageCount?.toLocaleString("en-GB") ?? null],
    ["Rating", book.rating ? ratingText(book.rating) : null],
    ["Publisher", book.publisher],
    ["Published", formatDate(book.publishedDate)],
    ["ISBN", book.isbn],
  ];
  const shown = facts.filter(([, value]) => value);

  return (
    <article aria-labelledby={`${uid}-title`} className="flex flex-col gap-4">
      <Cover title={book.title} image={book.bookImage} showTitle className="mx-auto w-32 sm:w-36" />

      <div className="text-center">
        <h2 id={`${uid}-title`} className="font-serif text-2xl leading-tight">
          {book.title}
        </h2>
        {book.subtitle && <p className="text-muted mt-1 text-sm">{book.subtitle}</p>}
        {book.authors.length > 0 && <p className="text-muted mt-1 text-sm">by {book.authors.join(", ")}</p>}
        <p className="mt-2">
          <span className="chip">{book.format ? FORMAT_LABELS[book.format] : "Format not set"}</span>
        </p>
      </div>

      <div className="flex gap-2">
        <button type="button" className="btn btn-primary flex-1" onClick={onEdit}>
          <Pencil aria-hidden size={16} /> Edit
        </button>
        <button type="button" className="btn" onClick={onDelete}>
          <Trash2 aria-hidden size={16} /> Delete
        </button>
      </div>

      <div>
        <label className="label" htmlFor={`${uid}-shelf`}>
          Shelf
        </label>
        <select
          id={`${uid}-shelf`}
          className="field"
          value={book.shelf}
          disabled={busy}
          aria-describedby={`${uid}-move-status`}
          onChange={(e) => onMove(e.target.value as Shelf)}
        >
          {SHELF_ORDER.map((shelf) => (
            <option key={shelf} value={shelf}>
              {SHELF_LABELS[shelf]}
            </option>
          ))}
        </select>
        <p id={`${uid}-move-status`} role="status" className="text-muted mt-1 min-h-4 text-xs">
          {moveStatus}
        </p>
      </div>

      {book.categories.length > 0 && (
        <section aria-labelledby={`${uid}-categories`}>
          <h3 id={`${uid}-categories`} className="label">
            Categories
          </h3>
          <ul className="flex flex-wrap gap-1.5">
            {book.categories.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  className="chip aria-pressed:bg-accent aria-pressed:text-on-accent min-h-8 hover:underline"
                  aria-pressed={activeCategory?.toLowerCase() === name.toLowerCase()}
                  onClick={() => onCategory(name)}
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-muted mt-1 text-xs">Choose a category to show only its books.</p>
        </section>
      )}

      {shown.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {shown.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {book.description && (
        <Collapsible title="Description" storageKey="shelf-open-description" defaultOpen={false}>
          <p className="text-muted text-sm leading-relaxed whitespace-pre-line">{book.description}</p>
        </Collapsible>
      )}

      <Collapsible title="Comments" storageKey="shelf-open-comments" defaultOpen>
        <div className="bg-surface border-line rounded-lg border p-3 font-serif text-base leading-relaxed whitespace-pre-line italic">
          {book.comments || <span className="text-muted not-italic">No comments yet.</span>}
        </div>
      </Collapsible>
    </article>
  );
}
