import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Next.js 16 Proxy enforcing route-level authentication and role redirects
 * before protected `/admin/*` and `/employee/*` routes render.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/share") || pathname.startsWith("/api/share")) {
    return NextResponse.next();
  }

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";

  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;

  const token = secret
    ? await getToken({
        req: request,
        secret,
        secureCookie: isHttps,
      })
    : null;

  const isAuthenticated = Boolean(token?.id);
  const isAdminRoute = pathname.startsWith("/admin");
  const isEmployeeRoute = pathname.startsWith("/employee");
  const isAuthPage =
    pathname === "/" || pathname === "/login" || pathname === "/register";

  if (isAdminRoute || isEmployeeRoute) {
    if (!isAuthenticated) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (token?.isActive === false) {
      return NextResponse.redirect(
        new URL("/login?error=AccountInactive", request.url)
      );
    }

    if (isAdminRoute && token?.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/employee", request.url));
    }

    if (isEmployeeRoute && token?.role !== "EMPLOYEE") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    if (
      pathname === "/employee/board" ||
      pathname.startsWith("/employee/board/")
    ) {
      return NextResponse.redirect(new URL("/employee/tasks", request.url));
    }

    return NextResponse.next();
  }

  if (isAuthPage && isAuthenticated && token?.isActive !== false) {
    const destination = token?.role === "ADMIN" ? "/admin" : "/employee";
    return NextResponse.redirect(new URL(destination, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/admin/:path*", "/employee/:path*", "/login", "/register"],
};
