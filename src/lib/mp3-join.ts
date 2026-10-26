/*
 * Joins MP3 files into one, in the browser, without re-encoding (fast, no quality loss).
 * MP3 is a stream of independent frames, so files can be placed back to back once each file's tags
 * (ID3v2 at the start, ID3v1 at the end) and its VBR length header (Xing / Info / VBRI frame) are removed —
 * otherwise players would read the first part's length as the length of the whole recording.
 * All parts should share the same sample rate (IELTS recordings normally do); this is checked.
 */

const BITRATES: Record<string, number[]> = {
  // [version-layer] → kbps by index (Layer III only; IELTS audio is MP3)
  V1L3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  V2L3: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

type Frame = { len: number; rate: number };

function frameAt(b: Uint8Array, i: number): Frame | null {
  if (i + 4 > b.length || b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return null;
  const ver = (b[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
  const layer = (b[i + 1] >> 1) & 3; // 1 = Layer III
  const bi = (b[i + 2] >> 4) & 15;
  const si = (b[i + 2] >> 2) & 3;
  const pad = (b[i + 2] >> 1) & 1;
  if (ver === 1 || layer !== 1 || bi === 0 || bi === 15 || si === 3) return null;
  const kbps = (ver === 3 ? BITRATES.V1L3 : BITRATES.V2L3)[bi];
  const rate = RATES[ver][si];
  const len = Math.floor(((ver === 3 ? 144 : 72) * kbps * 1000) / rate) + pad;
  return len > 4 ? { len, rate } : null;
}

/** The audio frames of one MP3 file (no tags, no VBR header), plus its sample rate. */
function audioOf(buf: ArrayBuffer, name: string): { data: Uint8Array; rate: number } {
  let b = new Uint8Array(buf);
  // ID3v2 at the start (possibly several)
  let start = 0;
  while (b[start] === 0x49 && b[start + 1] === 0x44 && b[start + 2] === 0x33) {
    const size = ((b[start + 6] & 0x7f) << 21) | ((b[start + 7] & 0x7f) << 14) | ((b[start + 8] & 0x7f) << 7) | (b[start + 9] & 0x7f);
    start += 10 + size + (b[start + 5] & 0x10 ? 10 : 0);
  }
  // ID3v1 at the end
  let end = b.length;
  if (end - 128 > start && b[end - 128] === 0x54 && b[end - 127] === 0x41 && b[end - 126] === 0x47) end -= 128;
  // find the first real frame (two valid frames in a row, so random bytes don't count)
  let i = start;
  let first: Frame | null = null;
  for (; i < Math.min(end, start + 64 * 1024); i++) {
    const f = frameAt(b, i);
    if (f && frameAt(b, i + f.len)) {
      first = f;
      break;
    }
  }
  if (!first) throw new Error(`“${name}” doesn’t look like an MP3 file.`);
  // a Xing / Info / VBRI header frame only describes the file's length: drop it
  const head = new TextDecoder("latin1").decode(b.subarray(i, Math.min(end, i + 200)));
  if (/Xing|Info|VBRI/.test(head)) i += first.len;
  b = b.subarray(i, end);
  return { data: b, rate: first.rate };
}

/** Number of audio frames (each frame = 1152 samples in MPEG-1, 576 in MPEG-2). */
function countFrames(b: Uint8Array) {
  let n = 0;
  let i = 0;
  while (i < b.length) {
    const f = frameAt(b, i);
    if (f) {
      n++;
      i += f.len;
    } else i++; // resync after junk bytes
  }
  return n;
}

/**
 * A "Xing" header frame holding the total frame and byte counts, so players report the exact length of the
 * joined file (without it they guess from the first frame's bitrate, which is wrong when parts differ).
 */
function xingFrame(first: Uint8Array, frames: number, bytes: number) {
  const h = first.slice(0, 4);
  h[2] &= ~0x02; // no padding
  const ver = (h[1] >> 3) & 3;
  const mono = (h[3] >> 6) === 3;
  const f = frameAt(new Uint8Array([...h, 0, 0, 0, 0]), 0)!;
  const out = new Uint8Array(f.len);
  out.set(h, 0);
  const at = 4 + (ver === 3 ? (mono ? 17 : 32) : mono ? 9 : 17);
  out.set([0x58, 0x69, 0x6e, 0x67], at); // "Xing"
  const dv = new DataView(out.buffer);
  dv.setUint32(at + 4, 0x3); // flags: frames + bytes
  dv.setUint32(at + 8, frames + 1);
  dv.setUint32(at + 12, bytes + f.len);
  return out;
}

export async function joinMp3(files: File[]): Promise<File> {
  if (files.length < 2) throw new Error("Choose at least two part recordings.");
  const parts = await Promise.all(files.map(async (f) => audioOf(await f.arrayBuffer(), f.name)));
  const rates = new Set(parts.map((p) => p.rate));
  if (rates.size > 1) throw new Error("The parts were recorded at different sample rates, so they can’t be joined without converting. Export them with the same settings, or upload the full recording.");
  const frames = parts.reduce((n, p) => n + countFrames(p.data), 0);
  const bytes = parts.reduce((n, p) => n + p.data.length, 0);
  const header = xingFrame(parts[0].data, frames, bytes);
  return new File([header as BlobPart, ...parts.map((p) => p.data as BlobPart)], "listening-full.mp3", { type: "audio/mpeg" });
}
