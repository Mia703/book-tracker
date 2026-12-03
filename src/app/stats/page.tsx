import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { FORMATS, FORMAT_LABELS, RATINGS, RATING_LABELS, type LibraryBook } from "@/lib/books";
import { getLibrary } from "@/lib/library";

export const metadata: Metadata = { title: "Stats" };

type YearStats = {
  year: string;
  books: number;
  pages: number;
  dnf: number;
  formats: { label: string; count: number }[];
  ratings: { label: string; count: number }[];
};

const NO_DATE = "No end date";

function buildStats(library: LibraryBook[]) {
  const byYear = new Map<string, LibraryBook[]>();
  const dnfByYear = new Map<string, number>();
  for (const book of library) {
    const year = book.endDate?.slice(0, 4) ?? NO_DATE;
    if (book.shelf === "finished") byYear.set(year, [...(byYear.get(year) ?? []), book]);
    if (book.shelf === "dnf") dnfByYear.set(year, (dnfByYear.get(year) ?? 0) + 1);
  }

  const years: YearStats[] = [...byYear.entries()].map(([year, books]) => {
    const tally = <T extends string>(values: (T | null)[], order: readonly T[], labels: Record<T, string>) =>
      [
        ...order.map((key) => ({ label: labels[key], count: values.filter((v) => v === key).length })),
        { label: "Not set", count: values.filter((v) => v === null).length },
      ].filter((item) => item.count > 0);
    return {
      year,
      books: books.length,
      pages: books.reduce((sum, b) => sum + (b.pageCount ?? 0), 0),
      dnf: dnfByYear.get(year) ?? 0,
      formats: tally(books.map((b) => b.format), FORMATS, FORMAT_LABELS),
      ratings: tally(books.map((b) => b.rating), RATINGS, RATING_LABELS),
    };
  });

  // Newest year first, with undated books last.
  years.sort((a, b) => (a.year === NO_DATE ? 1 : b.year === NO_DATE ? -1 : b.year.localeCompare(a.year)));
  return years;
}

const number = (n: number) => n.toLocaleString("en-GB");

export default async function StatsPage() {
  const user = await requireUser();
  const years = buildStats(await getLibrary(user.id));
  const dated = years.filter((y) => y.year !== NO_DATE);
  const chartYears = [...dated].reverse(); // Oldest to newest, left to right.
  const max = Math.max(1, ...dated.map((y) => y.books));
  const thisYear = new Date().getFullYear().toString();
  const current = years.find((y) => y.year === thisYear);

  return (
    <div className="min-h-dvh">
      <header className="bg-surface border-line border-b px-4 py-3 sm:px-6">
        <AppHeader>
          <Link href="/library" className="btn">
            <ArrowLeft aria-hidden size={18} /> Library
          </Link>
        </AppHeader>
      </header>

      <main id="main" className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <h1 className="font-serif text-3xl">Stats</h1>

        {years.length === 0 ? (
          <p className="bg-surface border-line text-muted rounded-2xl border p-6">
            Finish a book to start seeing your stats.
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                [`Finished in ${thisYear}`, number(current?.books ?? 0)],
                [`Pages in ${thisYear}`, number(current?.pages ?? 0)],
                ["Finished all time", number(years.reduce((s, y) => s + y.books, 0))],
              ].map(([label, value]) => (
                <div key={label} className="bg-surface border-line rounded-2xl border p-4">
                  <dt className="text-muted text-sm">{label}</dt>
                  <dd className="mt-1 font-serif text-3xl tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            {chartYears.length > 0 && (
              <section aria-labelledby="per-year" className="bg-surface border-line rounded-2xl border p-5">
                <h2 id="per-year" className="font-serif text-xl">
                  Books Finished per Year
                </h2>
                {/* The bars are a visual summary; the same numbers are in the table below. */}
                <div aria-hidden="true" className="border-line mt-6 flex h-48 items-end gap-3 border-b pb-px">
                  {chartYears.map((y) => (
                    <div key={y.year} className="flex h-full max-w-20 flex-1 flex-col items-center justify-end">
                      <span className="mb-1 text-sm font-medium tabular-nums">{y.books}</span>
                      <div
                        className="bg-accent w-full rounded-t"
                        style={{ height: `${Math.max(2, (y.books / max) * 100)}%` }}
                        title={`${y.year}: ${y.books} books`}
                      />
                    </div>
                  ))}
                </div>
                <div aria-hidden="true" className="text-muted mt-2 flex gap-3 text-sm">
                  {chartYears.map((y) => (
                    <span key={y.year} className="max-w-20 flex-1 text-center tabular-nums">
                      {y.year}
                    </span>
                  ))}
                </div>

                <table className="mt-6 w-full text-left text-sm">
                  <caption className="sr-only">Books and pages finished per year</caption>
                  <thead className="text-muted">
                    <tr className="border-line border-b">
                      <th scope="col" className="py-2 font-medium">Year</th>
                      <th scope="col" className="py-2 text-right font-medium">Finished</th>
                      <th scope="col" className="py-2 text-right font-medium">Pages</th>
                      <th scope="col" className="py-2 text-right font-medium">DNF</th>
                    </tr>
                  </thead>
                  <tbody>
                    {years.map((y) => (
                      <tr key={y.year} className="border-line border-b last:border-0">
                        <th scope="row" className="py-2 font-medium">{y.year}</th>
                        <td className="py-2 text-right tabular-nums">{number(y.books)}</td>
                        <td className="py-2 text-right tabular-nums">{number(y.pages)}</td>
                        <td className="py-2 text-right tabular-nums">{number(y.dnf)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {years.some((y) => y.year === NO_DATE) && (
                  <p className="text-muted mt-3 text-xs">
                    Books on Finished without an end date are counted under “{NO_DATE}”. Add an end date to place them in a
                    year.
                  </p>
                )}
              </section>
            )}

            <section aria-labelledby="breakdown" className="space-y-3">
              <h2 id="breakdown" className="font-serif text-xl">
                Year by Year
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {years.map((y) => (
                  <article key={y.year} aria-labelledby={`year-${y.year}`} className="bg-surface border-line rounded-2xl border p-4">
                    <h3 id={`year-${y.year}`} className="font-serif text-lg">
                      {y.year}
                    </h3>
                    <p className="text-muted text-sm">
                      {number(y.books)} {y.books === 1 ? "book" : "books"}, {number(y.pages)} pages
                    </p>
                    {[
                      ["By Format", y.formats],
                      ["By Rating", y.ratings],
                    ].map(([title, items]) => (
                      <div key={title as string} className="mt-3">
                        <h4 className="label">{title as string}</h4>
                        <ul className="space-y-0.5 text-sm">
                          {(items as YearStats["formats"]).map((item) => (
                            <li key={item.label} className="flex justify-between gap-4">
                              <span>{item.label}</span>
                              <span className="tabular-nums">{item.count}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
