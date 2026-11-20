/*
 * The 3D Sunday-mock room, ported from founders-seat-picker-pack/reference (three r128) to three r187.
 * Stylised on purpose. Performance rules kept from the reference:
 *  - static geometry merged into one mesh per material (well under 100 draw calls)
 *  - render on demand: the loop only runs while something moves (camera tween, input, selected-seat pulse)
 *    and pauses while the tab is hidden; ~30 fps on phones
 *  - phones: Lambert materials, fake blob shadows, pixel ratio <= 1.5; desktop: one 1024 shadow map, updated on change
 *  - pick volumes live on raycaster layer 1 and are never rendered
 *  - destroy() releases everything (listeners, loop, geometries, materials, textures, the GL context)
 * No ceiling or front wall from outside (cut-away view); the ceiling and projector appear when the camera is inside.
 * Transparent canvas, light palette: only the room is drawn. fitView() frames the room so it touches all four
 * edges, and roomAspect() gives the box the room's own shape, so there is no empty space around it.
 */
import * as THREE from "three";
import {
  ROOM,
  ROW_GAP,
  ROWS_PER_SIDE,
  SEATS,
  rowZ,
  type SeatSide,
} from "./seatLayout";

export type SeatVisual = "free" | "taken" | "held" | "selected";
export type CameraPreset = "room" | "top" | "overview" | "seat";

export type RoomApi = {
  setSeats(states: Map<number, SeatVisual>, focusId: number | null): void;
  flyTo(preset: CameraPreset): void;
  focusSeat(id: number): void;
  destroy(): void;
  stats(): {
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
  };
  debug(): {
    mode: string;
    sitAt: number | null;
    pos: number[];
    fov: number;
    ceil: boolean;
  };
  /** Where a seat's number tag is on screen (client px), for tests. */
  screenOf(id: number): { x: number; y: number } | null;
};

type Handlers = {
  onPick(id: number): void;
  onHover(id: number | null, x: number, y: number): void;
};

const CHAIR = 0x2a2b31;
// "From above": room's long side horizontal, so it fills a wide stage (reference PRESETS.top)
const TOP = { theta: -Math.PI / 2, phi: 0.02 };
const OVERVIEW = { theta: -0.75, phi: 1.02 };
const FOV = 45;
const CORNERS = (() => {
  const v: THREE.Vector3[] = [];
  for (const x of [-ROOM.W / 2, ROOM.W / 2])
    for (const y of [0, ROOM.H])
      for (const z of [-ROOM.L / 2, ROOM.L / 2])
        v.push(new THREE.Vector3(x, y, z));
  return v;
})();
/** The floor rectangle only: "From above" is a plan view of the floor, walls hidden. */
const FLOOR = CORNERS.filter((v) => v.y === 0);
type Framing = {
  theta: number;
  phi: number;
  radius: number;
  target: THREE.Vector3;
};

function place(c: THREE.PerspectiveCamera, f: Framing) {
  const sp = Math.sin(f.phi);
  c.position.set(
    f.target.x + f.radius * sp * Math.sin(f.theta),
    f.target.y + f.radius * Math.cos(f.phi),
    f.target.z + f.radius * sp * Math.cos(f.theta),
  );
  c.lookAt(f.target);
  c.updateMatrixWorld();
}
/** Projected extent of the room's bounding box in NDC: centre and half-sizes. */
function extent(c: THREE.PerspectiveCamera, pts: THREE.Vector3[] = CORNERS) {
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  const p = new THREE.Vector3();
  for (const k of pts) {
    p.copy(k).project(c);
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  return {
    cx: (x0 + x1) / 2,
    cy: (y0 + y1) / 2,
    ex: (x1 - x0) / 2,
    ey: (y1 - y0) / 2,
  };
}
/** Camera distance and target so the whole room exactly fills a view of this aspect, from this angle. */
export function fitView(
  angle: { theta: number; phi: number },
  aspect: number,
  margin = 1,
  pts: THREE.Vector3[] = CORNERS,
): Framing {
  const c = new THREE.PerspectiveCamera(FOV, aspect, 0.1, 100);
  const f: Framing = {
    ...angle,
    radius: 10,
    target: new THREE.Vector3(0, ROOM.H / 2, 0),
  };
  const right = new THREE.Vector3(),
    up = new THREE.Vector3();
  for (let i = 0; i < 24; i++) {
    place(c, f);
    const e = extent(c, pts);
    const hh = f.radius * Math.tan(THREE.MathUtils.degToRad(FOV / 2)),
      hw = hh * aspect;
    right.setFromMatrixColumn(c.matrixWorld, 0);
    up.setFromMatrixColumn(c.matrixWorld, 1);
    f.target.addScaledVector(right, e.cx * hw).addScaledVector(up, e.cy * hh);
    f.radius *= Math.max(e.ex, e.ey) / margin;
  }
  return f;
}
/** Width / height of the room as seen from this angle: the 3D box takes this shape. */
export function roomAspect(angle: { theta: number; phi: number } = OVERVIEW) {
  let a = 1;
  for (let i = 0; i < 4; i++) {
    const c = new THREE.PerspectiveCamera(FOV, a, 0.1, 100);
    place(c, fitView(angle, a));
    const e = extent(c);
    a *= e.ex / e.ey;
  }
  return a;
}

export function buildRoom(stage: HTMLElement, h: Handlers): RoomApi | null {
  const IS_MOBILE =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    Math.min(innerWidth, innerHeight) < 700;
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !IS_MOBILE,
      alpha: true,
      powerPreference: "high-performance",
    });
    if (!renderer.getContext()) return null;
  } catch {
    return null;
  }

  const { W, L: RL, H } = ROOM;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, IS_MOBILE ? 1.5 : 2));
  const SHADOWS = !IS_MOBILE;
  renderer.shadowMap.enabled = SHADOWS;
  if (SHADOWS) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
  }
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute(
    "aria-label",
    "3D view of the mock room. Use the seat buttons to choose a seat.",
  );
  canvas.className = "seat3d-canvas";
  stage.appendChild(canvas);
  const ac = new AbortController();
  const sig = { signal: ac.signal };

  const scene = new THREE.Scene();
  renderer.setClearColor(0x000000, 0);
  // mid grey, the room\'s own tone: no page white or black shows around the room in any view
  scene.background = new THREE.Color(0xa4a9b1);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  // r155+ lights are physically based: the reference's intensities times PI give the same look
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9aa4, 0.85 * Math.PI));
  const sun = new THREE.DirectionalLight(
    0xffffff,
    (SHADOWS ? 0.6 : 0.55) * Math.PI,
  );
  sun.position.set(3, 8, 5);
  if (SHADOWS) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -4.5,
      right: 4.5,
      top: 4.5,
      bottom: -4.5,
      near: 2,
      far: 16,
    });
    sun.shadow.bias = -0.0008;
  }
  scene.add(sun);

  /* ----- materials and textures ----- */
  const lit = (c: number, r = 0.7): THREE.Material =>
    IS_MOBILE
      ? new THREE.MeshLambertMaterial({ color: c })
      : new THREE.MeshStandardMaterial({
          color: c,
          roughness: r,
          metalness: 0,
        });
  const litMap = (map: THREE.Texture, r = 0.8): THREE.Material =>
    IS_MOBILE
      ? new THREE.MeshLambertMaterial({ map })
      : new THREE.MeshStandardMaterial({ map, roughness: r, metalness: 0 });
  const basic = (
    map: THREE.Texture,
    extra: THREE.MeshBasicMaterialParameters = {},
  ) => new THREE.MeshBasicMaterial({ map, ...extra });
  const textures: THREE.Texture[] = [];
  function tex(
    w: number,
    hh: number,
    draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  ) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = hh;
    draw(c.getContext("2d")!, w, hh);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = IS_MOBILE ? 2 : 8;
    textures.push(t);
    return t;
  }
  // deterministic speckle so the carpet looks the same on every visit
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const M = {
    white: lit(0xf2f2f0, 0.55),
    cream: lit(0xefece6, 0.5),
    black: lit(0x15161a, 0.6),
    dark: lit(0x26272c, 0.8),
    gold: lit(0xc9a227, 0.35),
    slatA: lit(0x2b2f36, 0.8),
    slatB: lit(0x3a3f47, 0.8),
    base: lit(0x9096a0, 0.8),
    frame: lit(0x5a5e68, 0.7),
    door: lit(0x8a6a48, 0.6),
    grey: lit(0xb9bcc2, 0.6),
    window: lit(0xf4f4f4, 0.9),
    red: lit(0xcc1111, 0.5),
    paper: lit(0xf4efe2, 0.9),
  };

  /* ----- static-geometry batching ----- */
  const groups = {
    room: new THREE.Group(),
    right: new THREE.Group(),
    left: new THREE.Group(),
    ceil: new THREE.Group(),
    back: new THREE.Group(), // back wall, window, blinds, skirting: hidden in the plan view
  };
  Object.values(groups).forEach((g) => scene.add(g));
  const buckets = new Map<
    THREE.Group,
    Map<THREE.Material, THREE.BufferGeometry[]>
  >();
  const _o = new THREE.Object3D();
  function put(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0,
    grp = groups.room,
  ) {
    _o.position.set(x, y, z);
    _o.rotation.set(rx, ry, rz);
    _o.updateMatrix();
    geo.applyMatrix4(_o.matrix);
    let m = buckets.get(grp);
    if (!m) buckets.set(grp, (m = new Map()));
    let l = m.get(mat);
    if (!l) m.set(mat, (l = []));
    l.push(geo);
  }
  const box = (
    w: number,
    hh: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0,
    grp = groups.room,
  ) => put(new THREE.BoxGeometry(w, hh, d), mat, x, y, z, ry, rx, rz, grp);
  function putL(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cx: number,
    cy: number,
    cz: number,
    ry: number,
    lx: number,
    ly: number,
    lz: number,
  ) {
    const c = Math.cos(ry),
      s = Math.sin(ry);
    put(geo, mat, cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c, ry);
  }
  function mergeGeos(list: THREE.BufferGeometry[]) {
    let vc = 0,
      ic = 0;
    list.forEach((g) => {
      vc += g.attributes.position.count;
      ic += g.index!.count;
    });
    const pos = new Float32Array(vc * 3),
      nor = new Float32Array(vc * 3),
      uv = new Float32Array(vc * 2),
      idx = vc < 65536 ? new Uint16Array(ic) : new Uint32Array(ic);
    let vo = 0,
      io = 0;
    list.forEach((g) => {
      pos.set(g.attributes.position.array as Float32Array, vo * 3);
      nor.set(g.attributes.normal.array as Float32Array, vo * 3);
      uv.set(g.attributes.uv.array as Float32Array, vo * 2);
      const gi = g.index!.array;
      for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
      vo += g.attributes.position.count;
      io += gi.length;
      g.dispose();
    });
    const m = new THREE.BufferGeometry();
    m.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    m.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    m.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    m.setIndex(new THREE.BufferAttribute(idx, 1));
    return m;
  }
  function flushBuckets() {
    buckets.forEach((m, grp) =>
      m.forEach((list, mat) => {
        const mesh = new THREE.Mesh(mergeGeos(list), mat);
        mesh.castShadow = SHADOWS;
        mesh.receiveShadow = true;
        grp.add(mesh);
      }),
    );
    buckets.clear();
  }

  const carpet = tex(256, 256, (c, w, hh) => {
    c.fillStyle = "#a2a7af";
    c.fillRect(0, 0, w, hh);
    for (let i = 0; i < 2600; i++) {
      const v = 150 + ((rnd() * 28) | 0);
      c.fillStyle = `rgb(${v},${v + 1},${v + 5})`;
      c.fillRect(rnd() * w, rnd() * hh, 2, 2);
    }
  });
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
  carpet.repeat.set(4, 7);
  const deskMatTex = tex(128, 300, (c, w, hh) => {
    c.fillStyle = "#5b5e66";
    c.fillRect(0, 0, w, hh);
    c.fillStyle = "#6d717a";
    [
      [30, 60, 26, 18],
      [78, 50, 30, 22],
      [50, 130, 22, 30],
      [88, 150, 16, 22],
      [34, 220, 30, 16],
      [84, 240, 24, 18],
    ].forEach(([x, y, a, b]) => {
      c.beginPath();
      c.ellipse(x, y, a, b, 0.4, 0, 7);
      c.fill();
    });
  });
  const keysTex = tex(64, 192, (c, w, hh) => {
    c.fillStyle = "#f4f4f2";
    c.fillRect(0, 0, w, hh);
    c.fillStyle = "#d9d9d6";
    for (let y = 8; y < hh - 8; y += 14)
      for (let x = 5; x < w - 5; x += 9) c.fillRect(x, y, 7, 10);
  });
  const screenTex = tex(320, 200, (c, w) => {
    c.fillStyle = "#f3f1f1";
    c.fillRect(0, 0, w, 200);
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, 22);
    c.fillStyle = "#ed1515";
    c.fillRect(8, 6, 30, 10);
    c.fillRect(120, 6, 40, 10);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = "#fff";
      c.fillRect(28 + i * 40, 52, 32, 26);
    }
    c.fillStyle = "#ed1515";
    c.fillRect(230, 50, 64, 34);
    c.fillStyle = "#222";
    c.font = "700 13px Arial";
    c.textAlign = "center";
    c.fillText("Ready to start your listening?", w / 2, 128);
    c.fillStyle = "#ed1515";
    c.fillRect(120, 142, 80, 22);
  });
  const ceilTex = tex(256, 256, (c, w, hh) => {
    c.fillStyle = "#e9e9ea";
    c.fillRect(0, 0, w, hh);
    c.fillStyle = "#fff";
    c.fillRect(10, 10, 108, 108);
    c.fillRect(138, 138, 108, 108);
    c.strokeStyle = "#3a3b40";
    c.lineWidth = 6;
    c.strokeRect(0, 0, w, hh);
    c.beginPath();
    c.moveTo(128, 0);
    c.lineTo(128, hh);
    c.moveTo(0, 128);
    c.lineTo(w, 128);
    c.lineWidth = 3;
    c.stroke();
  });
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping;
  ceilTex.repeat.set(W / 1.2, RL / 1.2);
  const blobTex = tex(64, 64, (c, w, hh) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, hh);
  });
  const MM = {
    deskMat: litMap(deskMatTex, 0.9),
    keys: litMap(keysTex, 0.6),
    screen: basic(screenTex),
    ceil: basic(ceilTex, { color: 0xdddddd }),
  };
  const textPlane = (
    w: number,
    hh: number,
    pw: number,
    ph: number,
    draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  ) =>
    new THREE.Mesh(
      new THREE.PlaneGeometry(w, hh),
      new THREE.MeshBasicMaterial({
        map: tex(pw, ph, draw),
        transparent: true,
      }),
    );

  /* ----- room shell (front wall left out: cut-away view) ----- */
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, RL),
    litMap(carpet, 0.95),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wallM = IS_MOBILE
    ? new THREE.MeshLambertMaterial({ color: 0xeceef1 })
    : new THREE.MeshStandardMaterial({ color: 0xeceef1, roughness: 0.95 });
  (
    [
      [RL, H, -W / 2, H / 2, 0, Math.PI / 2, groups.left],
      [RL, H, W / 2, H / 2, 0, -Math.PI / 2, groups.right],
      [W, H, 0, H / 2, -RL / 2, 0, groups.back],
    ] as const
  ).forEach(([w, hh, x, y, z, ry, grp]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), wallM);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    grp.add(m);
  });
  box(0.02, 0.08, RL, M.base, -W / 2 + 0.01, 0.04, 0, 0, 0, 0, groups.back);
  box(0.02, 0.08, RL, M.base, W / 2 - 0.01, 0.04, 0, 0, 0, 0, groups.back);
  box(W, 0.08, 0.02, M.base, 0, 0.04, -RL / 2 + 0.01, 0, 0, 0, groups.back);

  // back wall: window and dark blinds
  box(1.7, 1.7, 0.02, M.window, 0, 1.45, -RL / 2 + 0.01, 0, 0, 0, groups.back);
  for (let i = 0; i < 15; i++)
    box(
      1.6,
      0.085,
      0.035,
      i % 2 ? M.slatB : M.slatA,
      0,
      1.45 + 0.76 - i * 0.105,
      -RL / 2 + 0.03,
      0,
      0,
      0,
      groups.back,
    );

  // right wall: results frames, title, AC (hidden when the camera is outside that wall)
  const scoreMats: Record<string, THREE.Material> = {};
  const certMat = (s: string) =>
    scoreMats[s] ||
    (scoreMats[s] = basic(
      tex(180, 250, (c, w) => {
        c.fillStyle = "#fafafa";
        c.fillRect(0, 0, w, 250);
        c.fillStyle = "#d6112b";
        c.font = "800 16px Arial";
        c.fillText("IELTS", 12, 24);
        c.fillStyle = "#c9ccd2";
        for (let i = 0; i < 6; i++)
          c.fillRect(12, 38 + i * 12, 100 - (i % 3) * 14, 6);
        c.fillStyle = "#9aa0aa";
        c.fillRect(124, 32, 44, 56);
        c.fillStyle = "#d6dae0";
        for (let i = 0; i < 5; i++) c.fillRect(12, 120 + i * 10, w - 24, 5);
        c.strokeStyle = "#d6112b";
        c.lineWidth = 3;
        c.beginPath();
        c.arc(34, 206, 18, 0, 7);
        c.stroke();
        c.fillStyle = "#111";
        c.font = "700 15px Arial";
        c.fillText("Overall", 58, 200);
        c.fillStyle = "#d6112b";
        c.font = "800 28px Arial";
        c.fillText(s, 58, 226);
      }),
    ));
  const scores = [
    "8.5",
    "8.0",
    "8.0",
    "8.0",
    "8.0",
    "8.0",
    "7.5",
    "7.5",
    "7.5",
    "7.5",
    "7.5",
    "7.0",
    "7.0",
    "7.5",
    "7.0",
    "7.0",
  ];
  const frame = (z: number, y: number, s: string) => {
    box(
      0.36,
      0.5,
      0.025,
      M.gold,
      W / 2 - 0.02,
      y,
      z,
      -Math.PI / 2,
      0,
      0,
      groups.right,
    );
    put(
      new THREE.PlaneGeometry(0.29, 0.43),
      certMat(s),
      W / 2 - 0.034,
      y,
      z,
      -Math.PI / 2,
      0,
      0,
      groups.right,
    );
  };
  for (let i = 0; i < 11; i++)
    frame(-3.0 + i * 0.6, 1.55, scores[i % scores.length]);
  for (let i = 0; i < 5; i++)
    frame(-2.4 + i * 0.6, 0.95, scores[(i + 5) % scores.length]);
  box(
    0.2,
    0.28,
    0.9,
    M.white,
    W / 2 - 0.11,
    2.25,
    -2.75,
    0,
    0,
    0,
    groups.right,
  );
  // measured so it always fits (it was clipped at the ends), centred, and redrawn once web fonts load
  const drawTitle = (c: CanvasRenderingContext2D, w: number, hh: number) => {
    const text = "TOP IELTS RESULTS";
    const family =
      getComputedStyle(document.body).fontFamily || "Arial, sans-serif";
    let size = 200;
    c.font = `italic 900 ${size}px ${family}`;
    const m = c.measureText(text);
    size = Math.floor(size * Math.min((w * 0.9) / m.width, (hh * 0.8) / size));
    c.clearRect(0, 0, w, hh);
    c.font = `italic 900 ${size}px ${family}`;
    c.fillStyle = "#d6112b";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, w / 2, hh / 2);
  };
  const title = textPlane(3.6, 0.45, 2048, 256, drawTitle);
  const titleTex = (title.material as THREE.MeshBasicMaterial)
    .map as THREE.CanvasTexture;
  document.fonts?.ready.then(() => {
    if (ac.signal.aborted) return;
    const cv = titleTex.image as HTMLCanvasElement;
    drawTitle(cv.getContext("2d")!, cv.width, cv.height);
    titleTex.needsUpdate = true;
    kick();
  });
  title.position.set(W / 2 - 0.01, 2.1, 0);
  title.rotation.y = -Math.PI / 2;
  groups.right.add(title);

  // left wall: information boards (plain text, no third-party logos)
  (
    [
      [-1.6, 0],
      [-0.4, 1],
    ] as const
  ).forEach(([z, i]) => {
    box(
      1.0,
      0.7,
      0.03,
      M.white,
      -W / 2 + 0.03,
      1.5,
      z,
      Math.PI / 2,
      0,
      0,
      groups.left,
    );
    const p = textPlane(0.96, 0.67, 400, 280, (c, w) => {
      c.textAlign = "center";
      c.fillStyle = "#111";
      c.font = "700 26px Arial";
      if (i) c.fillText("In partnership with", w / 2, 60);
      c.fillStyle = "#d6112b";
      c.font = "900 120px Arial";
      c.fillText("IELTS", w / 2, 170);
      c.fillStyle = "#111";
      c.font = "700 30px Arial";
      c.fillText("Register Here", w / 2, 232);
    });
    p.position.set(-W / 2 + 0.05, 1.5, z);
    p.rotation.y = Math.PI / 2;
    groups.left.add(p);
  });

  // ceiling (drawn only when the camera is inside): LED grid, projector on a bracket
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, RL), MM.ceil);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, 0);
  groups.ceil.add(ceil);
  box(0.04, 0.3, 0.04, M.dark, 0, H - 0.15, -2.3, 0, 0, 0, groups.ceil);
  box(0.34, 0.12, 0.26, M.white, 0, H - 0.36, -2.3, 0, 0, 0, groups.ceil);
  box(0.12, 0.08, 0.02, M.dark, 0, H - 0.35, -2.17, 0, 0, 0, groups.ceil);
  // front wall with the door, so the room is closed when you stand inside (hidden from outside: cut-away)
  const fw = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallM);
  fw.position.set(0, H / 2, RL / 2);
  fw.rotation.y = Math.PI;
  groups.ceil.add(fw);
  box(W, 0.08, 0.02, M.base, 0, 0.04, RL / 2 - 0.01, 0, 0, 0, groups.ceil);
  box(
    0.95,
    2.05,
    0.05,
    M.door,
    1.15,
    1.025,
    RL / 2 - 0.03,
    0,
    0,
    0,
    groups.ceil,
  );
  box(0.04, 0.14, 0.07, M.grey, 1.5, 1.0, RL / 2 - 0.07, 0, 0, 0, groups.ceil);

  // desk block with partitions: five places a side
  const deskLen = ROWS_PER_SIDE * ROW_GAP + 0.1,
    cz = rowZ(2);
  box(1.5, 0.04, deskLen, M.cream, 0, 0.73, cz);
  [-0.7, 0, 0.7].forEach((x) =>
    box(0.04, 0.72, deskLen - 0.1, M.frame, x, 0.36, cz),
  );
  box(0.03, 0.55, deskLen, M.cream, 0, 1.03, cz);
  for (const side of [-1, 1])
    for (let r = 0; r <= ROWS_PER_SIDE; r++) {
      const z = rowZ(r) + ROW_GAP / 2;
      box(0.72, 0.55, 0.03, M.cream, side * 0.38, 1.03, z);
      box(0.72, 0.012, 0.032, M.dark, side * 0.38, 1.305, z);
    }

  // proctor desk at the entrance end, facing the room; fire extinguisher by the blinds
  const PZ = 2.7; // proctor desk; its chair sits between it and the front wall, facing the room
  box(0.7, 0.04, 0.5, M.black, 0, 0.72, PZ);
  (
    [
      [-0.3, -0.2],
      [0.3, -0.2],
      [-0.3, 0.2],
      [0.3, 0.2],
    ] as const
  ).forEach(([a, b]) => box(0.03, 0.7, 0.03, M.black, a, 0.36, PZ + b));
  box(0.28, 0.004, 0.2, M.paper, 0, 0.745, PZ);
  put(
    new THREE.CylinderGeometry(0.07, 0.07, 0.34, 14),
    M.red,
    1.78,
    0.17,
    -2.75,
  );
  put(
    new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10),
    M.dark,
    1.78,
    0.38,
    -2.75,
  );

  /* ----- per-seat objects ----- */
  const numTex: Record<string, THREE.Texture> = {};
  const T = (n: number, st: "free" | "taken" | "sel") =>
    numTex[n + st] ||
    (numTex[n + st] = tex(128, 128, (c, w, hh) => {
      c.fillStyle =
        st === "taken" ? "#8b8b93" : st === "sel" ? "#ffffff" : "#ed1515";
      c.fillRect(0, 0, w, hh);
      if (st === "sel") {
        c.strokeStyle = "#ed1515";
        c.lineWidth = 10;
        c.strokeRect(5, 5, w - 10, hh - 10);
      }
      c.fillStyle = st === "sel" ? "#ed1515" : "#ffffff";
      c.font = `800 ${n > 9 ? 74 : 92}px Arial`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(String(n), w / 2, hh / 2 + 6);
    }));
  const ringGeo = new THREE.RingGeometry(0.5, 0.58, 56);
  const tabGeo = (() => {
    const back = new THREE.PlaneGeometry(0.2, 0.2)
      .rotateY(Math.PI)
      .translate(0, 0, -0.019);
    const front = new THREE.PlaneGeometry(0.2, 0.2).translate(0, 0, 0.019);
    return mergeGeos([back, front]);
  })();
  const blobGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const blobMat = new THREE.MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    depthWrite: false,
  });
  const personMat = lit(0x8d9098, 0.9);
  const hitGeo = new THREE.BoxGeometry(1.5, 1.62, 0.86);
  const hitMeshes: THREE.Mesh[] = [];
  // number tags get their own small pick boxes, tested first: from the entrance a nearer seat's
  // volume would otherwise swallow a click on a number further down the room
  const tagGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
  const tagHits: THREE.Mesh[] = [];

  const add =
    (list: THREE.BufferGeometry[]) =>
    (
      g: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
      ry = 0,
      rx = 0,
      rz = 0,
    ) => {
      _o.position.set(x, y, z);
      _o.rotation.set(rx, ry, rz);
      _o.updateMatrix();
      g.applyMatrix4(_o.matrix);
      list.push(g);
    };
  function buildChairGeo(sd: number) {
    const list: THREE.BufferGeometry[] = [];
    const a = add(list);
    a(new THREE.BoxGeometry(0.46, 0.07, 0.46), 0, 0.46, 0);
    a(
      new THREE.BoxGeometry(0.05, 0.46, 0.44),
      sd * 0.22,
      0.74,
      0,
      0,
      0,
      sd * 0.12,
    );
    [-1, 1].forEach((k) => {
      a(new THREE.BoxGeometry(0.32, 0.03, 0.04), 0, 0.68, k * 0.25);
      a(new THREE.BoxGeometry(0.03, 0.22, 0.03), -sd * 0.1, 0.57, k * 0.25);
      a(new THREE.BoxGeometry(0.5, 0.022, 0.022), 0, 0.02, k * 0.21);
      a(new THREE.BoxGeometry(0.022, 0.44, 0.022), -0.2, 0.24, k * 0.21);
      a(new THREE.BoxGeometry(0.022, 0.44, 0.022), 0.2, 0.24, k * 0.21);
    });
    a(new THREE.BoxGeometry(0.022, 0.022, 0.42), -0.2, 0.02, 0);
    return mergeGeos(list);
  }
  function buildPersonGeo(sd: number) {
    const list: THREE.BufferGeometry[] = [];
    const a = add(list);
    a(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 14), sd * 0.1, 0.82, 0);
    a(new THREE.SphereGeometry(0.11, 14, 10), sd * 0.1, 1.2, 0);
    a(new THREE.BoxGeometry(0.36, 0.13, 0.34), -sd * 0.02, 0.58, 0);
    [-1, 1].forEach((k) =>
      a(new THREE.BoxGeometry(0.34, 0.07, 0.07), -sd * 0.1, 0.76, k * 0.2),
    );
    return mergeGeos(list);
  }
  // one chair and one occupant geometry per side, shared by every seat on that side
  const chairGeo = { [-1]: buildChairGeo(-1), [1]: buildChairGeo(1) } as Record<
    SeatSide,
    THREE.BufferGeometry
  >;
  const personGeo = {
    [-1]: buildPersonGeo(-1),
    [1]: buildPersonGeo(1),
  } as Record<SeatSide, THREE.BufferGeometry>;

  type SeatObj = {
    id: number;
    side: SeatSide;
    z: number;
    tabMat: THREE.MeshBasicMaterial;
    labelMat: THREE.SpriteMaterial;
    cm: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial;
    person: THREE.Mesh;
    ring: THREE.Mesh;
    ringM: THREE.MeshBasicMaterial;
    label: THREE.Sprite;
    chair: THREE.Mesh;
    blob: THREE.Mesh;
  };
  const seatObjs: SeatObj[] = [];
  for (const s of SEATS) {
    const z = rowZ(s.row),
      sd = s.side,
      ry = (sd * Math.PI) / 2,
      mx = sd * 0.2;
    // all-in-one monitor with V-foot
    putL(
      new THREE.BoxGeometry(0.34, 0.012, 0.04),
      M.white,
      mx,
      0.77,
      z,
      ry,
      0,
      0.006,
      0,
    );
    putL(
      new THREE.BoxGeometry(0.04, 0.012, 0.3),
      M.white,
      mx,
      0.77,
      z,
      ry,
      0,
      0.006,
      -0.05,
    );
    putL(
      new THREE.BoxGeometry(0.03, 0.22, 0.02),
      M.white,
      mx,
      0.77,
      z,
      ry,
      0,
      0.12,
      -0.02,
    );
    putL(
      new THREE.BoxGeometry(0.58, 0.35, 0.03),
      M.white,
      mx,
      0.77,
      z,
      ry,
      0,
      0.4,
      0,
    );
    putL(
      new THREE.PlaneGeometry(0.54, 0.31),
      MM.screen,
      mx,
      0.77,
      z,
      ry,
      0,
      0.4,
      0.0165,
    );
    putL(
      new THREE.BoxGeometry(0.07, 0.018, 0.025),
      M.white,
      mx,
      0.77,
      z,
      ry,
      0,
      0.588,
      0,
    );
    // desk mat, keyboard, mouse
    put(
      new THREE.BoxGeometry(0.3, 0.004, 0.72),
      MM.deskMat,
      sd * 0.47,
      0.752,
      z,
    );
    put(new THREE.BoxGeometry(0.13, 0.016, 0.42), MM.keys, sd * 0.5, 0.762, z);
    put(
      new THREE.BoxGeometry(0.05, 0.022, 0.075),
      M.white,
      sd * 0.5,
      0.765,
      z + 0.27,
    );
    // headphones on the partition
    const zb = z + ROW_GAP / 2,
      hx = sd * 0.42;
    put(
      new THREE.TorusGeometry(0.075, 0.013, 8, 22, Math.PI),
      M.black,
      hx,
      1.305,
      zb,
      Math.PI / 2,
    );
    [-1, 1].forEach((k) =>
      put(
        new THREE.CylinderGeometry(0.045, 0.045, 0.035, 14),
        M.black,
        hx,
        1.29,
        zb + k * 0.075,
        0,
        Math.PI / 2,
      ),
    );
    // number tab on both faces of the partition + floating label
    const tabMat = new THREE.MeshBasicMaterial({ map: T(s.id, "free") });
    const tabs = new THREE.Mesh(tabGeo, tabMat); // both faces of the partition in one draw call
    tabs.position.set(sd * 0.62, 1.2, zb);
    scene.add(tabs);
    const labelMat = new THREE.SpriteMaterial({
      map: T(s.id, "free"),
      depthTest: false,
      transparent: true,
    });
    const label = new THREE.Sprite(labelMat);
    label.scale.set(0.2, 0.2, 1);
    label.position.set(sd * 1.25, 1.42, z);
    label.renderOrder = 10;
    scene.add(label);
    // chair (colour per state), occupant, contact shadow, ring, pick volume
    const cm = lit(CHAIR, 0.7) as SeatObj["cm"];
    const chair = new THREE.Mesh(chairGeo[sd], cm);
    chair.position.set(sd * 1.25, 0, z);
    chair.castShadow = SHADOWS;
    scene.add(chair);
    const person = new THREE.Mesh(personGeo[sd], personMat);
    person.position.copy(chair.position);
    person.castShadow = SHADOWS;
    person.visible = false;
    scene.add(person);
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(sd * 1.25, 0.006, z);
    scene.add(blob);
    const ringM = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringM);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sd * 1.08, 0.012, z);
    scene.add(ring);
    const hit = new THREE.Mesh(hitGeo);
    hit.position.set(sd * 0.75, 0.81, z);
    hit.layers.set(1);
    hit.userData.seatId = s.id;
    scene.add(hit);
    hitMeshes.push(hit);
    const tagHit = new THREE.Mesh(tagGeo);
    tagHit.position.copy(label.position);
    tagHit.layers.set(1);
    tagHit.userData.seatId = s.id;
    scene.add(tagHit);
    tagHits.push(tagHit);
    seatObjs.push({
      id: s.id,
      side: sd,
      z,
      tabMat,
      labelMat,
      cm,
      person,
      ring,
      ringM,
      label,
      chair,
      blob,
    });
  }
  // proctor chair behind the proctor desk
  {
    const m = new THREE.Mesh(chairGeo[-1], lit(CHAIR, 0.7));
    m.position.set(0, 0, PZ + 0.42);
    m.rotation.y = Math.PI / 2; // chair geometry faces +x; turn it to face -z (the desk and the room)
    m.castShadow = SHADOWS;
    scene.add(m);
  }
  flushBuckets();
  const seatById = (id: number | null) =>
    id == null ? undefined : seatObjs.find((o) => o.id === id);

  const marker = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.22, 20),
    new THREE.MeshBasicMaterial({ color: 0xed1515 }),
  );
  marker.rotation.x = Math.PI;
  marker.visible = false;
  scene.add(marker);

  /* ----- state → visuals ----- */
  let states = new Map<number, SeatVisual>();
  let focusId: number | null = null; // the seat being chosen (or the student's own seat)
  let sitAt: number | null = null; // the seat the camera sits at ("From my seat" / clicking a number)
  let hover: number | null = null;
  const stateOf = (id: number): SeatVisual => states.get(id) ?? "free";

  /* ----- cameras (ported from reference v4) -----
   * fp: first person, inside the room. Default = standing at the entrance looking down the room.
   *     Sitting at a seat = across the desk, looking at that seat's monitor. Drag looks around, wheel/pinch = fov.
   * orbit: "Outside view" (dollhouse), framed by fitView so the room fills the stage.
   * Position only changes through a seat click or the buttons; every move is an eased pose tween. */
  type FpPose = {
    mode: "fp";
    pos: THREE.Vector3;
    yaw: number;
    pitch: number;
    fov: number;
  };
  type OrbitPose = {
    mode: "orbit";
    theta: number;
    phi: number;
    radius: number;
    target: THREE.Vector3;
  };
  type Pose = FpPose | OrbitPose;
  type Look = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };
  const aspect = () => stage.clientWidth / Math.max(1, stage.clientHeight);
  let mode: Pose["mode"] = "fp";
  const fp = {
    pos: new THREE.Vector3(0, 1.75, 3.32),
    yaw: 0,
    pitch: -0.2,
    fov: 74,
  };
  const cam = {
    theta: OVERVIEW.theta,
    phi: OVERVIEW.phi,
    radius: 9.2,
    target: new THREE.Vector3(0, 0.8, 0),
  };
  const _d = new THREE.Vector3();
  const dirOf = (yaw: number, pitch: number, o: THREE.Vector3) =>
    o.set(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
  const lookOf = (p: Pose): Look => {
    if (p.mode === "fp") {
      dirOf(p.yaw, p.pitch, _d);
      return {
        pos: p.pos.clone(),
        look: p.pos.clone().addScaledVector(_d, 4),
        fov: p.fov,
      };
    }
    const sp = Math.sin(p.phi);
    return {
      pos: new THREE.Vector3(
        p.target.x + p.radius * sp * Math.sin(p.theta),
        p.target.y + p.radius * Math.cos(p.phi),
        p.target.z + p.radius * sp * Math.cos(p.theta),
      ),
      look: p.target.clone(),
      fov: FOV,
    };
  };
  const curLook = () =>
    lookOf(mode === "fp" ? { mode: "fp", ...fp } : { mode: "orbit", ...cam });
  const PRESETS = {
    room: (): Pose => ({
      mode: "fp",
      pos: new THREE.Vector3(0, 1.75, 3.32),
      yaw: 0,
      pitch: -0.2,
      fov: 74,
    }),
    top: (): Pose => ({
      mode: "orbit",
      ...fitView(TOP, aspect(), 0.995, FLOOR),
    }),
    overview: (): Pose => ({ mode: "orbit", ...fitView(OVERVIEW, aspect()) }),
    seat: (id: number): Pose => {
      const o = seatById(id) ?? seatObjs[0];
      return {
        mode: "fp",
        pos: new THREE.Vector3(o.side * 1.4, 1.18, o.z),
        yaw: (o.side * Math.PI) / 2,
        pitch: -0.16,
        fov: 62,
      };
    },
  };
  let preset: CameraPreset | null = "room";
  let planView = false;
  let lastPlan = false;

  function paint() {
    for (const o of seatObjs) {
      const st = stateOf(o.id);
      const taken = st === "taken",
        mine = st === "held" || st === "selected",
        hov = hover === o.id;
      const tab = T(o.id, taken ? "taken" : mine ? "sel" : "free");
      if (o.tabMat.map !== tab) {
        o.tabMat.map = tab;
        o.tabMat.needsUpdate = true;
        o.labelMat.map = tab;
        o.labelMat.needsUpdate = true;
      }
      o.cm.color.setHex(taken ? 0x6b6e77 : mine ? 0xed1515 : CHAIR);
      o.person.visible = taken;
      o.ringM.color.setHex(mine || hov ? 0xed1515 : 0x4b5058);
      o.ringM.opacity = taken ? 0 : mine ? 0.95 : hov ? 0.8 : 0.28;
      o.ring.visible = !taken && sitAt !== o.id;
    }
    if (SHADOWS) renderer.shadowMap.needsUpdate = true;
  }

  type Tween = {
    t0: number;
    ms: number;
    from: Look;
    to: Look;
    p: Pose;
    k: number;
  };
  let tween: Tween | null = null;
  let tLook: Look | null = null;
  const ease = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function commit(p: Pose) {
    mode = p.mode;
    if (p.mode === "fp") {
      fp.pos.copy(p.pos);
      fp.yaw = p.yaw;
      fp.pitch = p.pitch;
      fp.fov = p.fov;
    } else {
      cam.theta = p.theta;
      cam.phi = p.phi;
      cam.radius = p.radius;
      cam.target.copy(p.target);
    }
  }
  function flyToPose(p: Pose, ms = 1000) {
    if (REDUCED) commit(p);
    else
      tween = {
        t0: performance.now(),
        ms,
        from: tLook ?? curLook(),
        to: lookOf(p),
        p,
        k: 0,
      };
    kick();
  }
  function stopTween() {
    if (!tween) return;
    commit(tween.p);
    tween = null;
    tLook = null;
  }
  function stepTween(now: number) {
    if (!tween) {
      tLook = null;
      return;
    }
    const k = Math.min(1, (now - tween.t0) / tween.ms),
      e = ease(k),
      f = tween.from,
      t = tween.to;
    tween.k = k;
    tLook = {
      pos: f.pos.clone().lerp(t.pos, e),
      look: f.look.clone().lerp(t.look, e),
      fov: f.fov + (t.fov - f.fov) * e,
    };
    if (k >= 1) {
      commit(tween.p);
      tween = null;
      tLook = null;
    }
  }
  function applyCam() {
    const P = tLook ?? curLook();
    camera.position.copy(P.pos);
    camera.lookAt(P.look);
    if (Math.abs(camera.fov - P.fov) > 0.01) {
      camera.fov = P.fov;
      camera.updateProjectionMatrix();
    }
    const p = camera.position,
      inside =
        Math.abs(p.x) < W / 2 && Math.abs(p.z) < RL / 2 && p.y < H - 0.05;
    // "From above" is a plan of the floor only: every wall, wall top and the ceiling hide
    const plan = planView && (!tween || tween.k > 0.5);
    groups.ceil.visible = inside && !plan; // ceiling, front wall and door: only from inside
    groups.right.visible = p.x < W / 2 && !plan;
    groups.left.visible = p.x > -W / 2 && !plan;
    groups.back.visible = !plan;
    if (plan !== lastPlan && SHADOWS) renderer.shadowMap.needsUpdate = true; // hidden walls drop their shadows
    lastPlan = plan;
    const seated = sitAt != null && (!tween || tween.k > 0.55);
    for (const o of seatObjs) {
      const own = seated && sitAt === o.id; // your own chair and number hide once you sit down
      o.label.visible = !own;
      o.chair.visible = !own;
      o.blob.visible = !own;
    }
    marker.visible = !seated && focusId != null;
  }

  /* ----- render on demand ----- */
  let dirty = true;
  let looping = false;
  let lastT = 0;
  const pulsing = () => focusId != null && !REDUCED && marker.visible;
  function tick(now: number) {
    if (document.hidden) return stop();
    const moving = !!tween || pulsing();
    if (!dirty && !moving) return stop();
    if (!tween && !dirty && IS_MOBILE && now - lastT < 33) return; // ~30 fps for the pulse on phones
    lastT = now;
    stepTween(now);
    applyCam();
    const so = seatById(focusId);
    if (so) {
      marker.position.set(
        so.side * 1.25,
        1.75 + (REDUCED ? 0 : Math.sin(now / 280) * 0.05),
        so.z,
      );
      marker.rotation.y = REDUCED ? 0 : now / 600;
      if (!REDUCED) so.ringM.opacity = 0.65 + 0.3 * Math.sin(now / 260);
    }
    renderer.render(scene, camera);
    dirty = false;
  }
  function stop() {
    if (!looping) return;
    looping = false;
    renderer.setAnimationLoop(null);
  }
  function kick() {
    dirty = true;
    if (looping || document.hidden) return;
    looping = true;
    renderer.setAnimationLoop(tick);
  }

  /* ----- input: drag to look around, pinch / wheel to zoom, tap a seat number to sit there, arrow keys ----- */
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0,
    lastPinch = 0;
  const ray = new THREE.Raycaster();
  ray.layers.set(1);
  const ndc = new THREE.Vector2();
  function pickAt(cx: number, cy: number) {
    const r = canvas.getBoundingClientRect();
    ndc.set(
      ((cx - r.left) / r.width) * 2 - 1,
      -((cy - r.top) / r.height) * 2 + 1,
    );
    ray.setFromCamera(ndc, camera);
    // skip the seat you are sitting at (the camera is inside its volume)
    const first = (list: THREE.Mesh[]) =>
      ray
        .intersectObjects(list, false)
        .find((x) => x.object.userData.seatId !== sitAt);
    const hit = first(tagHits) ?? first(hitMeshes);
    return hit ? (hit.object.userData.seatId as number) : null;
  }
  const clampFov = (f: number) => Math.min(80, Math.max(35, f));
  const clampR = (r: number) => Math.min(30, Math.max(1.4, r));
  const zoom = (factor: number) => {
    if (mode === "fp") fp.fov = clampFov(fp.fov * factor);
    else cam.radius = clampR(cam.radius * factor);
  };
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      stopTween();
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    },
    sig,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) {
        if (e.pointerType !== "mouse") return;
        const id = pickAt(e.clientX, e.clientY);
        if (id !== hover) {
          hover = id;
          paint();
          kick();
        }
        canvas.style.cursor =
          id != null && stateOf(id) !== "taken" ? "pointer" : "grab";
        h.onHover(id, e.clientX, e.clientY);
        return;
      }
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      preset = null;
      if (pointers.size === 1) {
        // touch: vertical swipes scroll the page (touch-action: pan-y), so only the mouse tilts
        const tilt = e.pointerType === "mouse";
        if (mode === "fp") {
          fp.yaw += dx * 0.0045;
          if (tilt)
            fp.pitch = Math.min(1.1, Math.max(-1.1, fp.pitch + dy * 0.0045));
        } else {
          cam.theta -= dx * 0.006;
          if (tilt)
            cam.phi = Math.min(1.5, Math.max(0.05, cam.phi - dy * 0.006));
        }
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch) zoom(lastPinch / d);
        lastPinch = d;
      }
      kick();
    },
    sig,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      const had = pointers.delete(e.pointerId);
      if (had && pointers.size === 0 && moved < 8) {
        const id = pickAt(e.clientX, e.clientY);
        if (id != null) h.onPick(id);
      }
      lastPinch = 0;
    },
    sig,
  );
  canvas.addEventListener(
    "pointercancel",
    (e) => {
      pointers.delete(e.pointerId);
      lastPinch = 0;
    },
    sig,
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      h.onHover(null, 0, 0);
      if (hover != null) {
        hover = null;
        paint();
        kick();
      }
    },
    sig,
  );
  // the wheel zooms once the view is in use (clicked or focused) or with Ctrl, so the page still scrolls past it
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && document.activeElement !== canvas) return;
      e.preventDefault();
      stopTween();
      if (mode === "fp") fp.fov = clampFov(fp.fov + e.deltaY * 0.03);
      else cam.radius = clampR(cam.radius * (1 + e.deltaY * 0.001));
      kick();
    },
    { passive: false, signal: ac.signal },
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      const k = e.key;
      if (mode === "fp") {
        if (k === "ArrowLeft") fp.yaw += 0.1;
        else if (k === "ArrowRight") fp.yaw -= 0.1;
        else if (k === "ArrowUp") fp.pitch = Math.min(1.1, fp.pitch + 0.07);
        else if (k === "ArrowDown") fp.pitch = Math.max(-1.1, fp.pitch - 0.07);
        else if (k === "+" || k === "=") fp.fov = clampFov(fp.fov - 4);
        else if (k === "-") fp.fov = clampFov(fp.fov + 4);
        else return;
      } else {
        if (k === "ArrowLeft") cam.theta -= 0.12;
        else if (k === "ArrowRight") cam.theta += 0.12;
        else if (k === "ArrowUp") cam.phi = Math.max(0.05, cam.phi - 0.08);
        else if (k === "ArrowDown") cam.phi = Math.min(1.5, cam.phi + 0.08);
        else if (k === "+" || k === "=") cam.radius = clampR(cam.radius * 0.9);
        else if (k === "-") cam.radius = clampR(cam.radius * 1.1);
        else return;
      }
      e.preventDefault();
      stopTween();
      preset = null;
      kick();
    },
    sig,
  );
  document.addEventListener(
    "visibilitychange",
    () => !document.hidden && kick(),
    sig,
  );

  function resize() {
    const w = stage.clientWidth,
      hh = stage.clientHeight;
    if (!w || !hh) return;
    renderer.setSize(w, hh, false);
    camera.aspect = w / hh;
    camera.updateProjectionMatrix();
    if (
      (preset === "overview" || preset === "top") &&
      mode === "orbit" &&
      !tween
    )
      commit(PRESETS[preset]());
    kick();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();
  paint();
  kick();

  return {
    setSeats(next, focus) {
      states = next;
      focusId = focus;
      paint();
      kick();
    },
    flyTo(p) {
      preset = p;
      planView = p === "top";
      if (p === "seat") {
        const id = focusId ?? sitAt;
        if (id == null) return;
        sitAt = id;
        paint();
        flyToPose(PRESETS.seat(id), 1100);
        return;
      }
      sitAt = null;
      paint();
      flyToPose(PRESETS[p]());
    },
    focusSeat(id) {
      if (!seatById(id)) return;
      planView = false;
      preset = "seat";
      sitAt = id;
      paint();
      flyToPose(PRESETS.seat(id), 1100);
    },
    stats: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
    screenOf(id) {
      const o = seatById(id);
      if (!o) return null;
      const v = o.label.position.clone().project(camera);
      const r = canvas.getBoundingClientRect();
      return {
        x: r.left + ((v.x + 1) / 2) * r.width,
        y: r.top + ((1 - v.y) / 2) * r.height,
      };
    },
    debug: () => ({
      mode,
      sitAt,
      pos: camera.position.toArray().map((v) => +v.toFixed(2)),
      fov: +camera.fov.toFixed(1),
      ceil: groups.ceil.visible,
    }),
    destroy() {
      ac.abort();
      ro.disconnect();
      renderer.setAnimationLoop(null);
      looping = false;
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) geos.add(m.geometry);
        if (m.material)
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) =>
            mats.add(x),
          );
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
