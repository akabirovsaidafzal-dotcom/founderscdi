import { NextResponse, type NextRequest } from "next/server";

/*
 * One deployment, four websites:
 *   founderscdi.uz            → students
 *   admin.founderscdi.uz      → admin console
 *   teacher.founderscdi.uz    → teacher portal
 *   studio.founderscdi.uz     → creator studio (content managers)
 * Sessions are per host, so each portal has its own sign-in.
 * Locally: admin.localhost:3000, teacher.localhost:3000, studio.localhost:3000.
 */

const PORTALS = { admin: "/admin", teacher: "/teacher", studio: "/admin/tests", creator: "/admin/tests" } as const;
type Sub = keyof typeof PORTALS;

export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const sub = host.split(".")[0] as Sub;
  const home = PORTALS[sub];
  const headers = new Headers(req.headers);
  headers.set("x-portal", home ? (sub === "creator" ? "studio" : sub) : "student");
  if (!home) return NextResponse.next({ request: { headers } });

  const { pathname } = req.nextUrl;
  if (pathname === "/") return NextResponse.redirect(new URL(home, req.url));
  // student pages live on the main site
  if (/^\/(student|onboarding|exam)(\/|$)/.test(pathname)) {
    const main = new URL(req.url);
    main.host = host.split(".").slice(1).join(".");
    return NextResponse.redirect(main);
  }
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/|api/|brand/|login/|videos/|uploads/|icon.png|favicon.ico).*)"],
};
