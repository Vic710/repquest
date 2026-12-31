import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PREFIXES = [
  "/signin",
  "/reset",
  "/api/auth",
  "/api/billing/webhook",
  "/api/health",
  "/api/billing/status",
  "/_next",
  "/icon",
  "/manifest",
  "/og.jpg",
  "/favicon",
];

function releaseMode(): boolean {
  const value = process.env.REPQUEST_RELEASE_MODE?.trim() || process.env.NEXT_PUBLIC_REPQUEST_RELEASE_MODE?.trim();
  return value === "1" || value === "true";
}

function guestDemo(): boolean {
  const value = process.env.REPQUEST_GUEST_DEMO?.trim().toLowerCase();
  return value !== "0" && value !== "false" && value !== "no";
}

export function proxy(request: NextRequest) {
  if (!releaseMode() || guestDemo()) {
    return NextResponse.next();
  }
  const { pathname } = request.nextUrl;
  if (PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(prefix))) {
    return NextResponse.next();
  }
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }
  const session = request.cookies.get("rq_session")?.value;
  if (!session && pathname !== "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/signin";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|glb|mp4|mp3|webmanifest)$).*)"],
};
