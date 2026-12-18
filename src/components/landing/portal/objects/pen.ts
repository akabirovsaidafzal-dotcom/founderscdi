import { CatmullRomCurve3, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, TubeGeometry, Vector3 } from "three/webgpu";
import { Bin, canvasTex, clamp, damp, RED, VOID, type Builder, type Fonts } from "../kit";

/** A ballpoint pen, tip at the origin, body along +y. Length ~0.55. */
export function makePen(bin: Bin) {
  const pen = new Group();
  const body = new Mesh(bin.add(new CylinderGeometry(0.022, 0.022, 0.42, 20)), bin.mats(new MeshStandardNodeMaterial({ color: VOID, roughness: 0.35, metalness: 0.2 })));
  body.position.y = 0.27;
  const grip = new Mesh(bin.add(new CylinderGeometry(0.024, 0.02, 0.07, 20)), bin.mats(new MeshStandardNodeMaterial({ color: RED, roughness: 0.5 })));
  grip.position.y = 0.06 + 0.035;
  const cone = new Mesh(bin.add(new ConeGeometry(0.02, 0.06, 20)), bin.mats(new MeshStandardNodeMaterial({ color: 0xc8cacf, metalness: 0.9, roughness: 0.25 })));
  cone.rotation.x = Math.PI;
  cone.position.y = 0.03;
  const clip = new Mesh(bin.add(new CylinderGeometry(0.006, 0.006, 0.16, 8)), bin.mats(new MeshStandardNodeMaterial({ color: 0xc8cacf, metalness: 0.9, roughness: 0.25 })));
  clip.position.set(0, 0.4, 0.026);
  pen.add(body, grip, cone, clip);
  return pen;
}

/** Handwriting-like strokes: two lines of loops across the sheet (the pen lifts between them), sheet-local. */
function scribble() {
  return [
    [0.12, -0.28, 0.28],
    [-0.02, -0.28, 0.12],
  ].map(([y0, x0, x1]) => {
    const pts: Vector3[] = [];
    const n = 90;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = x0 + (x1 - x0) * u + Math.cos(u * 46) * 0.012;
      const y = y0 + Math.sin(u * 46) * 0.022 + Math.sin(u * 7) * 0.006;
      pts.push(new Vector3(x, y, 0.002));
    }
    return new CatmullRomCurve3(pts, false, "catmullrom", 0.2);
  });
}

/**
 * WRITING: a sheet of exam paper and a pen. The pen writes a red line of "handwriting" that draws itself as the
 * section scrolls by (the tube's draw range grows), then lifts and waits.
 */
export const pen: Builder = ({ fonts }: { fonts: Fonts }) => {
  const bin = new Bin();
  const sheetTex = bin.add(
    canvasTex(384, 512, (c, w, h) => {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#1f2023";
      c.font = `500 15px ${fonts.mono}`;
      c.fillText("WRITING · TASK 2", 26, 38);
      c.fillStyle = "#ed1515";
      c.fillRect(26, 48, 36, 3);
      c.strokeStyle = "#dfe4ee";
      c.lineWidth = 2;
      for (let y = 92; y < h - 30; y += 32) {
        c.beginPath();
        c.moveTo(26, y);
        c.lineTo(w - 26, y);
        c.stroke();
      }
      c.strokeStyle = "rgba(237,21,21,.35)";
      c.beginPath();
      c.moveTo(58, 70);
      c.lineTo(58, h - 20);
      c.stroke();
    }),
  );
  const sheet = new Mesh(bin.add(new PlaneGeometry(0.72, 0.96)), bin.mats(new MeshStandardNodeMaterial({ map: sheetTex, roughness: 0.95 })));
  const inkMat = bin.mats(new MeshBasicNodeMaterial({ color: RED }));
  const SEGS = 400;
  const perSeg = 6 * 6;
  // the first line is longer: it gets that share of the writing time
  const strokes = scribble().map((curve, i) => {
    const geo = bin.add(new TubeGeometry(curve, SEGS, 0.0055, 6, false));
    geo.setDrawRange(0, 0);
    return { curve, geo, mesh: new Mesh(geo, inkMat), from: i === 0 ? 0 : 0.6, to: i === 0 ? 0.56 : 1 };
  });
  const penObj = makePen(bin);
  penObj.scale.setScalar(0.7);
  const paper = new Group();
  paper.add(sheet, penObj, ...strokes.map((s) => s.mesh));
  paper.rotation.set(-0.62, 0.12, 0.1);
  const root = new Group();
  root.add(paper);
  let prog = 0;
  const tip = new Vector3();

  return {
    root,
    update(f) {
      const target = clamp((f.p - 0.18) / 0.55);
      prog = damp(prog, target, 5, f.dt);
      let writing = false;
      for (const st of strokes) {
        const local = clamp((prog - st.from) / (st.to - st.from));
        st.geo.setDrawRange(0, Math.floor(local * SEGS) * perSeg);
        if (prog >= st.from && prog <= st.to) {
          st.curve.getPointAt(Math.min(local, 0.999), tip);
          writing = local > 0.002 && local < 0.995;
        }
      }
      // between the strokes (and at the end) the pen stays where it last wrote, lifted
      const lift = writing ? Math.abs(Math.sin(f.t * 9)) * 0.006 : 0.04;
      penObj.position.set(tip.x, tip.y, tip.z + lift);
      penObj.rotation.set(0.75, 0, -0.45 + Math.sin(f.t * 6) * (writing ? 0.04 : 0));
      paper.rotation.x = damp(paper.rotation.x, -0.62 + f.py * 0.1, 4, f.dt);
      paper.rotation.y = damp(paper.rotation.y, 0.12 + f.px * 0.15, 4, f.dt);
    },
    dispose: () => bin.dispose(),
  };
};
