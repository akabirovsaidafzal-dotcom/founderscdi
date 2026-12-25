import { CanvasTexture, LinearFilter, Path, SRGBColorSpace, Shape, type Material, type Object3D } from "three/webgpu";

/** What every 3D slot's update gets each frame. `p` is scroll progress of its frame through the viewport (0 = entering at the bottom, 1 = leaving at the top). */
export type Frame = {
  dt: number;
  t: number;
  /** -0.25…1.25, frame position through the viewport */
  p: number;
  /** pointer relative to the frame's centre, -1…1 on each axis (0 when the pointer is elsewhere) */
  px: number;
  py: number;
  /** pointer is over the frame */
  hover: boolean;
  /** Lenis scroll velocity, px per frame */
  vel: number;
};

export type Built = {
  /** the object, unit-sized (fits a 1×1 box); added under the tracked anchor */
  root: Object3D;
  update(f: Frame): void;
  dispose(): void;
  /** optional drag handling on the host element */
  drag?(dx: number, dy: number): void;
};

export type Builder = (ctx: { el: HTMLElement; fonts: Fonts }) => Built;
export type Fonts = { display: string; body: string; mono: string };

/** One owner per scene: collect geometries, materials and textures to release on teardown. */
export class Bin {
  private items: { dispose(): void }[] = [];
  add<T extends { dispose(): void }>(x: T): T {
    this.items.push(x);
    return x;
  }
  mats<T extends Material>(m: T): T {
    return this.add(m);
  }
  dispose() {
    this.items.splice(0).forEach((x) => x.dispose());
  }
}

/** A texture drawn on a 2D canvas (labels, ruled lines, barcodes). Mipmaps off: crisp at the sizes we show. */
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d")!;
  draw(c, w, h);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.generateMipmaps = false;
  t.minFilter = LinearFilter;
  return t;
}

/** Rounded rectangle centred on the origin, optionally with circular holes. */
export function roundRect(w: number, h: number, r: number, holes: { x: number; y: number; r: number }[] = []) {
  const s = new Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  for (const o of holes) {
    const p = new Path();
    p.absarc(o.x, o.y, o.r, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  return s;
}

/** The grey edge of white things that stand on white paper. */
export const EDGE = 0x8f8d92;
export const RED = 0xed1515;
/** The page's one black (--l-black in landing.css), for materials and for canvas drawings. */
export const VOID = 0x0d0d0d;
export const VOID_CSS = "#0d0d0d";
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
