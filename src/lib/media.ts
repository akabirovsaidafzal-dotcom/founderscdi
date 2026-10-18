export function youtubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}

/** TED talk slug from a ted.com talk URL (embedded via embed.ted.com). */
export function tedSlug(url: string) {
  const m = url.match(/ted\.com\/talks\/([\w-]+)/);
  return m ? m[1] : null;
}

export const isAudio = (url: string) => /\.(mp3|m4a|ogg|wav|aac)(\?|$)/i.test(url);
export const isVideoFile = (url: string) => /\.(mp4|webm|mov)(\?|$)/i.test(url);
