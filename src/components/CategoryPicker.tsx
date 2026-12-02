"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { cleanCategoryName, splitCategories } from "@/lib/books";

type CategoryPickerProps = {
  /** Id for the text box, so a label and error focus can point at it. */
  inputId: string;
  /** The chosen categories as a comma list (the form's value). */
  value: string;
  onChange: (value: string) => void;
  /** Every category the user already has, for suggestions. */
  options: string[];
  describedBy?: string;
  invalid?: boolean;
};

/**
 * Chosen categories as removable chips, plus a text box that suggests the
 * user's existing categories. Enter or comma adds what's typed.
 */
export default function CategoryPicker({ inputId, value, onChange, options, describedBy, invalid }: CategoryPickerProps) {
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const chosen = splitCategories(value);
  const chosenKeys = new Set(chosen.map((c) => c.toLowerCase()));
  const listId = `${inputId}-options`;

  function add(raw: string) {
    const typed = cleanCategoryName(raw.replace(/,/g, " "));
    if (!typed) return;
    // Use the existing spelling when the name matches a category already in use.
    const name = options.find((o) => o.toLowerCase() === typed.toLowerCase()) ?? typed;
    setDraft("");
    if (chosenKeys.has(name.toLowerCase())) {
      setStatus(`${name} is already added.`);
      return;
    }
    onChange([...chosen, name].join(", "));
    setStatus(`Added ${name}.`);
  }

  function remove(name: string) {
    onChange(chosen.filter((c) => c !== name).join(", "));
    setStatus(`Removed ${name}.`);
  }

  return (
    <div>
      {chosen.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Chosen categories">
          {chosen.map((name) => (
            <li key={name} className="chip gap-1 pr-1">
              {name}
              <button
                type="button"
                onClick={() => remove(name)}
                className="hover:bg-panel inline-flex size-6 items-center justify-center rounded-full"
                aria-label={`Remove ${name}`}
              >
                <X aria-hidden size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          id={inputId}
          className="field"
          list={listId}
          value={draft}
          autoComplete="off"
          placeholder={chosen.length ? "Add another category" : "Start typing, e.g. Fantasy"}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            const next = e.target.value;
            if (next.includes(",")) next.split(",").slice(0, -1).forEach(add);
            setDraft(next.includes(",") ? (next.split(",").pop() ?? "") : next);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // Add the category instead of submitting the form.
              add(draft);
            }
          }}
          onBlur={() => draft.trim() && add(draft)}
        />
        <button
          type="button"
          className="btn shrink-0"
          // Keep focus in the text box so its blur doesn't add the same name first.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => add(draft)}
        >
          <Plus aria-hidden size={16} /> Add
        </button>
      </div>
      <datalist id={listId}>
        {options
          .filter((o) => !chosenKeys.has(o.toLowerCase()))
          .map((o) => (
            <option key={o} value={o} />
          ))}
      </datalist>
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  );
}
