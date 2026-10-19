import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

/*
 * Claude, server-side only. Everything AI in the platform goes through here.
 * Off until ANTHROPIC_API_KEY is set in the environment (Vercel → Settings → Environment Variables);
 * every caller has a non-AI fallback, so the site works either way. The key never reaches the browser.
 */

export const AI_MODEL = "claude-opus-5-5";

export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

let client: Anthropic | null = null;
function getClient() {
  if (!aiEnabled()) throw new AiUnavailable();
  client ??= new Anthropic({ timeout: 5 * 60_000, maxRetries: 2 });
  return client;
}

export class AiUnavailable extends Error {
  constructor() {
    super("AI isn't connected yet. Add ANTHROPIC_API_KEY in the server settings.");
  }
}

type Content = Anthropic.Beta.BetaContentBlockParam[] | string;

/**
 * One structured call: the answer is validated against `schema` before it's returned.
 * Uses Anthropic's server-side fallback, so a declined request is retried on a fallback model automatically.
 */
export async function aiJson<S extends z.ZodType>(opts: { system: string; content: Content; schema: S; effort?: "low" | "medium" | "high"; maxTokens?: number }): Promise<z.infer<S>> {
  const res = await getClient().beta.messages.parse({
    model: AI_MODEL,
    max_tokens: opts.maxTokens ?? 32000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(opts.schema) },
    system: opts.system,
    messages: [{ role: "user", content: opts.content }],
  });
  if (res.stop_reason === "refusal") throw new Error("The AI declined this file. Convert it manually or try a different file.");
  if (res.stop_reason === "max_tokens") throw new Error("The file is too long for one conversion. Split it into smaller files.");
  if (!res.parsed_output) throw new Error("The AI answer didn't match the expected format. Try again.");
  return res.parsed_output as z.infer<S>;
}

/** Friendly message for any AI failure (never leaks keys or internals). */
export function aiError(e: unknown) {
  if (e instanceof AiUnavailable) return e.message;
  if (e instanceof Anthropic.AuthenticationError) return "The AI key was rejected. Check ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.RateLimitError) return "The AI is busy right now. Try again in a minute.";
  if (e instanceof Anthropic.BadRequestError) return "The AI couldn't read this file. Try a smaller or cleaner file.";
  if (e instanceof Anthropic.APIError) return "The AI service had a problem. Try again.";
  if (e instanceof Error && !/key|token|secret/i.test(e.message)) return e.message;
  return "Something went wrong with the AI request.";
}
