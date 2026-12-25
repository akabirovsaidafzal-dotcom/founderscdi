import type { ThreeDOM } from "portalgl/three";
import { Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, Texture, Vector2 } from "three/webgpu";
import { exp, float, length, positionLocal, sin, texture, time, uniform, uv, vec3 } from "three/tsl";

type Quad = { img: HTMLImageElement; mesh: Mesh; tex: Texture; geo: PlaneGeometry; mat: MeshBasicNodeMaterial; binding: ReturnType<ReturnType<ThreeDOM["addScene"]>["track"]>; hover: { value: number }; target: number; offs: () => void; ready: boolean };

/**
 * `<img data-3d-quad>` → an image plane that follows the image exactly (PortalGL projected quad) in its own
 * shared scene on the same canvas, with a gentle wave and a ripple under the cursor. The <img> stays in the DOM
 * (SEO, alt text, layout, no-JS) and is only hidden (data-quad-ready) once its plane is drawing.
 */
export function mountQuads(dom: ThreeDOM) {
  const imgs = [...document.querySelectorAll<HTMLImageElement>("img[data-3d-quad]")];
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  const world = dom.addScene({ scene, camera, scrollMargin: 0.3 });
  const quads: Quad[] = [];

  let dead = false;
  // lazy images decode only once the browser loads them (near the viewport): attach each plane when ready, never block
  const attach = (img: HTMLImageElement, full: HTMLImageElement) => {
    if (dead) return;
    // `full` is a plain Image of the full-size file: on the <img> itself, with srcset, naturalWidth is the layout size,
    // so a texture made from it was a shrunken copy stretched back up (a blurry island)
    const src = document.createElement("canvas");
    src.width = full.naturalWidth;
    src.height = full.naturalHeight;
    const pen = src.getContext("2d");
    if (!pen) return; // no plane: the <img> simply stays
    pen.drawImage(full, 0, 0);
    const tex = new Texture(src);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    const geo = new PlaneGeometry(1, 1, 48, 34);
    const pointer = uniform(new Vector2(0.5, 0.5));
    const hover = uniform(0);
    const d = length(uv().sub(pointer));
    const ripple = exp(d.mul(-9)).mul(sin(d.mul(38).sub(time.mul(5)))).mul(hover);
    const wave = sin(uv().x.mul(5).add(time.mul(0.7))).mul(sin(uv().y.mul(3).add(time.mul(0.5)))).mul(0.008);
    const mat = new MeshBasicNodeMaterial({ transparent: true, toneMapped: false });
    mat.positionNode = positionLocal.add(vec3(0, 0, wave.add(ripple.mul(0.012))));
    const sample = texture(tex, uv().add(ripple.mul(0.006)));
    mat.colorNode = sample;
    mat.opacityNode = sample.a.mul(float(1));
    const mesh = new Mesh(geo, mat);
    scene.add(mesh);
    const binding = world.track(img, { depth: 4 });
    binding.bindQuad(mesh);
    const q: Quad = { img, mesh, tex, geo, mat, binding, hover, target: 0, offs: () => {}, ready: false };
    const move = (e: PointerEvent) => {
      const r = img.getBoundingClientRect();
      pointer.value.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
      q.target = 1;
    };
    const leave = () => (q.target = 0);
    // the island sits under pins and the walker: listen on its section, not the image
    const host = img.closest<HTMLElement>("[data-world]") ?? img;
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    q.offs = () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
    };
    quads.push(q);
  };
  // no img.decode() here: on a lazy image that never loads (the visitor leaves first) it stays pending for ever and
  // keeps the old page alive. A load listener is removed on teardown.
  const waiting: (() => void)[] = [];
  imgs.forEach((img) => {
    const start = () => {
      const full = new Image();
      full.onload = () => attach(img, full);
      full.src = img.dataset["3dQuad"] || img.currentSrc;
      waiting.push(() => (full.onload = null));
    };
    if (img.complete && img.naturalWidth) return start();
    img.addEventListener("load", start, { once: true });
    waiting.push(() => img.removeEventListener("load", start));
  });

  return {
    update(dt: number) {
      for (const q of quads) {
        q.hover.value += (q.target - q.hover.value) * Math.min(1, dt * 4);
        if (!q.ready && q.binding.valid) {
          // one frame after the plane has bounds: it has been drawn, hand over from the <img>
          q.ready = true;
          requestAnimationFrame(() => q.img.setAttribute("data-quad-ready", ""));
        }
      }
    },
    refresh() {
      quads.forEach((q) => q.binding.tracked.refresh());
    },
    dispose() {
      dead = true;
      waiting.splice(0).forEach((off) => off());
      quads.forEach((q) => {
        q.offs();
        q.img.removeAttribute("data-quad-ready");
        scene.remove(q.mesh);
        q.geo.dispose();
        q.mat.dispose();
        q.tex.dispose();
      });
      world.destroy();
    },
  };
}
