/**
 * First line of role separation: runs before any layout or page renders, so a page's data
 * loading can never start for the wrong role. (Layouts, pages and API routes re-check on the
 * server as defence in depth — the cookie here is not trusted for anything beyond routing.)
 */
import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const role = req.cookies.get("sms_role")?.value;
  const { pathname } = req.nextUrl;
  const needs = pathname.startsWith("/staff") ? "staff" : pathname.startsWith("/student") ? "student" : null;
  if (needs && role !== needs) return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/staff/:path*", "/student/:path*"] };
