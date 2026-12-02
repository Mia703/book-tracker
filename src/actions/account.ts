"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/drizzle";
import { users } from "@/db/schema";
import { endSession, requireUserForAction } from "@/lib/auth";

export type DetailsState = {
  status: "idle" | "saved" | "error";
  message?: string;
  fieldErrors?: { firstName?: string; lastName?: string };
};

export async function updateDetails(_prev: DetailsState, formData: FormData): Promise<DetailsState> {
  const user = await requireUserForAction();
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();

  const fieldErrors: DetailsState["fieldErrors"] = {};
  if (!firstName) fieldErrors.firstName = "Enter your first name.";
  else if (firstName.length > 100) fieldErrors.firstName = "Keep this under 100 characters.";
  if (!lastName) fieldErrors.lastName = "Enter your last name.";
  else if (lastName.length > 100) fieldErrors.lastName = "Keep this under 100 characters.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors };
  }

  await db.update(users).set({ firstName, lastName }).where(eq(users.id, user.id));
  revalidatePath("/account");
  return { status: "saved", message: "Changes saved." };
}

export type DeleteState = { error?: string };

/** Deletes the account and every book. The person must type the email they signed in with. */
export async function deleteAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const user = await requireUserForAction();
  const typed = String(formData.get("confirmEmail") ?? "").trim().toLowerCase();
  if (!typed) return { error: "Type your email to confirm." };
  if (typed !== user.sessionEmail) return { error: "That email doesn't match the one you signed in with." };

  // Books and reading records are removed with the account (ON DELETE CASCADE).
  await db.delete(users).where(eq(users.id, user.id));
  await endSession();
  redirect("/?deleted=1");
}
