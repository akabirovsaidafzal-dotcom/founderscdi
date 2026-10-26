"use server";

import { requireUser } from "@/lib/auth";
import { aiError } from "@/lib/ai";
import { audit } from "@/lib/audit";
import { generateCoverImage } from "@/lib/ai-image";

/** Admin / creator: an AI cover picture for a library item, from its title, summary and opening text. */
export async function generateCover(input: { title: string; summary: string; body: string }): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const u = await requireUser(["admin", "content_manager"]);
  const title = input.title.trim().slice(0, 200);
  if (!title) return { ok: false, error: "Add a title first, so the picture matches the topic." };
  try {
    const url = await generateCoverImage({ title, summary: input.summary.slice(0, 400), body: input.body.slice(0, 600) });
    await audit(u.id, "library.cover_ai", "library_item", null, { title });
    return { ok: true, url };
  } catch (e) {
    return { ok: false, error: aiError(e) };
  }
}
