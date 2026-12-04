import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "daily_task_session_token";
const SECRET = process.env.AUTH_SECRET || "daily-task-tracker-default-secret-salt-2025";

async function verifyTokenEdge(token: string): Promise<boolean> {
  try {
    const parts = token.split(".");
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    if (parts.length === 2) {
      const [encodedPayload, signature] = parts;
      if (!encodedPayload || !signature) return false;
      const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(encodedPayload));
      const expectedSig = Array.from(new Uint8Array(sigBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      if (signature !== expectedSig) return false;
      const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
      const decoded = JSON.parse(atob(padded));
      if (decoded.exp && decoded.exp < Date.now()) return false;
      return Boolean(decoded.id && decoded.email);
    }

    if (parts.length === 3) {
      const [header, payload, sig] = parts;
      const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(`${header}.${payload}`));
      const expectedB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuffer)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      if (sig !== expectedB64) return false;
      const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
      const decoded = JSON.parse(atob(padded));
      if (decoded.exp && decoded.exp * 1000 < Date.now()) return false;
      return Boolean(decoded.id && decoded.email);
    }

    return false;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const isAuthenticated = sessionToken ? await verifyTokenEdge(sessionToken) : false;

  const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/register");
  const isProtectedPage =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/tasks") ||
    pathname.startsWith("/clients") ||
    pathname.startsWith("/modules") ||
    pathname.startsWith("/reports") ||
    pathname.startsWith("/settings");

  if (!isAuthenticated && isProtectedPage) {
    const url = new URL("/login", request.url);
    url.searchParams.set("from", pathname);
    const response = NextResponse.redirect(url);
    if (sessionToken) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  if (isAuthenticated && isAuthPage) {
    return NextResponse.redirect(new URL("/tasks", request.url));
  }

  if (!isAuthenticated && sessionToken) {
    const response = NextResponse.next();
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/tasks/:path*",
    "/clients/:path*",
    "/modules/:path*",
    "/reports/:path*",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};
