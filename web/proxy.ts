import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isBillingPreviewEnabled } from "./lib/billing-preview";
import { isMaintenanceEnabled, maintenanceHeaders } from "./lib/maintenance";
import { isWorkspaceOrderPreviewEnabled, WORKSPACE_ORDER_PREVIEW_PATH } from "./lib/workspace-order-preview";

/**
 * Auth gate (Next 16 renamed middleware -> proxy).
 *
 * Refreshes the Supabase session on every matched request (the access token
 * is short-lived) and writes any new session cookies to the response, as
 * @supabase/ssr requires. Signed-out visitors to app pages go to /login;
 * signed-in visitors with pending MFA (aal1 -> aal2) go to /two-step/challenge;
 * signed-in visitors to /login or /signup go to /checklist.
 */
const PROTECTED = ["/app", "/checklist"];
const AUTH_PAGES = ["/login", "/signup"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const protectedRoute = PROTECTED.some((path) => pathname === path || pathname.startsWith(path + "/"));
  const authPage = AUTH_PAGES.includes(pathname);

  const maintenance = isMaintenanceEnabled();
  if (pathname === "/maintenance") {
    return maintenance
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/", req.url));
  }

  if (maintenance && pathname !== "/api/site-status") {
    const init = { status: 503, headers: maintenanceHeaders() };
    if (pathname === "/api" || pathname.startsWith("/api/") || (req.method !== "GET" && req.method !== "HEAD")) {
      return NextResponse.json({ error: "Edge is undergoing maintenance. Try again later." }, init);
    }
    return NextResponse.rewrite(new URL("/maintenance", req.url), init);
  }

  if (pathname === WORKSPACE_ORDER_PREVIEW_PATH && !isWorkspaceOrderPreviewEnabled()) {
    return new NextResponse(null, { status: 404 });
  }

  // the chat moved to /checklist; keep old links working
  if (pathname === "/chat") {
    return NextResponse.redirect(new URL("/checklist" + req.nextUrl.search, req.url));
  }
  if (!protectedRoute && !authPage) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  let signedIn = false;
  let needsMfa = false;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(toSet, headers) {
          for (const { name, value } of toSet) req.cookies.set(name, value);
          res = NextResponse.next({ request: req });
          for (const { name, value, options } of toSet) res.cookies.set(name, value, options);
          for (const [h, v] of Object.entries(headers ?? {})) res.headers.set(h, v);
        },
      },
    });
    try {
      const { data } = await supabase.auth.getClaims();
      signedIn = Boolean(data?.claims?.sub);
      if (signedIn) {
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        needsMfa = aal?.nextLevel === "aal2" && aal?.currentLevel === "aal1";
      }
    } catch {
      signedIn = false;
      needsMfa = false;
    }
  }

  const redirect = (to: string) => {
    const r = NextResponse.redirect(new URL(to, req.url));
    // keep refreshed (or cleared) session cookies on the redirect too
    for (const c of res.cookies.getAll()) r.cookies.set(c);
    return r;
  };

  if (protectedRoute) {
    if (!signedIn) {
      return redirect("/login");
    }
    if (needsMfa) {
      const target = pathname + req.nextUrl.search;
      return redirect(`/two-step/challenge?from=${encodeURIComponent(target)}`);
    }
  }
  if (pathname === "/app/plans" && !isBillingPreviewEnabled()) {
    // Return a 404 before the App Router starts streaming the page.
    const notFound = NextResponse.rewrite(new URL("/404", req.url), { status: 404 });
    for (const c of res.cookies.getAll()) notFound.cookies.set(c);
    return notFound;
  }

  if (authPage && signedIn) {
    return redirect(needsMfa ? "/two-step/challenge" : "/checklist");
  }
  return res;
}

export const config = {
  matcher: [
    "/", "/app/:path*", "/checklist/:path*", "/chat", "/login", "/signup",
    "/forgot-password", "/reset-password", "/verify-email", "/two-step/:path*", "/maintenance",
    "/api/:path*", "/auth/:path*", "/privacy", "/terms",
  ],
};
