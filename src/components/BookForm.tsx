"use client";

import { useId, useRef, useState, useTransition } from "react";
import { createBook, updateBook } from "@/actions/books";
import {
  FORMATS,
  FORMAT_LABELS,
  RATINGS,
  SHELF_FULL_LABELS,
  SHELF_LABELS,
  SHELF_ORDER,
  ratingText,
  shelfUses,
  validateBook,
  type BookFormValues,
  type FieldErrors,
} from "@/lib/books";
import { cn } from "@/lib/utils";
import CategoryPicker from "./CategoryPicker";
import Cover from "./Cover";

/** Field order, used to move focus to the first problem. */
const FIELD_ORDER: (keyof BookFormValues)[] = [
  "title",
  "bookImage",
  "subtitle",
  "authors",
  "pageCount",
  "publishedDate",
  "publisher",
  "isbn",
  "categories",
  "description",
  "shelf",
  "format",
  "startDate",
  "endDate",
  "rating",
  "comments",
];

type BookFormProps = {
  formId: string;
  initial: BookFormValues;
  /** Set when editing an existing book. */
  bookId?: number;
  onSaved: (bookId: number) => void;
  onBusyChange?: (busy: boolean) => void;
  /** The user's existing category names, suggested as they type. */
  categoryOptions: string[];
};

export default function BookForm({ formId, initial, bookId, onSaved, onBusyChange, categoryOptions }: BookFormProps) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [summary, setSummary] = useState("");
  const [, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const uid = useId();
  const id = (field: string) => `${uid}-${field}`;
  const uses = shelfUses(values.shelf);

  function set<K extends keyof BookFormValues>(field: K, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  }

  function showErrors(next: FieldErrors, message: string) {
    setErrors(next);
    const count = Object.keys(next).length;
    setSummary(count > 0 ? `${count} ${count === 1 ? "field needs" : "fields need"} attention. ${message}` : message);
    const first = FIELD_ORDER.find((field) => next[field]);
    if (first) {
      requestAnimationFrame(() => {
        const target =
          first === "shelf"
            ? formRef.current?.querySelector<HTMLInputElement>(`input[name="${id("shelf")}"]`)
            : document.getElementById(id(first));
        target?.focus();
      });
    }
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const check = validateBook(values);
    if (!check.ok) return showErrors(check.errors, "");

    setSummary("");
    onBusyChange?.(true);
    startTransition(async () => {
      try {
        const result = bookId ? await updateBook(bookId, values) : await createBook(values);
        if (result.ok) onSaved(result.bookId);
        else showErrors(result.errors ?? {}, result.message);
      } catch {
        setSummary("Your book couldn't be saved. Check your connection and try again.");
      } finally {
        onBusyChange?.(false);
      }
    });
  }

  const describedBy = (field: keyof BookFormValues, hint?: boolean) =>
    [hint ? id(`${field}-hint`) : null, errors[field] ? id(`${field}-error`) : null].filter(Boolean).join(" ") ||
    undefined;

  const ErrorText = ({ field }: { field: keyof BookFormValues }) =>
    errors[field] ? (
      <p id={id(`${field}-error`)} className="error-text">
        {errors[field]}
      </p>
    ) : null;

  const textField = (
    field: keyof BookFormValues,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string; required?: boolean } = {},
  ) => {
    const { hint, required, ...inputProps } = props;
    return (
      <div>
        <label className="label" htmlFor={id(field)}>
          {label} {required && <span className="text-muted font-normal">(required)</span>}
        </label>
        <input
          id={id(field)}
          className="field"
          value={values[field]}
          onChange={(e) => set(field, e.target.value)}
          aria-invalid={errors[field] ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy(field, !!hint)}
          {...inputProps}
        />
        {hint && (
          <p id={id(`${field}-hint`)} className="text-muted mt-1 text-xs">
            {hint}
          </p>
        )}
        <ErrorText field={field} />
      </div>
    );
  };

  return (
    <form id={formId} ref={formRef} noValidate onSubmit={onSubmit} className="space-y-4">
      <p role="alert" className={cn("text-danger text-sm font-medium", !summary && "sr-only")}>
        {summary}
      </p>

      <div className="flex items-start gap-4">
        <Cover title={values.title.trim() || "Your book"} image={values.bookImage.trim() || null} showTitle className="w-20" />
        <div className="min-w-0 flex-1 space-y-3">
          {textField("title", "Title", { required: true, placeholder: "The Night Garden", autoComplete: "off" })}
          {textField("bookImage", "Cover image URL", { type: "url", inputMode: "url", placeholder: "https://…" })}
        </div>
      </div>

      <h3 className="pt-2 font-serif text-lg">Book details</h3>
      {textField("subtitle", "Subtitle")}
      {textField("authors", "Authors", { hint: "Separate several authors with commas.", placeholder: "R. Ellery, J. Park" })}
      <div className="grid grid-cols-2 gap-3">
        {textField("pageCount", "Page count", { type: "number", inputMode: "numeric", min: 1 })}
        {textField("publishedDate", "Published date", { type: "date" })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {textField("publisher", "Publisher")}
        {textField("isbn", "ISBN")}
      </div>
      <div>
        <label className="label" htmlFor={id("categories")}>
          Categories
        </label>
        <CategoryPicker
          inputId={id("categories")}
          value={values.categories}
          onChange={(next) => set("categories", next)}
          options={categoryOptions}
          invalid={!!errors.categories}
          describedBy={describedBy("categories")}
        />
        <ErrorText field="categories" />
      </div>
      <div>
        <label className="label" htmlFor={id("description")}>
          Description
        </label>
        <textarea
          id={id("description")}
          className="field"
          rows={3}
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy("description")}
        />
        <ErrorText field="description" />
      </div>

      <h3 className="pt-2 font-serif text-lg">Your reading</h3>
      <fieldset aria-describedby={errors.shelf ? id("shelf-error") : undefined}>
        <legend className="label">
          Shelf <span className="text-muted font-normal">(required)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {SHELF_ORDER.map((shelf) => (
            <label
              key={shelf}
              className={cn(
                "border-field bg-surface inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 text-sm",
                "has-[:focus-visible]:outline-accent has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2",
                values.shelf === shelf && "border-accent bg-accent text-on-accent font-medium",
                errors.shelf && "border-danger border-2",
              )}
            >
              <input
                type="radio"
                name={id("shelf")}
                value={shelf}
                checked={values.shelf === shelf}
                onChange={() => set("shelf", shelf)}
                className="sr-only"
                aria-label={SHELF_FULL_LABELS[shelf]}
              />
              <span aria-hidden="true">{SHELF_LABELS[shelf]}</span>
            </label>
          ))}
        </div>
        <ErrorText field="shelf" />
      </fieldset>

      <div>
        <label className="label" htmlFor={id("format")}>
          Format <span className="text-muted font-normal">(required)</span>
        </label>
        <select
          id={id("format")}
          className="field"
          value={values.format}
          onChange={(e) => set("format", e.target.value)}
          aria-invalid={errors.format ? true : undefined}
          aria-required
          aria-describedby={describedBy("format")}
        >
          <option value="">Choose a format</option>
          {FORMATS.map((format) => (
            <option key={format} value={format}>
              {FORMAT_LABELS[format]}
            </option>
          ))}
        </select>
        <ErrorText field="format" />
      </div>

      {(uses.startDate || uses.endDate) && (
        <div className="grid grid-cols-2 gap-3">
          {uses.startDate && textField("startDate", "Start date", { type: "date" })}
          {uses.endDate && textField("endDate", "End date", { type: "date" })}
        </div>
      )}

      {uses.rating && (
        <div>
          <label className="label" htmlFor={id("rating")}>
            Rating
          </label>
          <select
            id={id("rating")}
            className="field"
            value={values.rating}
            onChange={(e) => set("rating", e.target.value)}
            aria-invalid={errors.rating ? true : undefined}
            aria-describedby={describedBy("rating")}
          >
            <option value="">No rating yet</option>
            {RATINGS.map((rating) => (
              <option key={rating} value={rating}>
                {ratingText(rating)}
              </option>
            ))}
          </select>
          <ErrorText field="rating" />
        </div>
      )}

      <div>
        <label className="label" htmlFor={id("comments")}>
          Comments
        </label>
        <textarea
          id={id("comments")}
          className="field font-serif text-base italic"
          rows={5}
          placeholder="What did you think?"
          value={values.comments}
          onChange={(e) => set("comments", e.target.value)}
          aria-invalid={errors.comments ? true : undefined}
          aria-describedby={describedBy("comments")}
        />
        <ErrorText field="comments" />
      </div>
    </form>
  );
}
