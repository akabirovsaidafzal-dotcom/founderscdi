import type { Part, TestContent } from "./types";

/**
 * What the exam player should play, best choice first. Each choice is a list of files played one after another.
 * A full test uses its main recording; when that is missing or fails to load, it plays the part recordings in order.
 */
export function playlists(content: Pick<TestContent, "skill" | "parts">, shared: string | null, fullScope: boolean, part?: Part): string[][] {
  if (content.skill !== "listening") return [];
  if (!fullScope) {
    const src = part?.audioUrl || shared;
    return src ? [[src]] : [];
  }
  const out: string[][] = [];
  if (shared) out.push([shared]);
  // a missing part would put every later part at the wrong moment, so only a complete set is used
  if (content.parts.length && content.parts.every((p) => p.audioUrl)) out.push(content.parts.map((p) => p.audioUrl!));
  return out;
}

/** Which file, and where in it, a recording started `elapsed` seconds ago has reached. Null when it is over. */
export function positionAt(durations: number[], elapsed: number): { track: number; at: number } | null {
  let rest = Math.max(0, elapsed);
  for (let track = 0; track < durations.length; track++) {
    if (rest < durations[track]) return { track, at: rest };
    rest -= durations[track];
  }
  return null;
}
