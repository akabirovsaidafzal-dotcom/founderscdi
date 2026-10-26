/*
 * Which website a host is: the student site or one of the staff portals.
 * Shared by the proxy and the sign-in pages.
 */

export type Portal = "admin" | "teacher" | "studio";
export const HOME: Record<Portal, string> = { admin: "/admin", teacher: "/teacher", studio: "/admin/tests" };
export const STAFF_PATH: Record<string, Portal> = { admin: "admin", teacher: "teacher", creator: "studio" };

/** Student sites whose staff areas live on their own addresses (only where those addresses exist). */
export const PORTAL_HOSTS: Record<string, (p: Portal) => string> = {
  "founderscdi.vercel.app": (p) => `founderscdi-${p}.vercel.app`,
  "founderscdi.uz": (p) => `${p}.founderscdi.uz`,
  "www.founderscdi.uz": (p) => `${p}.founderscdi.uz`,
  // new domain (once registered and added in Vercel): every current address keeps working alongside it
  "foundersenglishschoolcdi.uz": (p) => `${p}.foundersenglishschoolcdi.uz`,
  "www.foundersenglishschoolcdi.uz": (p) => `${p}.foundersenglishschoolcdi.uz`,
};

export function portalOf(host: string): { portal: Portal; main: string } | null {
  const name = host.split(":")[0];
  const port = host.includes(":") ? ":" + host.split(":")[1] : "";
  // admin.founderscdi.uz, admin.localhost (creator.* is an alias of studio.*)
  const first = name.split(".")[0];
  const sub = first === "creator" ? "studio" : first;
  if (sub === "admin" || sub === "teacher" || sub === "studio") return { portal: sub, main: name.split(".").slice(1).join(".") + port };
  // founderscdi-admin.vercel.app
  const m = /^(.+)-(admin|teacher|studio|creator)\.vercel\.app$/.exec(name);
  if (m) return { portal: m[2] === "creator" ? "studio" : (m[2] as Portal), main: `${m[1]}.vercel.app${port}` };
  return null;
}

/** The portal a request belongs to, from its Host header (client-sent x-portal headers are ignored). */
export function portalFromHost(host: string | null | undefined): "student" | Portal {
  return portalOf((host ?? "").toLowerCase())?.portal ?? "student";
}
