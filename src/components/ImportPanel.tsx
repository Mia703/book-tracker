"use client";

import { FileSpreadsheet, FileUp } from "lucide-react";
import { useId, useRef, useState, useTransition } from "react";
import { importBooks, previewImport, type PreviewRow } from "@/actions/import";
import { cn } from "@/lib/utils";

const SOURCE_NAMES = { shelf: "Shelf file", goodreads: "Goodreads export", backup: "Old Book Tracker backup" };

export default function ImportPanel({ required, optional }: { required: string[]; optional: string[] }) {
  const uid = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ source: keyof typeof SOURCE_NAMES; rows: PreviewRow[] } | null>(null);
  const [result, setResult] = useState("");

  const ready = preview?.rows.filter((r) => r.status === "ready") ?? [];
  const duplicates = preview?.rows.filter((r) => r.status === "duplicate") ?? [];
  const problems = preview?.rows.filter((r) => r.status === "error") ?? [];

  function reset() {
    setPreview(null);
    setFileName("");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function readFile(file: File | undefined) {
    if (!file) return;
    setResult("");
    setError("");
    setPreview(null);
    setFileName(file.name);
    if (!/\.(xlsx|csv)$/i.test(file.name)) {
      setError("Choose an Excel (.xlsx) or CSV file.");
      return;
    }
    const data = new FormData();
    data.append("file", file);
    startTransition(async () => {
      try {
        const response = await previewImport(data);
        if (response.ok) setPreview({ source: response.source, rows: response.rows });
        else setError(response.message);
      } catch {
        setError("That file couldn't be read. Try again, or check it's under 4 MB.");
      }
    });
  }

  function confirmImport() {
    startTransition(async () => {
      try {
        const response = await importBooks(ready.map((row) => row.values));
        setResult(response.message);
        if (response.ok) reset();
      } catch {
        setError("The import didn't finish. Nothing after the last saved batch was added. Try again.");
      }
    });
  }

  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted">
        Add books from an Excel or CSV file, a Shelf export, or a Goodreads export. The first row must contain these column
        headings. You&apos;ll see a preview before anything is saved, and books already in your library are skipped.
      </p>

      <div>
        <h3 className="label">Required columns</h3>
        <ul className="ml-5 list-disc space-y-1">
          {required.map((heading) => (
            <li key={heading}>
              <code className="bg-chip text-chip-ink rounded px-1.5 py-0.5 text-xs">{heading}</code>
              {heading === "Shelf" && <span className="text-muted"> one of Reading, Wish list, Finished, DNF</span>}
              {heading === "Format" && <span className="text-muted"> one of Paper, E-book, Audio, Library loan</span>}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="label">Optional columns</h3>
        <ul className="flex flex-wrap gap-1.5">
          {optional.map((heading) => (
            <li key={heading}>
              <code className="bg-chip text-chip-ink rounded px-1.5 py-0.5 text-xs">{heading}</code>
            </li>
          ))}
        </ul>
        <p className="text-muted mt-2 text-xs">
          Separate several authors or categories with commas. Write dates as YYYY-MM-DD. Rating is one of Masterpiece,
          Great, Good, Average, Appalling. Goodreads exports have no format, so those books are set to Paper unless the
          edition says otherwise.
        </p>
      </div>

      <a className="btn btn-primary" href="/shelf-import-template.xlsx" download>
        <FileSpreadsheet aria-hidden size={16} /> Download Excel template
      </a>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          readFile(e.dataTransfer.files[0]);
        }}
        className={cn(
          "border-field bg-panel rounded-xl border-2 border-dashed p-5 text-center",
          dragging && "border-accent",
        )}
      >
        <FileUp aria-hidden size={24} className="text-accent mx-auto" />
        <p className="mt-1">Drop an Excel (.xlsx) or CSV file here, or</p>
        <button type="button" className="btn mt-2" onClick={() => inputRef.current?.click()}>
          Choose file
        </button>
        <input
          ref={inputRef}
          type="file"
          tabIndex={-1}
          aria-hidden="true"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(e) => readFile(e.target.files?.[0])}
        />
        {fileName && <p className="text-muted mt-2 text-xs">{fileName}</p>}
      </div>

      <div role="status" aria-live="polite">
        {pending && <p className="text-muted">Working…</p>}
        {error && <p className="text-danger font-medium">{error}</p>}
        {result && <p className="text-success font-medium">{result}</p>}
      </div>

      {preview && !pending && (
        <section aria-labelledby={`${uid}-preview`} className="border-line space-y-3 rounded-xl border p-4">
          <h3 id={`${uid}-preview`} className="font-serif text-lg">
            Preview
          </h3>
          <p>
            File type: {SOURCE_NAMES[preview.source]}.{" "}
            <strong className="font-medium">
              {ready.length} {ready.length === 1 ? "book is" : "books are"} ready to import.
            </strong>
            {duplicates.length > 0 && ` ${duplicates.length} already in your library will be skipped.`}
            {problems.length > 0 && ` ${problems.length} ${problems.length === 1 ? "row has" : "rows have"} problems and will be skipped.`}
          </p>

          {problems.length > 0 && (
            <details open={problems.length <= 10}>
              <summary className="font-medium">Rows with problems</summary>
              <ul className="mt-2 space-y-2">
                {problems.map((row) => (
                  <li key={row.line}>
                    <span className="font-medium">
                      Row {row.line}
                      {row.values.title ? `, ${row.values.title}` : ""}
                    </span>
                    <ul className="text-danger ml-5 list-disc">
                      {row.problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {ready.length > 0 && (
            <details>
              <summary className="font-medium">Books to import</summary>
              <ul className="text-muted mt-2 ml-5 list-disc">
                {ready.slice(0, 200).map((row) => (
                  <li key={row.line}>
                    {row.values.title}
                    {row.values.authors && ` by ${row.values.authors}`}
                  </li>
                ))}
                {ready.length > 200 && <li>and {ready.length - 200} more</li>}
              </ul>
            </details>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={ready.length === 0} onClick={confirmImport}>
              Import {ready.length} {ready.length === 1 ? "book" : "books"}
            </button>
            <button type="button" className="btn" onClick={reset}>
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
