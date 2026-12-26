import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const COOKIE = "sp_ws";

function valid(value: string | undefined): value is string {
  return Boolean(value && /^[0-9a-f-]{36}$/i.test(value));
}

export function middleware(request: NextRequest) {
  const existing = request.cookies.get(COOKIE)?.value;
  const id = valid(existing) ? existing : crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  if (!valid(existing)) {
    const current = requestHeaders.get("cookie");
    requestHeaders.set("cookie", current ? `${current}; ${COOKIE}=${id}` : `${COOKIE}=${id}`);
  }
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (!valid(existing)) {
    response.cookies.set(COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
