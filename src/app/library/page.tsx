import type { Metadata } from "next";
import LibraryView from "@/components/LibraryView";
import { requireUser } from "@/lib/auth";
import { getCategories, getLibrary } from "@/lib/library";

export const metadata: Metadata = { title: "Your library" };

export default async function LibraryPage() {
  const user = await requireUser();
  const [books, categories] = await Promise.all([getLibrary(user.id), getCategories(user.id)]);
  return <LibraryView books={books} categories={categories} />;
}
