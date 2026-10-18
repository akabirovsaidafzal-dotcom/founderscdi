import { NextResponse, type NextRequest } from "next/server";

/*
 * One deployment, four websites. Browsers keep sign-in cookies per address, so giving every
 * role its own address lets a student, a teacher, an admin and a creator be signed in
 * at the same time in one browser:
 *
 *   founderscdi.vercel.app           → students        founderscdi.uz          (later)
 *   founderscdi-admin.vercel.app     → admin console   admin.founderscdi.uz
 *   founderscdi-teacher.vercel.app   → teacher portal  teacher.founderscdi.uz
 *   founderscdi-studio.vercel.app    → creator studio  studio.founderscdi.uz
 *
 * Locally: admin.localhost:3100, teacher.localhost:3100, studio.localhost:3100.
 */

import { HOME, PORTAL_HOSTS, STAFF_PATH, portalOf } from "./lib/portals";

function redirectTo(req: NextRequest, host: string, pathname: string, keepQuery = true) {
  const url = new URL(req.url);
  url.host = host; // includes the port locally
  url.pathname = pathname;
  if (!keepQuery) url.search = "";
  return NextResponse.redirect(url);
}

export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const { pathname } = req.nextUrl;
  const headers = new Headers(req.headers);
  const p = portalOf(host);

  if (!p) {
    // student site: staff pages move to their own address so their sign-in stays separate
    const portalHost = PORTAL_HOSTS[host];
    if (portalHost) {
      const staff = /^\/staff\/(admin|teacher|creator)\/?$/.exec(pathname);
      if (staff) return redirectTo(req, portalHost(STAFF_PATH[staff[1]]), "/login");
      if (/^\/teacher(\/|$)/.test(pathname)) return redirectTo(req, portalHost("teacher"), pathname);
      if (/^\/admin(\/|$)/.test(pathname)) return redirectTo(req, portalHost("admin"), pathname);
    }
    headers.set("x-portal", "student");
    return NextResponse.next({ request: { headers } });
  }

  headers.set("x-portal", p.portal);
  if (pathname === "/") return NextResponse.redirect(new URL(HOME[p.portal], req.url));
  // the staff chooser and role pages are the plain /login here
  if (/^\/staff(\/|$)/.test(pathname)) {
    const url = new URL("/login", req.url);
    url.search = req.nextUrl.search;
    return NextResponse.redirect(url);
  }
  // student pages live on the main site
  if (/^\/(student|onboarding|exam)(\/|$)/.test(pathname)) return redirectTo(req, p.main, pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/|api/|brand/|login/|videos/|uploads/|icon.png|favicon.ico).*)"],
};
