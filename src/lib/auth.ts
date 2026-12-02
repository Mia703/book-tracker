import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { users } from "@/db/schema";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  createSessionToken,
  getAllowedEmails,
  verifySessionToken,
} from "./session";

export type CurrentUser = {
  id: number;
  firstName: string;
  lastName: string;
  /** The account's email. */
  email: string;
  /** The allowed email used to sign in (may be the backup email). */
  sessionEmail: string;
};

/**
 * The signed-in user, or null. Checks the cookie's signature, that the email is
 * still allowed, and that the account still exists, on every call.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const session = await verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !getAllowedEmails().includes(session.email)) return null;

  const [user] = await db.select().from(users).where(eq(users.id, session.uid));
  if (!user) return null;

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    sessionEmail: session.email,
  };
}

/** For pages: the signed-in user, or a redirect to the sign-in page. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return user;
}

/** For server actions: the signed-in user, or an error. */
export async function requireUserForAction() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Your session has ended. Sign in again.");
  return user;
}

export async function startSession(uid: number, email: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(uid, email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
