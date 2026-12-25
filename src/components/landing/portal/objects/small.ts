import { BackSide, BoxGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, ShapeGeometry, TorusGeometry, CylinderGeometry } from "three/webgpu";
import { Bin, canvasTex, clamp, damp, EDGE, RED, roundRect, VOID, VOID_CSS, type Builder } from "../kit";
import { makeDisc } from "./cd";
import { makePen } from "./pen";

/**
 * VOCABULARY: three rounded flashcards. The top one flips every few seconds (word → translations) and flips
 * at once on hover. The text is the same as the old vocabulary demo: essential / zarur, muhim / необходимый.
 */
export const cards: Builder = ({ fonts }) => {
  const bin = new Bin();
  const shape = roundRect(0.78, 0.5, 0.05);
  const geo = bin.add(new ShapeGeometry(shape, 8));
  // ShapeGeometry UVs are in shape units: remap to 0…1 for the textures
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 0.39) / 0.78, (uv.getY(i) + 0.25) / 0.5);
  const face = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => bin.mats(new MeshBasicNodeMaterial({ map: bin.add(canvasTex(512, 328, draw)) }));
  // a thin grey edge: the cards lie on white paper
  const edge = (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.strokeStyle = `#${EDGE.toString(16)}`;
    c.lineWidth = 7;
    c.beginPath();
    c.roundRect(2, 2, w - 4, h - 4, 32);
    c.stroke();
  };
  const front = face((c, w, h) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, h);
    edge(c, w, h);
    c.fillStyle = "#ed1515";
    c.fillRect(0, 0, w, 10);
    c.fillStyle = "#1f2023";
    c.font = `800 64px ${fonts.display}`;
    c.fillText("essential", 40, 150);
    c.fillStyle = "#5c5b61";
    c.font = `500 24px ${fonts.mono}`;
    c.fillText("/ɪˈsenʃ(ə)l/  ADJ", 42, 200);
    c.fillStyle = "#c70f0f";
    c.font = `500 18px ${fonts.mono}`;
    c.fillText("TOPIC 1 · WORD 07", 42, h - 36);
  });
  const back = face((c, w, h) => {
    c.fillStyle = VOID_CSS;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ed1515";
    c.fillRect(0, 0, w, 10);
    c.fillStyle = "rgba(255,255,255,.6)";
    c.font = `500 20px ${fonts.mono}`;
    c.fillText("UZ", 42, 110);
    c.fillText("RU", 42, 200);
    c.fillStyle = "#fff";
    c.font = `800 44px ${fonts.display}`;
    c.fillText("zarur, muhim", 100, 116);
    c.fillText("необходимый", 100, 206);
  });
  const plain = face((c, w, h) => {
    c.fillStyle = "#f3f2ee";
    c.fillRect(0, 0, w, h);
    edge(c, w, h);
  });
  const root = new Group();
  const stack: Group[] = [];
  for (let i = 0; i < 3; i++) {
    const card = new Group();
    const f = new Mesh(geo, i === 0 ? front : plain);
    const b = new Mesh(geo, i === 0 ? back : plain);
    b.rotation.y = Math.PI;
    b.position.z = -0.002;
    card.add(f, b);
    card.position.set(i * 0.035, -i * 0.04, -i * 0.05);
    card.rotation.z = (i - 1) * 0.05;
    root.add(card);
    stack.push(card);
  }
  const tilt = new Group();
  tilt.add(root);
  tilt.rotation.set(-0.3, 0.25, 0);
  const holder = new Group();
  holder.add(tilt);
  let flip = 0;
  return {
    root: holder,
    update(f) {
      const auto = Math.floor(f.t / 3.2) % 2;
      const target = f.hover ? 1 : auto;
      flip = damp(flip, target, 5, f.dt);
      stack[0].rotation.y = flip * Math.PI;
      stack[0].position.z = Math.sin(flip * Math.PI) * 0.12;
      tilt.rotation.x = damp(tilt.rotation.x, -0.3 + f.py * 0.15, 4, f.dt);
      tilt.rotation.y = damp(tilt.rotation.y, 0.25 + f.px * 0.2, 4, f.dt);
      holder.position.y = Math.sin(f.t * 1.2) * 0.015;
    },
    dispose: () => bin.dispose(),
  };
};

/** TYPING: six keycaps spelling TYPING, pressed one after another like a typist's run. */
export const keys: Builder = ({ fonts }) => {
  const bin = new Bin();
  const word = "TYPING";
  const capGeo = bin.add(new ExtrudeGeometry(roundRect(0.11, 0.11, 0.02), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 6 }));
  const body = bin.mats(new MeshStandardNodeMaterial({ color: 0xf5f4f0, roughness: 0.6 }));
  const bodyRed = bin.mats(new MeshStandardNodeMaterial({ color: RED, roughness: 0.55 }));
  // a slightly bigger grey shell seen from inside: a thin outline on the white paper
  const shell = bin.mats(new MeshBasicNodeMaterial({ color: EDGE, side: BackSide }));
  const topGeo = bin.add(new PlaneGeometry(0.1, 0.1));
  const base = new Mesh(bin.add(new BoxGeometry(0.98, 0.2, 0.04)), bin.mats(new MeshStandardNodeMaterial({ color: VOID, roughness: 0.45, metalness: 0.2 })));
  base.position.z = -0.03;
  const row = new Group();
  row.add(base);
  const caps: Group[] = [];
  [...word].forEach((ch, i) => {
    const k = new Group();
    const cap = new Mesh(capGeo, i === word.length - 1 ? bodyRed : body);
    const label = new Mesh(
      topGeo,
      bin.mats(
        new MeshBasicNodeMaterial({
          transparent: true,
          map: bin.add(
            canvasTex(128, 128, (c, w, h) => {
              c.fillStyle = i === word.length - 1 ? "#fff" : "#1f2023";
              c.font = `800 64px ${fonts.display}`;
              c.textAlign = "center";
              c.textBaseline = "middle";
              c.fillText(ch, w / 2, h / 2 + 4);
            }),
          ),
        }),
      ),
    );
    label.position.z = 0.0625;
    const line = new Mesh(capGeo, shell);
    line.scale.setScalar(1.05);
    k.add(line, cap, label);
    k.position.x = (i - (word.length - 1) / 2) * 0.15;
    row.add(k);
    caps.push(k);
  });
  row.rotation.set(-0.7, 0, 0.06);
  const root = new Group();
  root.add(row);
  root.scale.setScalar(0.98);
  return {
    root,
    update(f) {
      const cycle = (f.t % 3.4) / 3.4;
      caps.forEach((k, i) => {
        const at = 0.08 + i * 0.1;
        const d = cycle - at;
        const press = d > 0 && d < 0.07 ? Math.sin((d / 0.07) * Math.PI) : 0;
        k.position.z = -press * 0.03 - (f.hover ? 0.004 : 0);
      });
      row.rotation.x = damp(row.rotation.x, -0.7 + f.py * 0.12, 4, f.dt);
      row.rotation.y = damp(row.rotation.y, f.px * 0.25, 4, f.dt);
    },
    dispose: () => bin.dispose(),
  };
};

/** LIBRARY: five standing books on a shelf; they sway, and one slides out as the row scrolls by. */
export const library: Builder = ({ fonts }) => {
  const bin = new Bin();
  const specs = [
    { w: 0.11, h: 0.62, c: RED, t: "READING" },
    { w: 0.09, h: 0.7, c: VOID, t: "LISTENING" },
    { w: 0.13, h: 0.56, c: 0xf3f2ee, t: "WRITING" },
    { w: 0.1, h: 0.66, c: 0xc70f0f, t: "VOCAB" },
    { w: 0.12, h: 0.6, c: 0x2a2b2f, t: "MOCKS" },
  ];
  const shell = bin.mats(new MeshBasicNodeMaterial({ color: EDGE, side: BackSide }));
  const shelf = new Mesh(bin.add(new BoxGeometry(0.86, 0.035, 0.36)), bin.mats(new MeshStandardNodeMaterial({ color: 0x3a3b40, roughness: 0.7 })));
  shelf.position.y = -0.33;
  const rowG = new Group();
  rowG.add(shelf);
  const books: Mesh[] = [];
  let x = -0.36;
  specs.forEach((s, i) => {
    const light = s.c === 0xf3f2ee;
    const spine = bin.mats(
      new MeshStandardNodeMaterial({
        roughness: 0.6,
        map: bin.add(
          canvasTex(64, 384, (c, w, h) => {
            c.fillStyle = `#${s.c.toString(16).padStart(6, "0")}`;
            c.fillRect(0, 0, w, h);
            c.fillStyle = light ? "#ed1515" : "rgba(255,255,255,.85)";
            c.fillRect(8, 26, w - 16, 3);
            c.fillRect(8, h - 30, w - 16, 3);
            c.save();
            c.translate(w / 2 + 7, h / 2);
            c.rotate(-Math.PI / 2);
            c.font = `500 22px ${fonts.mono}`;
            c.textAlign = "center";
            c.fillStyle = light ? "#1f2023" : "#fff";
            c.fillText(s.t, 0, 0);
            c.restore();
          }),
        ),
      }),
    );
    const side = bin.mats(new MeshStandardNodeMaterial({ color: s.c, roughness: 0.6 }));
    const pages = bin.mats(new MeshStandardNodeMaterial({ color: 0xefede6, roughness: 0.9 }));
    const b = new Mesh(bin.add(new BoxGeometry(s.w, s.h, 0.3)), [side, side, pages, pages, spine, pages]);
    b.position.set(x + s.w / 2, -0.3125 + s.h / 2, 0);
    x += s.w + 0.012;
    // the grey outline that keeps the white book and its pages visible on white paper
    if (light) b.add(new Mesh(bin.add(new BoxGeometry(s.w + 0.011, s.h + 0.011, 0.311)), shell));
    b.userData = { i, h: s.h };
    rowG.add(b);
    books.push(b);
  });
  rowG.rotation.set(-0.12, -0.42, 0);
  const root = new Group();
  root.add(rowG);
  return {
    root,
    update(f) {
      books.forEach((b, i) => {
        const sway = Math.sin(f.t * 1.4 + i * 0.9) * 0.018;
        b.rotation.z = sway;
        const out = i === 2 ? clamp((f.p - 0.2) / 0.4) * 0.16 + (f.hover ? 0.05 : 0) : 0;
        b.position.z = damp(b.position.z, out, 6, f.dt);
      });
      rowG.rotation.y = damp(rowG.rotation.y, -0.42 + f.px * 0.25, 4, f.dt);
    },
    dispose: () => bin.dispose(),
  };
};

/**
 * FREE SEAT: an exam ticket with a perforated stub and a barcode. It tilts toward the cursor; when the seat
 * counter on the page reaches the goal, a red BOOKED stamp drops onto the stub. The counter itself stays HTML.
 */
export const ticket: Builder = ({ el, fonts }) => {
  const bin = new Bin();
  const W = 1, H = 0.46;
  const holes = Array.from({ length: 9 }, (_, i) => ({ x: 0.22, y: -H / 2 + 0.05 + i * ((H - 0.1) / 8), r: 0.007 }));
  const shape = roundRect(W, H, 0.04, holes);
  const geo = bin.add(new ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false, curveSegments: 8 }));
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + W / 2) / W, (uv.getY(i) + H / 2) / H);
  const face = bin.add(
    canvasTex(1024, 472, (c, w, h) => {
      c.fillStyle = VOID_CSS;
      c.fillRect(0, 0, w, h);
      const stub = w * 0.72;
      c.fillStyle = "#ed1515";
      c.fillRect(stub, 0, w - stub, h);
      c.fillStyle = "rgba(255,255,255,.7)";
      c.font = `500 22px ${fonts.mono}`;
      c.fillText("FOUNDERS CDI · SEAT PASS", 48, 70);
      c.fillStyle = "#fff";
      c.font = `800 72px ${fonts.display}`;
      c.fillText("FREE IELTS", 48, 190);
      c.fillText("SEAT", 48, 270);
      c.fillStyle = "rgba(255,255,255,.55)";
      c.font = `500 20px ${fonts.mono}`;
      c.fillText("ADMIT ONE · COMPUTER-DELIVERED", 48, h - 56);
      // barcode on the stub
      c.fillStyle = "#fff";
      let x = stub + 44;
      let s = 7;
      while (x < w - 44) {
        s = (s * 9301 + 49297) % 233280;
        const bw = 2 + (s % 5) * 2;
        c.fillRect(x, 70, bw, h - 190);
        x += bw + 4 + (s % 3) * 2;
      }
      c.font = `500 18px ${fonts.mono}`;
      c.fillText("No 000 001", stub + 44, h - 70);
    }),
  );
  const faceMat = bin.mats(new MeshStandardNodeMaterial({ map: face, roughness: 0.55 }));
  const edge = bin.mats(new MeshStandardNodeMaterial({ color: 0x2a2b2f, roughness: 0.6 }));
  const card = new Mesh(geo, [faceMat, edge]);
  card.position.z = -0.004;
  const stamp = new Mesh(
    bin.add(new PlaneGeometry(0.24, 0.1)),
    bin.mats(
      new MeshBasicNodeMaterial({
        transparent: true,
        map: bin.add(
          canvasTex(384, 160, (c, w, h) => {
            c.strokeStyle = "#fff";
            c.lineWidth = 8;
            c.strokeRect(8, 8, w - 16, h - 16);
            c.fillStyle = "#fff";
            c.font = `800 72px ${fonts.display}`;
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText("BOOKED", w / 2, h / 2 + 4);
          }),
        ),
      }),
    ),
  );
  stamp.position.set(0.36, -0.02, 0.012);
  stamp.rotation.z = -0.2;
  const tilt = new Group();
  tilt.add(card, stamp);
  const root = new Group();
  root.add(tilt);
  const pts = el.closest("[data-seat]")?.querySelector<HTMLElement>("[data-ticket-pts]");
  const goal = Number(el.closest<HTMLElement>("[data-seat]")?.dataset.goal || 0);
  let s = 0;
  return {
    root,
    update(f) {
      const n = Number((pts?.textContent ?? "").replace(/[^0-9]/g, "")) || 0;
      const full = goal > 0 && n >= goal;
      s = damp(s, full ? 1 : 0, full ? 9 : 6, f.dt);
      stamp.scale.setScalar(Math.max(0.0001, 1 + (1 - s) * 1.6));
      (stamp.material as MeshBasicNodeMaterial).opacity = s;
      tilt.rotation.x = damp(tilt.rotation.x, -0.25 + f.py * 0.35, 5, f.dt);
      tilt.rotation.y = damp(tilt.rotation.y, 0.3 + f.px * 0.45, 5, f.dt);
      root.position.y = Math.sin(f.t * 1.1) * 0.012;
    },
    dispose: () => bin.dispose(),
  };
};

/** HERO: a small cluster (CD, pen, headphones) floating beside the headline, turning toward the cursor. */
export const hero: Builder = ({ fonts }) => {
  const bin = new Bin();
  const disc = makeDisc(bin, fonts, "TRACK 03");
  disc.scale.setScalar(0.62);
  disc.position.set(0.12, 0.12, 0);
  disc.rotation.set(-0.5, 0.5, 0);
  const pen = makePen(bin);
  pen.scale.setScalar(0.8);
  pen.position.set(-0.3, -0.28, 0.1);
  pen.rotation.set(0.3, 0, -0.9);
  const phones = new Group();
  const band = new Mesh(bin.add(new TorusGeometry(0.17, 0.016, 10, 40, Math.PI)), bin.mats(new MeshStandardNodeMaterial({ color: VOID, roughness: 0.4, metalness: 0.3 })));
  const cupMat = bin.mats(new MeshStandardNodeMaterial({ color: RED, roughness: 0.45 }));
  const cupGeo = bin.add(new CylinderGeometry(0.06, 0.06, 0.05, 24));
  const l = new Mesh(cupGeo, cupMat);
  const r = new Mesh(cupGeo, cupMat);
  l.rotation.z = r.rotation.z = Math.PI / 2;
  l.position.set(-0.17, -0.02, 0);
  r.position.set(0.17, -0.02, 0);
  phones.add(band, l, r);
  phones.position.set(-0.24, 0.24, -0.05);
  phones.rotation.set(0.3, 0.6, 0.35);
  const spinner = disc;
  const group = new Group();
  group.add(disc, pen, phones);
  const root = new Group();
  root.add(group);
  return {
    root,
    update(f) {
      spinner.rotation.z -= f.dt * 1.4;
      group.rotation.x = damp(group.rotation.x, f.py * 0.35, 3, f.dt);
      group.rotation.y = damp(group.rotation.y, f.px * 0.45, 3, f.dt);
      pen.position.y = -0.28 + Math.sin(f.t * 1.3) * 0.025;
      phones.position.y = 0.24 + Math.sin(f.t * 1.1 + 1) * 0.02;
    },
    dispose: () => bin.dispose(),
  };
};
