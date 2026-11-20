/*
 * Small fixed-window rate limiter kept in memory. On Vercel each warm instance has its own
 * window, so this caps bursts (double clicks, scripts) rather than being a global quota;
 * correctness never depends on it (the database indexes do that).
 */
const hits = new Map<string, { n: number; until: number }>();

export function rateLimited(key: string, max: number, windowMs: number, now = Date.now()) {
  const h = hits.get(key);
  if (!h || now >= h.until) {
    hits.set(key, { n: 1, until: now + windowMs });
    if (hits.size > 5000) for (const [k, v] of hits) if (now >= v.until) hits.delete(k);
    return false;
  }
  h.n++;
  return h.n > max;
}
