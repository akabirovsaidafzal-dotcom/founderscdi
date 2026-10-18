import fs from "node:fs";
import path from "node:path";
import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/lib/db";
import { getUser, homeFor } from "@/lib/auth";
import { AuthPanel } from "./auth-panel";
import { Scene3D } from "./scene-3d";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const u = await getUser();
  if (u) redirect(homeFor(u.role));
  const { tab } = await searchParams;
  const db = await getDb();
  const teachers = await db
    .select({ id: schema.users.id, name: schema.users.fullName })
    .from(schema.users)
    .where(eq(schema.users.role, "teacher"))
    .orderBy(asc(schema.users.fullName));
  const local = fs.existsSync(path.join(process.cwd(), "public", "videos", "login.mp4"));
  const video = local ? "/videos/login.mp4" : process.env.NEXT_PUBLIC_LOGIN_VIDEO_URL || "https://founderscdi.uz/videos/login.mp4";

  return (
    <main className="relative grid min-h-dvh lg:grid-cols-[1.08fr_1fr]">
      <Scene3D video={video} />
      <section className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <AuthPanel teachers={teachers} initialTab={tab === "register" ? "register" : "signin"} />
      </section>
    </main>
  );
}
