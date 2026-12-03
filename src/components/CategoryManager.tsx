"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useId, useState, useTransition } from "react";
import {
  createCategory,
  deleteCategory,
  mergeCategories,
  renameCategory,
  type CategoryResult,
} from "@/actions/categories";
import type { CategorySummary } from "@/lib/books";
import { ConfirmDialog } from "./ui/sheet";

type CategoryManagerProps = {
  categories: CategorySummary[];
  /** Shows the library filtered to one category. */
  onShowBooks: (name: string) => void;
};

const books = (n: number) => `${n} ${n === 1 ? "book" : "books"}`;

/** Add, rename, merge and delete categories. Lives in a side panel. */
export default function CategoryManager({ categories, onShowBooks }: CategoryManagerProps) {
  const uid = useId();
  const [busy, startTransition] = useTransition();
  const [status, setStatus] = useState<{ text: string; error: boolean }>({ text: "", error: false });
  const [newName, setNewName] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [mergeName, setMergeName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CategorySummary | null>(null);

  // Drop ticks for categories that no longer exist (after a merge or delete).
  const ticked = categories.filter((c) => checked.has(c.id));
  const q = query.trim().toLowerCase();
  const shown = q ? categories.filter((c) => c.name.toLowerCase().includes(q)) : categories;
  // Suggest the most used ticked name as the merged name.
  const suggestedMerge = [...ticked].sort((a, b) => b.count - a.count)[0]?.name ?? "";

  function run(task: () => Promise<CategoryResult>, after?: (ok: boolean) => void) {
    startTransition(async () => {
      try {
        const result = await task();
        setStatus({ text: result.message, error: !result.ok });
        after?.(result.ok);
      } catch {
        setStatus({ text: "That didn't save. Check your connection and try again.", error: true });
      }
    });
  }

  function focusSoon(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  function toggle(id: number) {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <form
        className="space-y-1"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createCategory(newName), (ok) => ok && setNewName(""));
        }}
      >
        <label className="label" htmlFor={`${uid}-new`}>
          New category
        </label>
        <div className="flex gap-2">
          <input
            id={`${uid}-new`}
            className="field"
            value={newName}
            autoComplete="off"
            onChange={(e) => setNewName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Plus aria-hidden size={16} /> Add
          </button>
        </div>
      </form>

      <p role="status" className={status.error ? "text-danger text-sm font-medium" : "text-muted text-sm"}>
        {status.text}
      </p>

      {ticked.length >= 2 && (
        <form
          className="bg-surface border-line space-y-2 rounded-xl border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => mergeCategories(ticked.map((c) => c.id), mergeName.trim() || suggestedMerge),
              (ok) => {
                if (!ok) return;
                setChecked(new Set());
                setMergeName("");
              },
            );
          }}
        >
          <p className="text-sm">
            Merge {ticked.length} categories: {ticked.map((c) => c.name).join(", ")}
          </p>
          <label className="label" htmlFor={`${uid}-merge`}>
            Merged name
          </label>
          <div className="flex gap-2">
            <input
              id={`${uid}-merge`}
              className="field"
              autoComplete="off"
              value={mergeName || suggestedMerge}
              onChange={(e) => setMergeName(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Merge
            </button>
          </div>
        </form>
      )}

      <div>
        <div className="mb-2 flex items-end justify-between gap-3">
          <h3 className="font-serif text-lg">Your Categories</h3>
          <span className="text-muted text-xs">{categories.length} in total</span>
        </div>
        {categories.length > 8 && (
          <div className="relative mb-2">
            <label htmlFor={`${uid}-find`} className="sr-only">
              Find a category
            </label>
            <Search aria-hidden size={16} className="text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
            <input
              id={`${uid}-find`}
              type="search"
              className="field pl-9"
              placeholder="Find a category"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        )}
        <p className="text-muted mb-2 text-xs">Tick two or more to merge them. Choose a name to see its books.</p>

        {categories.length === 0 ? (
          <p className="text-muted text-sm">No categories yet. Add one above, or add them while editing a book.</p>
        ) : shown.length === 0 ? (
          <p className="text-muted text-sm">No categories match.</p>
        ) : (
          <ul>
            {shown.map((c) => (
              <li key={c.id} className="border-line flex min-h-12 items-center gap-2 border-b py-1">
                {editing?.id === c.id ? (
                  <form
                    className="flex flex-1 items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(
                        () => renameCategory(c.id, editing.name),
                        (ok) => {
                          if (!ok) return;
                          setEditing(null);
                          focusSoon(`${uid}-rename-${c.id}`);
                        },
                      );
                    }}
                  >
                    <label htmlFor={`${uid}-edit-${c.id}`} className="sr-only">
                      New name for {c.name}
                    </label>
                    <input
                      id={`${uid}-edit-${c.id}`}
                      className="field"
                      autoFocus
                      autoComplete="off"
                      value={editing.name}
                      onChange={(e) => setEditing({ id: c.id, name: e.target.value })}
                    />
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      Save
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setEditing(null);
                        focusSoon(`${uid}-rename-${c.id}`);
                      }}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <input
                      type="checkbox"
                      className="accent-accent size-5 shrink-0"
                      checked={checked.has(c.id)}
                      onChange={() => toggle(c.id)}
                      aria-label={`${c.name}, choose to merge`}
                    />
                    <button
                      type="button"
                      className="min-h-10 min-w-0 flex-1 text-left text-sm hover:underline"
                      onClick={() => onShowBooks(c.name)}
                    >
                      {c.name}
                      <span className="sr-only">, show its books</span>
                    </button>
                    <span className="text-muted shrink-0 text-xs tabular-nums">{books(c.count)}</span>
                    <button
                      type="button"
                      id={`${uid}-rename-${c.id}`}
                      className="btn btn-icon"
                      aria-label={`Rename ${c.name}`}
                      onClick={() => setEditing({ id: c.id, name: c.name })}
                    >
                      <Pencil aria-hidden size={16} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => setDeleteTarget(c)}
                    >
                      <Trash2 aria-hidden size={16} />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-muted text-xs">
        Renaming a category to a name you already use merges the two.
      </p>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && !busy && setDeleteTarget(null)}
        title="Delete This Category?"
        confirmLabel="Delete Category"
        busy={busy}
        onConfirm={() => {
          const target = deleteTarget;
          if (!target) return;
          run(
            () => deleteCategory(target.id),
            () => {
              setDeleteTarget(null);
              focusSoon(`${uid}-new`);
            },
          );
        }}
      >
        {deleteTarget && (
          <>
            <strong className="text-ink font-medium">{deleteTarget.name}</strong> will be removed.
            {deleteTarget.count > 0 &&
              ` Its ${books(deleteTarget.count)} ${deleteTarget.count === 1 ? "stays" : "stay"} in your library, just without this category.`}
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
