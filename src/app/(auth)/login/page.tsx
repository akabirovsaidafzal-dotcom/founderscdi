import fs from "node:fs";
import { ExpiredNotice } from "./expired-notice";
import path from "node:path";
import { and, asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb, schema } from "@/lib/db";
import { currentSid, getUser, homeFor } from "@/lib/auth";
import { ResumeIfUnlocked } from "@/components/tab-lock";
import { portalFromHost, portalOf } from "@/lib/portals";
import { AuthPanel } from "./auth-panel";
import { Stage } from "./stage";
import { StaffLogin } from "./staff-login";

export const metadata = { title: "Sign in" };
/* the phone keyboard shrinks the layout instead of covering the form, so the submit button stays reachable */
export const viewport = { themeColor: "#ED1515", interactiveWidget: "resizes-content" as const };

/** Every image placed in /public/login appears on the sign-in stage (sorted by file name). */
function loginImages() {
  try {
    const dir = path.join(process.cwd(), "public", "login");
    return fs
      .readdirSync(dir)
      .filter((f) => /\.(png|webp|jpe?g|avif)$/i.test(f))
      .sort()
      .map((f) => `/login/${f}`);
  } catch {
    return [];
  }
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ tab?: string; expired?: string }> }) {
  const sp = await searchParams;
  const expired = sp.expired ? <ExpiredNotice /> : null;
  const u = await getUser();
  const sid = u ? await currentSid() : null;
  const resume = u ? <ResumeIfUnlocked sid={sid} to={u.role === "student" && !u.onboarded ? "/onboarding" : homeFor(u.role)} /> : null;
  const h = await headers();
  const portal = portalFromHost(h.get("host"));
  const main = portalOf(h.get("host") ?? "")?.main;
  if (portal !== "student")
    return (
      <>
        {resume}
        {expired}
        <StaffLogin portal={portal} showBack={false} studentHref={main ? `//${main}/login` : "/login"} />
      </>
    );

  const { tab } = sp;
  const db = await getDb();
  const teachers = await db
    .select({ id: schema.users.id, name: schema.users.fullName })
    .from(schema.users)
    .where(and(eq(schema.users.role, "teacher"), eq(schema.users.status, "active")))
    .orderBy(asc(schema.users.fullName));
  const local = fs.existsSync(path.join(process.cwd(), "public", "videos", "login.mp4"));
  const video = local ? "/videos/login.mp4" : process.env.NEXT_PUBLIC_LOGIN_VIDEO_URL || "https://founderscdi.uz/videos/login.mp4";

  return (
    // data-portal: the sign-in / sign-up form follows night mode like the rest of the site
    <main data-portal="auth" className="relative grid min-h-svh bg-paper text-ink lg:grid-cols-[minmax(0,1.15fr)_minmax(440px,1fr)]">
      {resume}
      {expired}
      <Stage video={video} images={loginImages()} />
      <section className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.10),transparent_65%)]" />
          <div className="absolute -bottom-40 left-10 h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgb(31_32_35/0.06),transparent_65%)]" />
        </div>
        <AuthPanel teachers={teachers} initialTab={tab === "register" ? "register" : "signin"} />
      </section>
    </main>
  );
}
