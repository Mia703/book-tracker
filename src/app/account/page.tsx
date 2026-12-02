import { ArrowLeft, Download, LogOut } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { signOut } from "@/actions/auth";
import AppHeader from "@/components/AppHeader";
import { DeleteAccountForm, DetailsForm } from "@/components/AccountForms";
import ImportPanel from "@/components/ImportPanel";
import { db } from "@/db/drizzle";
import { books } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { TEMPLATE_COLUMNS } from "@/lib/import";

export const metadata: Metadata = { title: "Your account" };

function Section({
  id,
  title,
  children,
  danger,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <section
      aria-labelledby={id}
      className={danger ? "border-danger bg-danger-soft rounded-2xl border p-5" : "bg-surface border-line rounded-2xl border p-5"}
    >
      <h2 id={id} className={danger ? "text-danger font-serif text-xl" : "font-serif text-xl"}>
        {title}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

export default async function AccountPage() {
  const user = await requireUser();
  const [{ total }] = await db.select({ total: count() }).from(books).where(eq(books.userId, user.id));
  const bookCount = `${total} ${total === 1 ? "book" : "books"}`;

  return (
    <div className="min-h-dvh">
      <header className="bg-surface border-line border-b px-4 py-3 sm:px-6">
        <AppHeader>
          <Link href="/library" className="btn">
            <ArrowLeft aria-hidden size={18} /> Library
          </Link>
        </AppHeader>
      </header>

      <main id="main" className="mx-auto max-w-2xl space-y-4 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-serif text-3xl">Your account</h1>
          <p className="text-muted mt-1 text-sm">
            Signed in as {user.sessionEmail}. You stay signed in on this device for 30 days.
          </p>
        </div>

        <Section id="details" title="Your details">
          <DetailsForm firstName={user.firstName} lastName={user.lastName} email={user.email} />
        </Section>

        <Section id="export" title="Export your library">
          <p className="text-muted text-sm">
            Download every book with its shelf, dates, rating, format, and comments ({bookCount}). The CSV uses the same
            columns as the import template, so you can import it again later.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="btn" href="/api/export?format=csv" download>
              <Download aria-hidden size={16} /> Download CSV
            </a>
            <a className="btn" href="/api/export?format=json" download>
              <Download aria-hidden size={16} /> Download JSON
            </a>
          </div>
        </Section>

        <Section id="import" title="Import books">
          <ImportPanel
            required={TEMPLATE_COLUMNS.filter((c) => "required" in c).map((c) => c.heading)}
            optional={TEMPLATE_COLUMNS.filter((c) => !("required" in c)).map((c) => c.heading)}
          />
        </Section>

        <Section id="sign-out" title="Sign out">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted text-sm">Ends your session on this device.</p>
            <form action={signOut}>
              <button type="submit" className="btn">
                <LogOut aria-hidden size={16} /> Sign out
              </button>
            </form>
          </div>
        </Section>

        <Section id="delete" title="Delete account" danger>
          <p className="text-muted text-sm">
            This permanently deletes your account, all {bookCount}, and every comment. It can&apos;t be undone, so download
            an export first.
          </p>
          <DeleteAccountForm email={user.sessionEmail} />
        </Section>
      </main>
    </div>
  );
}
