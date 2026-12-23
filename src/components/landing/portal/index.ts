import { ThreeDOM } from "portalgl/three";
import { AmbientLight, ClippingGroup, DirectionalLight, Group, PMREMGenerator, PerspectiveCamera, Scene, Vector3, WebGPURenderer, type Material, type Mesh, type Object3D } from "three/webgpu";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { BUILDERS } from "./objects";
import { mountQuads } from "./quads";
import type { Built, Fonts, Frame } from "./kit";

export type PortalOptions = {
  /** desktop-class device: MSAA on, dpr up to 1.5 */
  desktop: boolean;
  /** register a per-frame callback on the page's one ticker (gsap.ticker, after Lenis); returns an unsubscribe */
  onTick: (fn: () => void) => () => void;
  /** Lenis scroll velocity (px/frame), 0 without Lenis */
  velocity: () => number;
  /** called when the GPU path fails or is lost: the page goes back to its posters */
  onFail: (why: string) => void;
};

type Slot = { el: HTMLElement; built: Built; anchor: Object3D; binding: { tracked: { rect: { left: number; top: number; width: number; height: number } | null; refresh(): void }; destroy(): void }; frame: Frame; hover: boolean; offs: (() => void)[] };

/**
 * The page's one 3D layer. ONE WebGPURenderer (WebGPU, or WebGL2 where WebGPU is missing), ONE ThreeDOM, ONE
 * shared scene drawn on ONE canvas, and no loop of its own: it is driven from the page's GSAP ticker right after
 * Lenis has moved the scroll, so the objects and their HTML frames are placed from the same scroll position in
 * the same frame. Every `[data-3d]` placeholder on the page gets its procedural object; `[data-3d-quad]` images
 * become image planes. Returns a teardown that releases every GPU resource and puts the posters back.
 */
export async function mountPortal(opts: PortalOptions): Promise<() => void> {
  const root = document.documentElement;
  // Backend: WebGL2 by default (three/webgpu's WebGL2 backend: one shared canvas). Native WebGPU hung the GPU
  // intermittently in testing (AMD GCN-5, Chrome, D3D12: DXGI_ERROR_DEVICE_HUNG at start-up, not tied to one object),
  // and a hung device can stall the visitor's whole browser. ?3d=gpu opts into WebGPU for testing.
  const wantGpu = new URLSearchParams(location.search).get("3d") === "gpu";
  const gpu = wantGpu ? (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu : undefined;
  const adapter = gpu ? await Promise.race([gpu.requestAdapter().catch(() => null), new Promise((r) => setTimeout(() => r(null), 1500))]) : null;
  const renderer = new WebGPURenderer({ alpha: true, antialias: opts.desktop, forceWebGL: !adapter });
  renderer.domElement.style.zIndex = "5";
  renderer.domElement.setAttribute("aria-hidden", "true");
  await renderer.init();

  // the canvas is taller than the screen (overscan). In a clipped layer as big as the page it can't hang past the
  // footer; directly in <body> it kept making the page longer as you scrolled down.
  const layer = document.createElement("div");
  layer.className = "l-gl";
  layer.setAttribute("aria-hidden", "true");
  (document.querySelector(".landing") ?? document.body).appendChild(layer);
  const dom = new ThreeDOM({ renderer, container: layer, maxPixelRatio: opts.desktop ? 1.5 : 1 });
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.z = 0;

  // ?3d-only=cd,book … and ?3d-no=env,quads,prepare: debug switches to isolate a GPU problem to one piece
  const qs = new URLSearchParams(location.search);
  const only = qs.get("3d-only")?.split(",");
  const no = new Set(qs.get("3d-no")?.split(",") ?? []);

  // light: a soft room environment for the metal/iridescent surfaces plus a warm key and a cool fill
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = no.has("env") ? null : pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.6;
  scene.add(new AmbientLight(0xffffff, 0.3));
  const key = new DirectionalLight(0xfff4ee, 1.5);
  key.position.set(2, 3, 4);
  const fill = new DirectionalLight(0xdfe6ff, 0.6);
  fill.position.set(-3, -1, 2);
  scene.add(key, fill);

  const fonts: Fonts = {
    display: getComputedStyle(root).getPropertyValue("--font-manrope").trim() || "sans-serif",
    body: getComputedStyle(root).getPropertyValue("--font-onest").trim() || "sans-serif",
    mono: getComputedStyle(document.querySelector(".landing") ?? document.body).getPropertyValue("--font-mono-l").trim() || "monospace",
  };

  const slots: Slot[] = [];
  const shared = dom.addScene({ scene, camera, scrollMargin: 0.35 });

  for (const el of document.querySelectorAll<HTMLElement>("[data-3d]")) {
    const make = BUILDERS[el.dataset["3d"] as keyof typeof BUILDERS];
    if (!make || !el.offsetWidth || (only && !only.includes(el.dataset["3d"]!))) continue;
    const clip = el.dataset.clip !== "false";
    const built = make({ el, fonts });
    const anchor = clip ? new ClippingGroup() : new Group();
    // clipped anchors share one scene: keep their shader programs apart (PortalGL docs, Three r184+)
    if (clip)
      built.root.traverse((o) => {
        const m = (o as Mesh).material as Material | Material[] | undefined;
        (Array.isArray(m) ? m : m ? [m] : []).forEach((mat) => (mat.customProgramCacheKey = () => anchor.uuid));
      });
    anchor.add(built.root);
    scene.add(anchor);
    const binding = shared.track(el, anchor, { fill: Number(el.dataset.fill ?? 1), depth: Number(el.dataset.depth ?? 4), clip });
    const slot: Slot = { el, built, anchor, binding, frame: { dt: 0, t: 0, p: 0.5, px: 0, py: 0, hover: false, vel: 0 }, hover: false, offs: [] };
    // pointer: the canvas never takes events; the (aria-hidden) placeholder does, for tilt and drag
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      slot.frame.px = ((e.clientX - r.left) / r.width) * 2 - 1;
      slot.frame.py = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    const enter = () => (slot.hover = true);
    const leave = () => {
      slot.hover = false;
      slot.frame.px = slot.frame.py = 0;
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    slot.offs.push(() => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
    });
    if (built.drag) {
      let last: { x: number; y: number } | null = null;
      const down = (e: PointerEvent) => {
        last = { x: e.clientX, y: e.clientY };
        el.setPointerCapture(e.pointerId);
      };
      const drag = (e: PointerEvent) => {
        if (!last) return;
        built.drag!(e.clientX - last.x, e.clientY - last.y);
        last = { x: e.clientX, y: e.clientY };
      };
      const up = () => (last = null);
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointermove", drag);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      el.style.cursor = "grab";
      el.style.touchAction = "pan-y";
      slot.offs.push(() => {
        el.removeEventListener("pointerdown", down);
        el.removeEventListener("pointermove", drag);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        el.style.cursor = el.style.touchAction = "";
      });
    }
    slots.push(slot);
  }

  const quads = no.has("quads") ? { update() {}, refresh() {}, dispose() {} } : mountQuads(dom);

  // layout changes the trackers can't see (GSAP pin spacers, fonts): re-measure
  const refresh = () => {
    slots.forEach((s) => s.binding.tracked.refresh());
    quads.refresh();
  };
  window.addEventListener("portal:refresh", refresh);

  let failed = false;
  const fail = (why: string) => {
    if (failed) return;
    failed = true;
    opts.onFail(why);
  };
  const canvas = renderer.domElement;
  const lost = (e: Event) => {
    e.preventDefault();
    fail("context lost");
  };
  canvas.addEventListener("webglcontextlost", lost);
  (renderer as unknown as { onDeviceLost?: (info: unknown) => void }).onDeviceLost = () => fail("device lost");

  try {
    if (!no.has("prepare")) await dom.prepare();
  } catch (err) {
    console.warn(err);
  }

  let t = 0;
  let last = performance.now();
  let shown = false;
  const vh = () => window.innerHeight || 1;
  const tick = () => {
    if (failed) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    t += dt;
    const vel = opts.velocity();
    for (const s of slots) {
      const r = s.binding.tracked.rect;
      const f = s.frame;
      f.dt = dt;
      f.t = t;
      f.vel = vel;
      f.hover = s.hover;
      if (r) f.p = Math.min(1.25, Math.max(-0.25, 1 - (r.top + r.height / 2) / vh()));
      // offscreen slots skip their animation work; their scene still keeps time
      if (!r || r.top > vh() * 1.4 || r.top + r.height < -vh() * 0.4) continue;
      s.built.update(f);
    }
    quads.update(dt);
    try {
      dom.update(now);
    } catch (err) {
      console.error(err);
      fail("render error");
      return;
    }
    if (debug) probe();
    if (!shown) {
      shown = true;
      root.dataset.portal = "on";
    }
  };
  // ?3d-debug: each frame, project every visible anchor's centre through the camera onto the canvas and compare it
  // with its placeholder's centre in the DOM (CSS px). window.__portalAlign holds the worst error seen per slot.
  const debug = new URLSearchParams(location.search).has("3d-debug");
  const v = new Vector3();
  const worst: Record<string, { max: number; frames: number }> = {};
  if (debug) (window as unknown as { __portalAlign: typeof worst }).__portalAlign = worst;
  const probe = () => {
    const c = canvas.getBoundingClientRect();
    for (const s of slots) {
      const r = s.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      s.anchor.getWorldPosition(v).project(camera);
      const x = c.left + ((v.x + 1) / 2) * c.width;
      const y = c.top + ((1 - v.y) / 2) * c.height;
      const err = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      const k = s.el.dataset["3d"]!;
      const w = (worst[k] ??= { max: 0, frames: 0 });
      w.max = Math.max(w.max, err);
      w.frames++;
    }
  };
  const offTick = opts.onTick(tick);

  return () => {
    failed = true;
    offTick();
    window.removeEventListener("portal:refresh", refresh);
    canvas.removeEventListener("webglcontextlost", lost);
    delete root.dataset.portal;
    slots.forEach((s) => {
      s.offs.forEach((o) => o());
      s.binding.destroy();
      scene.remove(s.anchor);
      s.built.dispose();
    });
    quads.dispose();
    shared.destroy();
    dom.destroy();
    env?.dispose();
    pmrem.dispose();
    renderer.dispose();
    // let the browser free the GPU context now rather than whenever the canvas is collected
    const backend = (renderer as unknown as { backend?: { gl?: WebGL2RenderingContext; device?: { destroy(): void } } }).backend;
    backend?.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    backend?.device?.destroy();
    canvas.remove();
    layer.remove();
    if (debug) delete (window as unknown as { __portalAlign?: unknown }).__portalAlign;
  };
}
