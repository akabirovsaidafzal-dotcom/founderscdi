import { BoxGeometry, DoubleSide, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from "three/webgpu";
import { Bin, canvasTex, clamp, damp, EDGE, RED, type Builder, type Fonts } from "../kit";

/** A page of passage text: a heading bar and grey lines, with one line highlighted (the answer's evidence). */
export function pageTexture(bin: Bin, fonts: Fonts, seed = 0, title = "PASSAGE 1") {
  return bin.add(
    canvasTex(384, 512, (c, w, h) => {
      c.fillStyle = "#fbfaf7";
      c.fillRect(0, 0, w, h);
      // a thin grey edge: by day the book lies on white paper
      c.strokeStyle = `#${EDGE.toString(16)}`;
      c.lineWidth = 6;
      c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = "#1f2023";
      c.font = `500 18px ${fonts.mono}`;
      c.fillText(title, 34, 52);
      c.fillStyle = "#ed1515";
      c.fillRect(34, 62, 40, 3);
      for (let i = 0; i < 17; i++) {
        const y = 96 + i * 23;
        const len = i % 6 === 5 ? 0.45 : 0.78 + (((i * 37 + seed * 11) % 17) / 17) * 0.16;
        if (i === 7 + (seed % 3)) {
          c.fillStyle = "rgba(237,21,21,.16)";
          c.fillRect(30, y - 9, (w - 68) * len + 8, 16);
        }
        c.fillStyle = "#c9c8cc";
        c.fillRect(34, y - 4, (w - 68) * len, 6);
      }
    }),
  );
}

/**
 * READING: a red hardback with a page block. As its section scrolls through, the cover opens and the pages fan
 * over, one after another (each page is a plane hinged on the spine, rotated, not skinned).
 */
export const book: Builder = ({ fonts }) => {
  const bin = new Bin();
  const W = 0.62, H = 0.84;
  const red = bin.mats(new MeshStandardNodeMaterial({ color: RED, roughness: 0.55 }));
  const paperEdge = bin.mats(new MeshStandardNodeMaterial({ color: 0xefede6, roughness: 0.9 }));
  const tex = pageTexture(bin, fonts, 1);
  const pageMat = bin.mats(new MeshStandardNodeMaterial({ map: tex, roughness: 0.9, side: DoubleSide }));

  const book = new Group();
  const back = new Mesh(bin.add(new BoxGeometry(W + 0.02, H + 0.02, 0.025)), red);
  back.position.z = -0.05;
  const block = new Mesh(bin.add(new BoxGeometry(W - 0.01, H - 0.01, 0.07)), [paperEdge, paperEdge, paperEdge, paperEdge, pageMat, paperEdge]);
  block.position.z = -0.003;
  book.add(back, block);

  // hinged leaves: a cover and five pages, pivoting on the spine at x = -W/2
  const leafGeo = bin.add(new PlaneGeometry(W - 0.02, H - 0.02));
  leafGeo.translate((W - 0.02) / 2, 0, 0);
  const coverGeo = bin.add(new BoxGeometry(W + 0.02, H + 0.02, 0.02));
  coverGeo.translate((W + 0.02) / 2, 0, 0);
  const coverTex = bin.add(
    canvasTex(320, 432, (c, w, h) => {
      c.fillStyle = "#ed1515";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgba(255,255,255,.55)";
      c.lineWidth = 2;
      c.strokeRect(18, 18, w - 36, h - 36);
      c.fillStyle = "#fff";
      c.font = `800 44px ${fonts.display}`;
      c.fillText("IELTS", 34, 120);
      c.font = `800 30px ${fonts.display}`;
      c.fillText("READING", 34, 160);
      c.font = `500 15px ${fonts.mono}`;
      c.fillText("FOUNDERS CDI", 34, h - 40);
    }),
  );
  const coverFront = bin.mats(new MeshStandardNodeMaterial({ map: coverTex, roughness: 0.5 }));
  const leaves: Group[] = [];
  const pageTexes = [0, 1, 2, 3, 4].map((i) => pageTexture(bin, fonts, i + 2, `PASSAGE ${1 + (i % 3)}`));
  for (let i = 0; i < 6; i++) {
    const hinge = new Group();
    hinge.position.set(-W / 2, 0, 0.035 + (6 - i) * 0.0025);
    const mesh =
      i === 0
        ? new Mesh(coverGeo, [red, red, red, red, coverFront, paperEdge])
        : new Mesh(leafGeo, bin.mats(new MeshStandardNodeMaterial({ map: pageTexes[i - 1], roughness: 0.9, side: DoubleSide })));
    hinge.add(mesh);
    book.add(hinge);
    leaves.push(hinge);
  }
  book.position.x = 0.08;
  const tilt = new Group();
  tilt.add(book);
  tilt.rotation.set(-0.45, 0.42, 0.06);
  const root = new Group();
  root.add(tilt);
  const ang = leaves.map(() => 0);
  let hoverKick = 0;

  return {
    root,
    update(f) {
      hoverKick = damp(hoverKick, f.hover ? 1 : 0, 3, f.dt);
      // 0.15…0.85 of the section's pass opens the cover then fans the pages; hovering riffles a little more
      const open = clamp((f.p - 0.12) / 0.7) + hoverKick * 0.08;
      leaves.forEach((leaf, i) => {
        const local = clamp(open * 1.5 - i * 0.12);
        const eased = local * local * (3 - 2 * local);
        const target = -Math.PI * (0.06 + 0.86 * eased) * (i === 0 ? 1 : 0.97 - i * 0.03) * (eased > 0 ? 1 : 0.4);
        ang[i] = damp(ang[i], target + Math.sin(f.t * 1.3 + i) * 0.015, 6, f.dt);
        leaf.rotation.y = ang[i];
      });
      tilt.rotation.x = damp(tilt.rotation.x, -0.45 + f.py * 0.12, 4, f.dt);
      tilt.rotation.y = damp(tilt.rotation.y, 0.42 + f.px * 0.18, 4, f.dt);
      root.position.y = Math.sin(f.t * 0.9) * 0.015;
    },
    dispose: () => bin.dispose(),
  };
};
