import { put } from "@vercel/blob";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { AiError, AiUnavailable } from "./ai";

/*
 * Library cover pictures (optional, admin-triggered). OpenAI image generation (OPENAI_IMAGE_MODEL,
 * default gpt-image-1) at low quality and compressed WebP, so one cover costs about a cent and weighs ~100 KB.
 * Saved to Vercel Blob when connected, otherwise into media_files and served by /api/media/[id].
 */
export async function generateCoverImage(topic: { title: string; summary?: string; body?: string }): Promise<string> {
  if (!process.env.OPENAI_API_KEY) throw new AiUnavailable();
  const model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
  const about = [topic.title, topic.summary, (topic.body ?? "").slice(0, 400)].filter(Boolean).join(" — ");
  const prompt = `A cover illustration for an English-learning article. Topic: ${about}
Style: modern editorial illustration, calm and professional, soft natural light, simple composition with one clear subject that shows the topic.
Colours: mostly neutral warm greys and off-white, with a few accents in red (#ED1515) and charcoal (#1F2023).
No text, no letters, no numbers, no logos, no watermarks, no people's faces in close-up.`;
  let res: Response;
  try {
    res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model, prompt, size: "1536x1024", quality: "low", output_format: "webp", output_compression: 70, n: 1 }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new AiError("The image service didn't answer in time. Try again.");
  }
  if (!res.ok) {
    const err = ((await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null)?.error;
    console.error(`OpenAI image ${res.status} ${err?.code ?? ""}: ${(err?.message ?? "").replace(/sk-[A-Za-z0-9_*-]+/g, "[key]").slice(0, 240)}`);
    if (res.status === 401) throw new AiError("The OpenAI key was rejected.");
    if (err?.code === "insufficient_quota") throw new AiError("The OpenAI account has no credit left.");
    if (res.status === 403) throw new AiError("This OpenAI account can't use image generation yet (the organisation may need verifying at platform.openai.com).");
    if (err?.code === "moderation_blocked") throw new AiError("The image service refused this topic. Upload a cover instead.");
    throw new AiError(`The image service returned an error (${res.status}).`);
  }
  const b64 = ((await res.json()) as { data?: { b64_json?: string }[] }).data?.[0]?.b64_json;
  if (!b64) throw new AiError("The image service returned no picture. Try again.");

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`founders/covers/${newId("cv")}.webp`, Buffer.from(b64, "base64"), { access: "public", contentType: "image/webp" });
    return blob.url;
  }
  const id = newId("md");
  const db = await getDb();
  await db.insert(schema.mediaFiles).values({ id, contentType: "image/webp", data: b64 });
  return `/api/media/${id}`;
}
