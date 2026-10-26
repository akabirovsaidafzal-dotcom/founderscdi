import { put } from "@vercel/blob";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { AiError, AiUnavailable } from "./ai";

/*
 * Library cover pictures (optional, admin-triggered) with OpenAI image generation.
 * Accounts differ in which image models they may use, so the models are tried in turn:
 * OPENAI_IMAGE_MODEL (if set) → gpt-image-1 → gpt-image-1-mini → dall-e-3, each with the parameters it accepts.
 * Saved to Vercel Blob when connected, otherwise into media_files and served by /api/media/[id].
 */

type Attempt = { model: string; body: Record<string, unknown> };

const attempts = (prompt: string): Attempt[] => {
  const gpt = (model: string): Attempt => ({ model, body: { model, prompt, size: "1536x1024", quality: "low", n: 1 } });
  // small WebP first (≈100 KB); the plain request is the fallback if an account rejects the format options
  const webp = { ...gpt("gpt-image-1"), body: { ...gpt("gpt-image-1").body, output_format: "webp", output_compression: 70 } };
  const list = [webp, gpt("gpt-image-1"), gpt("gpt-image-1-mini"), { model: "dall-e-3", body: { model: "dall-e-3", prompt, size: "1792x1024", quality: "standard", response_format: "b64_json", n: 1 } }];
  const own = process.env.OPENAI_IMAGE_MODEL;
  if (own && !list.some((a) => a.model === own)) list.unshift(own.startsWith("dall-e") ? { model: own, body: { model: own, prompt, size: "1024x1024", response_format: "b64_json", n: 1 } } : gpt(own));
  else if (own) return [...list.filter((a) => a.model === own), ...list.filter((a) => a.model !== own)];
  return list;
};

const clean = (m: string) => m.replace(/sk-[A-Za-z0-9_*-]+/g, "[key]").slice(0, 220);

export async function generateCoverImage(topic: { title: string; summary?: string; body?: string }): Promise<string> {
  if (!process.env.OPENAI_API_KEY) throw new AiUnavailable();
  const about = [topic.title, topic.summary, (topic.body ?? "").slice(0, 300)].filter(Boolean).join(". ").replace(/\s+/g, " ");
  const prompt = `Cover illustration for an English-learning article about: ${about}
Modern flat editorial illustration, calm and professional, one clear subject that shows the topic, soft light.
Mostly warm greys and off-white with a few red (#ED1515) and charcoal (#1F2023) accents.
No text, letters, numbers, logos or watermarks.`;

  let last = "";
  for (const a of attempts(prompt)) {
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify(a.body),
        signal: AbortSignal.timeout(150_000),
      });
    } catch {
      throw new AiError("The image service didn't answer in time. Try again.");
    }
    if (res.ok) {
      const j = (await res.json()) as { data?: { b64_json?: string; url?: string }[] };
      const b64 = j.data?.[0]?.b64_json ?? (j.data?.[0]?.url ? Buffer.from(await (await fetch(j.data[0].url)).arrayBuffer()).toString("base64") : null);
      if (!b64) throw new AiError("The image service returned no picture. Try again.");
      return save(b64);
    }
    const err = ((await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null)?.error;
    last = clean(err?.message ?? `HTTP ${res.status}`);
    console.error(`OpenAI image ${a.model} ${res.status} ${err?.code ?? ""}: ${last}`);
    if (res.status === 401) throw new AiError("The OpenAI key was rejected.");
    if (err?.code === "insufficient_quota") throw new AiError("The OpenAI account has no credit left.");
    if (err?.code === "moderation_blocked" || err?.code === "content_policy_violation") throw new AiError("The image service refused this topic. Upload a cover instead.");
    // anything else (model not allowed, unknown parameter, organisation not verified…): try the next model
  }
  throw new AiError(`No image model worked on this OpenAI account. OpenAI said: ${last}`);
}

/** Covers are shown at most ~640 px wide: a 1280 px WebP (≈80 KB) instead of a 1–2 MB PNG. */
async function compact(b64: string): Promise<{ data: Buffer; type: string }> {
  const raw = Buffer.from(b64, "base64");
  try {
    const sharp = (await import("sharp")).default;
    return { data: await sharp(raw).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer(), type: "image/webp" };
  } catch {
    return { data: raw, type: b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("UklGR") ? "image/webp" : "image/jpeg" };
  }
}

async function save(b64: string) {
  const { data, type } = await compact(b64);
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`founders/covers/${newId("cv")}.${type.split("/")[1]}`, data, { access: "public", contentType: type });
    return blob.url;
  }
  const id = newId("md");
  const db = await getDb();
  await db.insert(schema.mediaFiles).values({ id, contentType: type, data: data.toString("base64") });
  return `/api/media/${id}`;
}
