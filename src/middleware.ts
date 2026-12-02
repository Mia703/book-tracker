import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, getAllowedEmails, verifySessionToken } from "@/lib/session";

/**
 * Sends signed-out visitors to the sign-in page, and signed-in visitors from
 * the sign-in page to their library. Pages and actions check the session again
 * themselves; this only handles the redirects.
 */
export async function middleware(request: NextRequest) {
  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  const signedIn = !!session && getAllowedEmails().includes(session.email);
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    return signedIn ? NextResponse.redirect(new URL("/library", request.url)) : NextResponse.next();
  }
  if (!signedIn) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/library/:path*", "/account/:path*", "/stats/:path*"],
};
