"use client";

import { BarChart3, CheckSquare, Plus, Search, Tags, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { deleteBook, moveBook } from "@/actions/books";
import {
  EMPTY_FORM,
  FORMATS,
  FORMAT_LABELS,
  RATINGS,
  RATING_SCORES,
  SHELF_FULL_LABELS,
  SHELF_LABELS,
  SHELF_ORDER,
  bookToFormValues,
  ratingText,
  today,
  type CategorySummary,
  type LibraryBook,
  type Shelf,
} from "@/lib/books";
import { cn } from "@/lib/utils";
import AppHeader from "./AppHeader";
import BookDetails from "./BookDetails";
import BookForm from "./BookForm";
import BulkBar from "./BulkBar";
import CategoryManager from "./CategoryManager";
import Cover from "./Cover";
import ResizeHandle from "./ResizeHandle";
import { ConfirmDialog, Sheet } from "./ui/sheet";

type Tab = "all" | Shelf;
type SortKey = "recent" | "title" | "author" | "rating" | "finished";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "recent", label: "Recently added" },
  { value: "title", label: "Title A–Z" },
  { value: "author", label: "Author A–Z" },
  { value: "rating", label: "Highest rated" },
  { value: "finished", label: "Recently finished" },
];

const FORM_ID = "book-form";
const PANEL_ID = "book-details-panel";
const PANEL_DEFAULT = 352; // 22rem
const PANEL_MIN = 288;
const PANEL_MAX = 720;
const PANEL_STORAGE_KEY = "shelf-panel-width";
/** Leave at least this much room for the cover grid. */
const GRID_MIN = 420;
const NO_CATEGORY = "\u0000none";

function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const query = matchMedia("(min-width: 1024px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

/** The widest the details panel can be in the current window. */
function useMaxPanelWidth() {
  return useSyncExternalStore(
    (onChange) => {
      addEventListener("resize", onChange);
      return () => removeEventListener("resize", onChange);
    },
    () => Math.max(PANEL_MIN, Math.min(PANEL_MAX, innerWidth - GRID_MIN)),
    () => PANEL_MAX,
  );
}

function compareText(a: string, b: string) {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

function sortBooks(list: LibraryBook[], sort: SortKey) {
  const sorted = [...list];
  switch (sort) {
    case "title":
      return sorted.sort((a, b) => compareText(a.title, b.title));
    case "author":
      return sorted.sort((a, b) => compareText(a.authors[0] ?? "~", b.authors[0] ?? "~") || compareText(a.title, b.title));
    case "rating":
      return sorted.sort((a, b) => (b.rating ? RATING_SCORES[b.rating] : 0) - (a.rating ? RATING_SCORES[a.rating] : 0));
    case "finished":
      return sorted.sort((a, b) => (b.endDate ?? "").localeCompare(a.endDate ?? ""));
    default:
      return sorted; // Already newest first from the server.
  }
}

type LibraryViewProps = { books: LibraryBook[]; categories: CategorySummary[] };

export default function LibraryView({ books, categories }: LibraryViewProps) {
  const isDesktop = useIsDesktop();
  const maxPanel = useMaxPanelWidth();
  const [, startTransition] = useTransition();
  const [optimisticBooks, setOptimisticShelf] = useOptimistic(
    books,
    (state, { id, shelf }: { id: number; shelf: Shelf }) => state.map((b) => (b.id === id ? { ...b, shelf } : b)),
  );

  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [formatFilter, setFormatFilter] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [form, setForm] = useState<{ mode: "add" } | { mode: "edit"; book: LibraryBook } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LibraryBook | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [moveStatus, setMoveStatus] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [managing, setManaging] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());
  const [panelWidth, setPanelWidth] = useState(PANEL_DEFAULT);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  /** Rounded-corner classes for books that sit in a corner of the grid. */
  const [cornerClasses, setCornerClasses] = useState<Record<number, string>>({});
  const selectButtonRef = useRef<HTMLButtonElement>(null);

  // The saved panel width is only known in the browser, after the first render.
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(PANEL_STORAGE_KEY));
      if (saved >= PANEL_MIN && saved <= PANEL_MAX) setPanelWidth(saved);
    } catch {
      // Storage can be blocked; the default width is fine.
    }
  }, []);

  function savePanelWidth(width: number) {
    try {
      localStorage.setItem(PANEL_STORAGE_KEY, String(width));
    } catch {
      // Not saved, but the panel still resizes.
    }
  }

  const counts = useMemo(() => {
    const result: Record<Tab, number> = { all: optimisticBooks.length, reading: 0, wishlist: 0, finished: 0, dnf: 0 };
    for (const book of optimisticBooks) result[book.shelf]++;
    return result;
  }, [optimisticBooks]);

  // A category filter for a category that was since renamed or deleted is ignored.
  const activeCategory =
    categoryFilter === NO_CATEGORY
      ? NO_CATEGORY
      : (categories.find((c) => c.name.toLowerCase() === categoryFilter.toLowerCase())?.name ?? "");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const category = activeCategory.toLowerCase();
    const list = optimisticBooks.filter((book) => {
      if (tab !== "all" && book.shelf !== tab) return false;
      if (formatFilter === "none" ? book.format !== null : formatFilter && book.format !== formatFilter) return false;
      if (ratingFilter === "none" ? book.rating !== null : ratingFilter && book.rating !== ratingFilter) return false;
      if (activeCategory === NO_CATEGORY ? book.categories.length > 0 : category && !book.categories.some((c) => c.toLowerCase() === category)) {
        return false;
      }
      if (
        q &&
        !book.title.toLowerCase().includes(q) &&
        !book.subtitle?.toLowerCase().includes(q) &&
        !book.authors.some((a) => a.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
    return sortBooks(list, sort);
  }, [optimisticBooks, tab, query, sort, formatFilter, ratingFilter, activeCategory]);

  const selected =
    filtered.find((b) => b.id === selectedId) ?? (isDesktop ? (filtered[0] ?? null) : null);
  // Bulk edits only touch chosen books that are still shown.
  const checkedBooks = filtered.filter((b) => checkedIds.has(b.id));
  const filtersActive = !!(query || formatFilter || ratingFilter || activeCategory);
  const heading = tab === "all" ? "All books" : SHELF_FULL_LABELS[tab];
  const categoryNames = categories.map((c) => c.name);
  const width = Math.min(panelWidth, maxPanel);

  // The grid has rounded corners, so the book in each corner gets a matching
  // rounded corner too. Then its selection outline follows the curve instead
  // of being cut off square. Which books are in the corners depends on how
  // many columns fit, so it's measured after layout and whenever the grid resizes.
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    function measure() {
      const box = grid!.getBoundingClientRect();
      const near = (a: number, b: number) => Math.abs(a - b) < 2;
      const next: Record<number, string> = {};
      for (const item of grid!.children) {
        const rect = item.getBoundingClientRect();
        const top = near(rect.top, box.top);
        const bottom = near(rect.bottom, box.bottom);
        const left = near(rect.left, box.left);
        const right = near(rect.right, box.right);
        const classes = [
          top && left && "rounded-tl-xl",
          top && right && "rounded-tr-xl",
          bottom && left && "rounded-bl-xl",
          bottom && right && "rounded-br-xl",
        ].filter(Boolean);
        if (classes.length) next[Number((item as HTMLElement).dataset.bookId)] = classes.join(" ");
      }
      setCornerClasses((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [filtered, tab]);

  function clearFilters() {
    setQuery("");
    setFormatFilter("");
    setRatingFilter("");
    setCategoryFilter("");
  }

  function showCategory(name: string) {
    setCategoryFilter((current) => (current.toLowerCase() === name.toLowerCase() ? "" : name));
    setManaging(false);
    setMobileOpen(false);
  }

  function openForm(next: { mode: "add" } | { mode: "edit"; book: LibraryBook }) {
    setFormKey((k) => k + 1);
    setMobileOpen(false);
    setForm(next);
  }

  function onSaved(bookId: number) {
    const adding = form?.mode === "add";
    setForm(null);
    setSelectedId(bookId);
    if (adding) {
      setTab("all");
      clearFilters();
      setSort("recent");
    }
    setAnnouncement(adding ? "Book added." : "Changes saved.");
  }

  function onMove(book: LibraryBook, shelf: Shelf) {
    setMoveStatus("Moving…");
    startTransition(async () => {
      setOptimisticShelf({ id: book.id, shelf });
      try {
        const result = await moveBook(book.id, shelf, today());
        setMoveStatus(result.ok ? `Moved to ${SHELF_FULL_LABELS[shelf]}.` : result.message);
      } catch {
        setMoveStatus("That didn't save. Check your connection and try again.");
      }
    });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    startTransition(async () => {
      try {
        const result = await deleteBook(target.id);
        setAnnouncement(result.ok ? `Deleted ${target.title}.` : result.message);
        if (result.ok) {
          setSelectedId(null);
          setMobileOpen(false);
          // The Delete button is gone, so put keyboard focus somewhere sensible.
          requestAnimationFrame(() => headingRef.current?.focus());
        }
      } catch {
        setAnnouncement("That book couldn't be deleted. Try again.");
      } finally {
        setDeleting(false);
        setDeleteTarget(null);
      }
    });
  }

  function toggleChecked(id: number) {
    setCheckedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function stopSelecting() {
    setSelecting(false);
    setCheckedIds(new Set());
    requestAnimationFrame(() => selectButtonRef.current?.focus());
  }

  const details = selected && (
    <BookDetails
      key={selected.id}
      book={selected}
      onEdit={() => openForm({ mode: "edit", book: selected })}
      onDelete={() => setDeleteTarget(selected)}
      onMove={(shelf) => onMove(selected, shelf)}
      moveStatus={moveStatus}
      onCategory={showCategory}
      activeCategory={activeCategory === NO_CATEGORY ? undefined : activeCategory}
    />
  );

  return (
    // On desktop the page itself doesn't scroll: the grid and the details panel
    // scroll separately, so scrolling one never moves the other.
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      <header className="bg-surface border-line shrink-0 border-b px-4 pt-3 sm:px-6">
        <AppHeader>
          <Link href="/stats" className="btn btn-compact sm:w-auto sm:px-3" aria-label="Stats">
            <BarChart3 aria-hidden size={18} />
            <span className="hidden sm:inline" aria-hidden="true">
              Stats
            </span>
          </Link>
          <Link href="/account" className="btn btn-compact sm:w-auto sm:px-3" aria-label="Account">
            <UserRound aria-hidden size={18} />
            <span className="hidden sm:inline" aria-hidden="true">
              Account
            </span>
          </Link>
          <button type="button" className="btn btn-primary btn-compact" onClick={() => openForm({ mode: "add" })}>
            <Plus aria-hidden size={18} /> <span className="max-[400px]:sr-only">Add book</span>
          </button>
        </AppHeader>

        <nav aria-label="Shelves" className="relative -mx-1 mt-3 flex gap-1 overflow-x-auto pb-3">
          {(["all", ...SHELF_ORDER] as Tab[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "text-muted hover:bg-cell inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm",
                tab === value && "bg-accent text-on-accent hover:bg-accent font-medium",
              )}
            >
              {value === "all" ? "All books" : SHELF_LABELS[value]}
              {value === "dnf" && <span className="sr-only"> (did not finish)</span>}
              <span className="tabular-nums">{counts[value]}</span>
              <span className="sr-only">{counts[value] === 1 ? " book" : " books"}</span>
            </button>
          ))}
        </nav>
      </header>

      <div className="flex min-h-0 flex-1">
        <main id="main" className="relative min-w-0 flex-1 px-4 py-5 sm:px-6 lg:overflow-y-auto lg:overscroll-contain">
          <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3">
            <h1 ref={headingRef} tabIndex={-1} className="mr-auto font-serif text-3xl focus:outline-none">
              {heading}
            </h1>
            <div className="relative w-full sm:w-72">
              <label htmlFor="library-search" className="sr-only">
                Search your library
              </label>
              <Search aria-hidden size={16} className="text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
              <input
                id="library-search"
                type="search"
                className="field pl-9"
                placeholder="Title, subtitle or author"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="library-sort">
                Sort
              </label>
              <select id="library-sort" className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="library-format">
                Format
              </label>
              <select id="library-format" className="field w-auto" value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}>
                <option value="">Any format</option>
                {FORMATS.map((format) => (
                  <option key={format} value={format}>
                    {FORMAT_LABELS[format]}
                  </option>
                ))}
                <option value="none">Not set</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="library-rating">
                Rating
              </label>
              <select id="library-rating" className="field w-auto" value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)}>
                <option value="">Any rating</option>
                {RATINGS.map((rating) => (
                  <option key={rating} value={rating}>
                    {ratingText(rating)}
                  </option>
                ))}
                <option value="none">Not rated</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="library-category">
                Category
              </label>
              <select
                id="library-category"
                className="field w-auto max-w-60"
                value={activeCategory}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">Any category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.count})
                  </option>
                ))}
                <option value={NO_CATEGORY}>No category</option>
              </select>
            </div>
            {filtersActive && (
              <button type="button" className="btn" onClick={clearFilters}>
                Clear filters
              </button>
            )}
            <div className="flex gap-2 sm:ml-auto">
              <button type="button" className="btn" onClick={() => setManaging(true)}>
                <Tags aria-hidden size={16} /> Manage categories
              </button>
              <button
                ref={selectButtonRef}
                type="button"
                className="btn"
                aria-pressed={selecting}
                onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
              >
                <CheckSquare aria-hidden size={16} /> Select
              </button>
            </div>
          </div>

          <p role="status" className="sr-only">
            {`${filtered.length} ${filtered.length === 1 ? "book" : "books"} shown.`}
          </p>

          {filtered.length === 0 ? (
            <div className="bg-surface border-line rounded-2xl border p-8 text-center">
              {filtersActive ? (
                <>
                  <p className="font-serif text-xl">No books match</p>
                  <p className="text-muted mt-1 text-sm">Try a different search or clear the filters.</p>
                  <button type="button" className="btn mt-4" onClick={clearFilters}>
                    Clear filters
                  </button>
                </>
              ) : (
                <>
                  <p className="font-serif text-xl">
                    {tab === "all" ? "Start your library" : `Nothing on ${SHELF_FULL_LABELS[tab]} yet`}
                  </p>
                  <p className="text-muted mt-1 text-sm">Add a book, or import a list from your Account page.</p>
                  <button type="button" className="btn btn-primary mt-4" onClick={() => openForm({ mode: "add" })}>
                    <Plus aria-hidden size={18} /> Add book
                  </button>
                </>
              )}
            </div>
          ) : (
            <ul
              ref={gridRef}
              className="grid grid-cols-2 gap-0.5 overflow-hidden rounded-xl min-[480px]:grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]">
              {filtered.map((book) => {
                const isSelected = isDesktop && selected?.id === book.id;
                const isChecked = checkedIds.has(book.id);
                const content = (
                  <>
                    <Cover title={book.title} image={book.bookImage} showTitle className="w-24" />
                    <span className="mt-3 line-clamp-2 text-sm leading-snug font-medium">{book.title}</span>
                    {book.authors[0] && <span className="text-muted mt-0.5 line-clamp-1 text-xs">{book.authors[0]}</span>}
                    {tab === "all" && (
                      <span className="chip mt-2">
                        <span className="sr-only">Shelf: </span>
                        {SHELF_LABELS[book.shelf]}
                        {book.shelf === "dnf" && <span className="sr-only"> (did not finish)</span>}
                      </span>
                    )}
                  </>
                );
                return (
                  <li key={book.id} data-book-id={book.id} className="flex">
                    {selecting ? (
                      <label
                        className={cn(
                          "bg-cell hover:bg-panel relative flex w-full cursor-pointer flex-col items-center px-3 pt-5 pb-4 text-center",
                          cornerClasses[book.id],
                          "has-[:focus-visible]:outline-accent has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-3",
                          isChecked && "bg-panel outline-accent outline-3 -outline-offset-3",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="accent-accent absolute top-2.5 left-2.5 size-5"
                          checked={isChecked}
                          onChange={() => toggleChecked(book.id)}
                        />
                        {content}
                      </label>
                    ) : (
                      <button
                        type="button"
                        aria-pressed={isDesktop ? isSelected : undefined}
                        aria-haspopup={isDesktop ? undefined : "dialog"}
                        onClick={() => {
                          setSelectedId(book.id);
                          setMoveStatus("");
                          if (!isDesktop) setMobileOpen(true);
                        }}
                        className={cn(
                          "bg-cell hover:bg-panel flex w-full flex-col items-center px-3 pt-5 pb-4 text-center",
                          cornerClasses[book.id],
                          isSelected && "outline-accent outline-3 -outline-offset-3",
                        )}
                      >
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </main>

        {isDesktop && (
          <>
            <ResizeHandle
              width={width}
              min={PANEL_MIN}
              max={maxPanel}
              defaultWidth={PANEL_DEFAULT}
              controls={PANEL_ID}
              onResize={setPanelWidth}
              onCommit={savePanelWidth}
            />
            <aside
              id={PANEL_ID}
              aria-label="Book details"
              style={{ width }}
              className="bg-panel relative shrink-0 overflow-y-auto overscroll-contain px-5 py-6"
            >
              {details ?? <p className="text-muted text-sm">Choose a book to see its details.</p>}
            </aside>
          </>
        )}
      </div>

      {selecting && (
        <div className="sticky bottom-0 z-10 shrink-0">
          <BulkBar
            selected={checkedBooks}
            shownCount={filtered.length}
            categories={categories}
            onSelectAll={() => setCheckedIds(new Set(filtered.map((b) => b.id)))}
            onClear={() => setCheckedIds(new Set())}
            onDone={stopSelecting}
            onResult={(message, deleted) => {
              setAnnouncement(message);
              if (deleted) {
                setCheckedIds(new Set());
                setSelectedId(null);
              }
            }}
          />
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {!isDesktop && selected && (
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen} side="bottom" title="Book details" description={selected.title}>
          {details}
        </Sheet>
      )}

      <Sheet open={managing} onOpenChange={setManaging} title="Manage categories">
        <CategoryManager categories={categories} onShowBooks={showCategory} />
      </Sheet>

      <Sheet
        open={form !== null}
        onOpenChange={(open) => !open && !saving && setForm(null)}
        title={form?.mode === "edit" ? "Edit book" : "Add a book"}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setForm(null)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form={FORM_ID} className="btn btn-primary flex-1" disabled={saving}>
              {saving ? "Saving…" : form?.mode === "edit" ? "Save changes" : "Save book"}
            </button>
          </>
        }
      >
        {form && (
          <BookForm
            key={formKey}
            formId={FORM_ID}
            initial={form.mode === "edit" ? bookToFormValues(form.book) : EMPTY_FORM}
            bookId={form.mode === "edit" ? form.book.id : undefined}
            onSaved={onSaved}
            onBusyChange={setSaving}
            categoryOptions={categoryNames}
          />
        )}
      </Sheet>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}
        title="Delete this book?"
        confirmLabel="Delete book"
        onConfirm={confirmDelete}
        busy={deleting}
      >
        {deleteTarget && (
          <>
            <strong className="text-ink font-medium">{deleteTarget.title}</strong> and its comments will be removed from your
            library. This can&apos;t be undone.
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
