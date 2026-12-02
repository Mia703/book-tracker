"use server";

import { asc, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/drizzle";
import { users } from "@/db/schema";
import { endSession, startSession } from "@/lib/auth";
import { getAllowedEmails } from "@/lib/session";

export type SignInState = {
  step: "email" | "name";
  email: string;
  error?: string;
  fieldErrors?: { email?: string; firstName?: string; lastName?: string };
};

/**
 * Email-only sign in. Every allowed email opens the same library: the oldest
 * account whose email is on the list. If there's no account yet, the first
 * sign-in asks for a name and creates one.
 */
export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const step = formData.get("step") === "name" ? "name" : "email";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { step: "email", email, fieldErrors: { email: "Enter a valid email address." } };
  }

  const allowed = getAllowedEmails();
  if (!allowed.includes(email)) {
    return { step: "email", email, fieldErrors: { email: "This email can't sign in to Shelf." } };
  }

  const [account] = await db
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.email, allowed))
    .orderBy(asc(users.id))
    .limit(1);

  let accountId = account?.id;

  if (!accountId) {
    if (step === "email") return { step: "name", email };

    const fieldErrors: SignInState["fieldErrors"] = {};
    if (!firstName) fieldErrors.firstName = "Enter your first name.";
    if (!lastName) fieldErrors.lastName = "Enter your last name.";
    if (firstName.length > 100) fieldErrors.firstName = "Keep this under 100 characters.";
    if (lastName.length > 100) fieldErrors.lastName = "Keep this under 100 characters.";
    if (Object.keys(fieldErrors).length > 0) return { step: "name", email, fieldErrors };

    const [created] = await db
      .insert(users)
      .values({ email, firstName, lastName })
      .returning({ id: users.id });
    accountId = created.id;
  }

  await startSession(accountId, email);
  redirect("/library");
}

export async function signOut() {
  await endSession();
  redirect("/");
}
