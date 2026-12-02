"use server";

import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/drizzle";
import { categories } from "@/db/schema";
import { requireUserForAction } from "@/lib/auth";
import { categoryNameProblem, cleanCategoryName } from "@/lib/books";

export type CategoryResult = { ok: boolean; message: string };

function done(message: string): CategoryResult {
  revalidatePath("/library");
  return { ok: true, message };
}

/** The user's category with this name (ignoring capital letters), if any. */
async function findByName(userId: number, name: string, exceptId?: number) {
  const [row] = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(
      and(
        eq(categories.userId, userId),
        sql`lower(${categories.name}) = lower(${name})`,
        exceptId ? ne(categories.id, exceptId) : undefined,
      ),
    );
  return row;
}

/** Statements that move every book from one category into another, then delete the first. */
function mergeStatements(fromId: number, intoId: number) {
  return [
    db.execute(sql`
      INSERT INTO book_categories (book_id, category_id)
      SELECT book_id, ${intoId} FROM book_categories WHERE category_id = ${fromId}
      ON CONFLICT DO NOTHING
    `),
    db.delete(categories).where(eq(categories.id, fromId)),
  ] as const;
}

export async function createCategory(rawName: string): Promise<CategoryResult> {
  const user = await requireUserForAction();
  const name = cleanCategoryName(String(rawName ?? ""));
  const problem = categoryNameProblem(name);
  if (problem) return { ok: false, message: problem };

  const inserted = await db
    .insert(categories)
    .values({ userId: user.id, name })
    .onConflictDoNothing()
    .returning({ id: categories.id });
  if (inserted.length === 0) {
    const existing = await findByName(user.id, name);
    return { ok: false, message: `You already have a category called ${existing?.name ?? name}.` };
  }
  return done(`Added ${name}.`);
}

/** Renames a category. If another category already has that name, the two are merged. */
export async function renameCategory(id: number, rawName: string): Promise<CategoryResult> {
  const user = await requireUserForAction();
  const name = cleanCategoryName(String(rawName ?? ""));
  const problem = categoryNameProblem(name);
  if (problem) return { ok: false, message: problem };

  const [current] = await db
    .select({ name: categories.name })
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  if (!current) return { ok: false, message: "That category couldn't be found." };

  const existing = await findByName(user.id, name, id);
  if (existing) {
    await db.batch(mergeStatements(id, existing.id));
    return done(`Merged ${current.name} into ${existing.name}.`);
  }
  await db.update(categories).set({ name }).where(eq(categories.id, id));
  return done(`Renamed ${current.name} to ${name}.`);
}

/** Merges several categories into one with the given name. */
export async function mergeCategories(ids: number[], rawName: string): Promise<CategoryResult> {
  const user = await requireUserForAction();
  const name = cleanCategoryName(String(rawName ?? ""));
  const problem = categoryNameProblem(name);
  if (problem) return { ok: false, message: problem };
  const unique = Array.isArray(ids) ? [...new Set(ids)] : [];
  if (unique.length < 2 || unique.length > 500 || !unique.every((id) => Number.isSafeInteger(id))) {
    return { ok: false, message: "Choose two or more categories to merge." };
  }

  const owned = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, user.id), inArray(categories.id, unique)));
  if (owned.length !== unique.length) return { ok: false, message: "Some of those categories couldn't be found." };

  // Keep the category that already has this name, or else the first one chosen.
  const target = (await findByName(user.id, name))?.id ?? unique[0];
  const others = unique.filter((id) => id !== target);
  // Renamed last, once any other category with this name has been merged away.
  const rename = db.update(categories).set({ name }).where(eq(categories.id, target));
  await db.batch([...others.flatMap((id) => mergeStatements(id, target)), rename] as [typeof rename]);
  return done(`Merged ${unique.length} categories into ${name}.`);
}

export async function deleteCategory(id: number): Promise<CategoryResult> {
  const user = await requireUserForAction();
  // Books stay; only their link to this category goes (ON DELETE CASCADE).
  const deleted = await db
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)))
    .returning({ name: categories.name });
  if (deleted.length === 0) return { ok: false, message: "That category couldn't be found." };
  return done(`Deleted ${deleted[0].name}.`);
}
