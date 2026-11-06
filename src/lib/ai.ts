import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

/*
 * Every AI feature goes through here (server only — keys never reach the browser).
 *
 * Provider: OPENAI_API_KEY (preferred) or ANTHROPIC_API_KEY. With neither, AI features are off and
 * every caller falls back to its rule-based version.
 *
 * Kept cheap on purpose:
 *   - a small model by default (OPENAI_MODEL, default gpt-4o-mini); writing can use its own model
 *     (OPENAI_WRITING_MODEL — e.g. your fine-tuned essay checker)
 *   - short system prompts, input capped per task, a hard output-token cap per task
 *   - plain text instead of whole PDFs, temperature 0, JSON-only answers (no prose to pay for)
 */

export type AiTask = "convert" | "fix" | "library" | "vocab" | "spell" | "writing" | "sentence";

/** Output-token ceilings per task. */
const MAX_OUT: Record<AiTask, number> = { convert: 12000, fix: 12000, library: 3500, vocab: 4000, spell: 1200, writing: 1400, sentence: 220 };
/** Input ceilings (characters) per task — about 4 characters per token. */
export const MAX_IN: Record<AiTask, number> = { convert: 60000, fix: 60000, library: 24000, vocab: 2000, spell: 12000, writing: 9000, sentence: 600 };

export const aiProvider = (): "openai" | "anthropic" | null => (process.env.OPENAI_API_KEY ? "openai" : process.env.ANTHROPIC_API_KEY ? "anthropic" : null);
export const aiEnabled = () => aiProvider() !== null;

export class AiUnavailable extends Error {
  constructor() {
    super("AI isn't connected yet. Add OPENAI_API_KEY in the server settings.");
  }
}
export class AiError extends Error {}

const openaiModel = (task: AiTask) => (task === "writing" && process.env.OPENAI_WRITING_MODEL) || process.env.OPENAI_MODEL || "gpt-4o-mini";
const ANTHROPIC_MODEL = "claude-opus-5-5";

/** One structured call. The answer is validated against `schema` before it's returned. */
export async function aiJson<S extends z.ZodType>(opts: { task: AiTask; system: string; content: string; schema: S; pdf?: Uint8Array }): Promise<z.infer<S>> {
  const provider = aiProvider();
  if (!provider) throw new AiUnavailable();
  const content = opts.content.length > MAX_IN[opts.task] ? opts.content.slice(0, MAX_IN[opts.task]) : opts.content;
  return provider === "openai" ? openaiJson({ ...opts, content }) : anthropicJson({ ...opts, content });
}

/* ───────── OpenAI (Chat Completions + strict JSON schema) ───────── */

async function openaiJson<S extends z.ZodType>({ task, system, content, schema, pdf }: { task: AiTask; system: string; content: string; schema: S; pdf?: Uint8Array }): Promise<z.infer<S>> {
  const model = openaiModel(task);
  const reasoning = /^(o\d|gpt-5)/i.test(model.replace(/^ft:/, ""));
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: reasoning ? "developer" : "system", content: system },
      {
        role: "user",
        // a scanned PDF goes in as a file: the model reads the page images and their text
        content: pdf
          ? [
              { type: "file", file: { filename: "pages.pdf", file_data: `data:application/pdf;base64,${Buffer.from(pdf).toString("base64")}` } },
              { type: "text", text: content },
            ]
          : content,
      },
    ],
    response_format: { type: "json_schema", json_schema: { name: task, strict: true, schema: strictSchema(z.toJSONSchema(schema) as JsonSchema) } },
    max_completion_tokens: MAX_OUT[task],
  };
  if (reasoning) body.reasoning_effort = "low";
  else body.temperature = 0;

  let res: Response;
  try {
    res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(task === "convert" || task === "fix" ? 240_000 : 90_000),
    });
  } catch {
    throw new AiError("The AI service didn't answer in time. Try again.");
  }
  if (!res.ok) {
    // OpenAI explains the failure in error.code / error.message; keep it (minus anything key-like) for the logs and admins
    const err = ((await res.json().catch(() => null)) as { error?: { code?: string; type?: string; message?: string } } | null)?.error;
    const detail = (err?.message ?? "").replace(/sk-[A-Za-z0-9_*-]+/g, "[key]").slice(0, 240);
    console.error(`OpenAI ${res.status} ${err?.code ?? err?.type ?? ""} (${model}): ${detail}`);
    if (res.status === 401) throw new AiError("The OpenAI key was rejected. Check OPENAI_API_KEY in Vercel.");
    if (err?.code === "insufficient_quota" || err?.type === "insufficient_quota")
      throw new AiError("The OpenAI account has no credit. Add a payment method at platform.openai.com → Settings → Billing.");
    if (res.status === 429) throw new AiError("The AI is busy right now. Try again in a minute.");
    if (res.status === 404 || err?.code === "model_not_found") throw new AiError(`The AI model “${model}” isn't available on this OpenAI key.`);
    throw new AiError(`The AI service returned an error (${res.status}${detail ? `: ${detail}` : ""}).`);
  }
  const j = (await res.json()) as { choices?: { message?: { content?: string | null; refusal?: string | null }; finish_reason?: string }[] };
  const c = j.choices?.[0];
  if (c?.message?.refusal) throw new AiError("The AI declined this request.");
  if (c?.finish_reason === "length") throw new AiError("The input is too long for one AI request. Split it into smaller parts.");
  return validate(schema, c?.message?.content);
}

type JsonSchema = { [k: string]: unknown };
/** OpenAI strict mode: every object closed, every property required, no unsupported keywords. */
function strictSchema(s: JsonSchema): JsonSchema {
  const out: JsonSchema = {};
  for (const [k, v] of Object.entries(s)) {
    if (["$schema", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "minLength", "maxLength", "minItems", "maxItems", "pattern", "format", "default"].includes(k)) continue;
    if (k === "properties" && v && typeof v === "object") out[k] = Object.fromEntries(Object.entries(v as JsonSchema).map(([pk, pv]) => [pk, strictSchema(pv as JsonSchema)]));
    else if ((k === "items" || k === "additionalProperties") && v && typeof v === "object") out[k] = strictSchema(v as JsonSchema);
    else if ((k === "anyOf" || k === "oneOf" || k === "allOf") && Array.isArray(v)) out[k] = v.map((x) => strictSchema(x as JsonSchema));
    else out[k] = v;
  }
  if (out.type === "object" && out.properties) {
    out.additionalProperties = false;
    out.required = Object.keys(out.properties as JsonSchema);
  }
  return out;
}

/* ───────── Anthropic (alternative provider) ───────── */

let anthropic: Anthropic | null = null;
async function anthropicJson<S extends z.ZodType>({ task, system, content, schema, pdf }: { task: AiTask; system: string; content: string; schema: S; pdf?: Uint8Array }): Promise<z.infer<S>> {
  anthropic ??= new Anthropic({ timeout: 5 * 60_000, maxRetries: 2 });
  try {
    const res = await anthropic.beta.messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: MAX_OUT[task] + 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(schema) },
      system,
      messages: [
        {
          role: "user",
          content: pdf
            ? [
                { type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(pdf).toString("base64") } },
                { type: "text", text: content },
              ]
            : content,
        },
      ],
    });
    if (res.stop_reason === "refusal") throw new AiError("The AI declined this request.");
    if (res.stop_reason === "max_tokens") throw new AiError("The input is too long for one AI request. Split it into smaller parts.");
    if (!res.parsed_output) throw new AiError("The AI answer didn't match the expected format. Try again.");
    return res.parsed_output as z.infer<S>;
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("The AI key was rejected. Check ANTHROPIC_API_KEY.");
    if (e instanceof Anthropic.RateLimitError) throw new AiError("The AI is busy right now. Try again in a minute.");
    throw new AiError("The AI service had a problem. Try again.");
  }
}

function validate<S extends z.ZodType>(schema: S, raw: string | null | undefined): z.infer<S> {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "");
  } catch {
    throw new AiError("The AI answer couldn't be read. Try again.");
  }
  const r = schema.safeParse(data);
  if (!r.success) throw new AiError("The AI answer didn't match the expected format. Try again.");
  return r.data;
}

/** A tiny real request, so admins can see whether the AI works (and why not). */
export async function aiSelfTest(): Promise<{ ok: true; provider: string; model: string } | { ok: false; error: string }> {
  const provider = aiProvider();
  if (!provider) return { ok: false, error: new AiUnavailable().message };
  try {
    await aiJson({ task: "sentence", system: "Reply with ok=true.", content: "ping", schema: z.object({ ok: z.boolean() }) });
    return { ok: true, provider, model: provider === "openai" ? openaiModel("writing") : ANTHROPIC_MODEL };
  } catch (e) {
    return { ok: false, error: aiError(e) };
  }
}

/** Friendly message for any AI failure (never leaks keys or internals). */
export function aiError(e: unknown) {
  if (e instanceof AiUnavailable || e instanceof AiError) return e.message;
  return "Something went wrong with the AI request.";
}
