"use client";

import { Trash2, X } from "lucide-react";
import { useId, useState, useTransition } from "react";
import {
  bulkAddCategory,
  bulkDelete,
  bulkMove,
  bulkRemoveCategory,
  bulkSetFormat,
  type BulkResult,
} from "@/actions/books";
import {
  FORMATS,
  FORMAT_LABELS,
  SHELF_FULL_LABELS,
  SHELF_ORDER,
  today,
  type CategorySummary,
  type Format,
  type LibraryBook,
  type Shelf,
} from "@/lib/books";
import { ConfirmDialog } from "./ui/sheet";

type Action = "shelf" | "format" | "add" | "remove";

const ACTIONS: { value: Action; label: string; valueLabel: string }[] = [
  { value: "shelf", label: "Move to shelf", valueLabel: "Shelf" },
  { value: "format", label: "Set format", valueLabel: "Format" },
  { value: "add", label: "Add to category", valueLabel: "Category" },
  { value: "remove", label: "Remove from category", valueLabel: "Category" },
];

type BulkBarProps = {
  /** The chosen books that are currently shown. Only these are changed. */
  selected: LibraryBook[];
  shownCount: number;
  categories: CategorySummary[];
  onSelectAll: () => void;
  onClear: () => void;
  onDone: () => void;
  /** Reports what happened, for the page's live region. */
  onResult: (message: string, deleted: boolean) => void;
};

/** The bar shown in Select mode for changing many books at once. */
export default function BulkBar({ selected, shownCount, categories, onSelectAll, onClear, onDone, onResult }: BulkBarProps) {
  const uid = useId();
  const [action, setAction] = useState<Action>("shelf");
  const [shelf, setShelf] = useState<Shelf>("finished");
  const [format, setFormat] = useState<Format>("paper");
  const [addName, setAddName] = useState("");
  const [removeId, setRemoveId] = useState("");
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, startTransition] = useTransition();
  const count = selected.length;
  const ids = selected.map((b) => b.id);

  // Only offer categories that at least one chosen book is in.
  const inSelection = new Set(selected.flatMap((b) => b.categories.map((c) => c.toLowerCase())));
  const removable = categories.filter((c) => inSelection.has(c.name.toLowerCase()));
  const removeValue = removable.some((c) => String(c.id) === removeId) ? removeId : String(removable[0]?.id ?? "");

  function run(task: () => Promise<BulkResult>, deleted = false) {
    startTransition(async () => {
      try {
        const result = await task();
        setMessage(result.message);
        if (result.ok) onResult(result.message, deleted);
      } catch {
        setMessage("That didn't save. Check your connection and try again.");
      }
    });
  }

  function apply(event: React.FormEvent) {
    event.preventDefault();
    if (count === 0) return setMessage("Choose at least one book first.");
    if (action === "shelf") run(() => bulkMove(ids, shelf, today()));
    if (action === "format") run(() => bulkSetFormat(ids, format));
    if (action === "add") {
      if (!addName.trim()) return setMessage("Enter or choose a category.");
      run(async () => {
        const result = await bulkAddCategory(ids, addName);
        if (result.ok) setAddName("");
        return result;
      });
    }
    if (action === "remove") {
      if (!removeValue) return setMessage("None of the chosen books are in a category.");
      run(() => bulkRemoveCategory(ids, Number(removeValue)));
    }
  }

  const valueId = `${uid}-value`;
  const current = ACTIONS.find((a) => a.value === action)!;

  return (
    <section aria-labelledby={`${uid}-title`} className="bg-panel border-line border-t px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={`${uid}-title`} className="mr-1 font-serif text-lg leading-tight">
          {count} selected
        </h2>
        <button type="button" className="btn" onClick={onSelectAll} disabled={busy}>
          Select all {shownCount}
        </button>
        {count > 0 && (
          <button type="button" className="btn" onClick={onClear} disabled={busy}>
            Clear
          </button>
        )}
        <button type="button" className="btn btn-compact ml-auto" onClick={onDone}>
          <X aria-hidden size={16} /> <span className="max-[400px]:sr-only">Done</span>
        </button>
      </div>

      <form onSubmit={apply} className="mt-2 grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
        <div className="min-w-0">
          <label className="label" htmlFor={`${uid}-action`}>
            Change
          </label>
          <select
            id={`${uid}-action`}
            className="field sm:w-auto"
            value={action}
            onChange={(e) => {
              setAction(e.target.value as Action);
              setMessage("");
            }}
          >
            {ACTIONS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label className="label" htmlFor={valueId}>
            {current.valueLabel}
          </label>
            {action === "shelf" && (
              <select id={valueId} className="field sm:w-auto" value={shelf} onChange={(e) => setShelf(e.target.value as Shelf)}>
                {SHELF_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {SHELF_FULL_LABELS[s]}
                  </option>
                ))}
              </select>
            )}
            {action === "format" && (
              <select id={valueId} className="field sm:w-auto" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {FORMAT_LABELS[f]}
                  </option>
                ))}
              </select>
            )}
            {action === "add" && (
              <>
                <input
                  id={valueId}
                  className="field sm:w-52"
                  list={`${uid}-categories`}
                  autoComplete="off"
                  placeholder="Existing or new"
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                />
                <datalist id={`${uid}-categories`}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </>
            )}
            {action === "remove" && (
              <select
                id={valueId}
                className="field sm:w-auto sm:max-w-56"
                value={removeValue}
                onChange={(e) => setRemoveId(e.target.value)}
              >
                {removable.length === 0 && <option value="">No categories</option>}
                {removable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
        </div>

        <div className="col-span-2 flex gap-2 sm:contents">
          <button type="submit" className="btn btn-primary flex-1 sm:flex-none" disabled={busy}>
            {busy ? "Saving…" : "Apply"}
          </button>
          <button
            type="button"
            className="btn sm:ml-auto"
            disabled={busy}
            onClick={() => (count === 0 ? setMessage("Choose at least one book first.") : setConfirming(true))}
          >
            <Trash2 aria-hidden size={16} /> Delete
          </button>
        </div>
      </form>

      <p role="status" className="text-muted mt-1 text-xs">
        {message}
      </p>

      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => !open && !busy && setConfirming(false)}
        title={`Delete ${count} ${count === 1 ? "book" : "books"}?`}
        confirmLabel={`Delete ${count === 1 ? "book" : "books"}`}
        busy={busy}
        onConfirm={() =>
          run(async () => {
            const result = await bulkDelete(ids);
            setConfirming(false);
            return result;
          }, true)
        }
      >
        The chosen books and their comments will be removed from your library. This can&apos;t be undone.
      </ConfirmDialog>
    </section>
  );
}
