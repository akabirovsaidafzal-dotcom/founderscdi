import { DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, RingGeometry, Shape, Path } from "three/webgpu";
import { atan, cos, length, mix, normalView, positionLocal, sin, vec3, fract, float, step } from "three/tsl";
import { Bin, canvasTex, clamp, damp, VOID_CSS, type Builder, type Fonts } from "../kit";

/** The disc itself, reusable (Listening slot and the hero cluster). Unit diameter, faces +z. */
export function makeDisc(bin: Bin, fonts: Fonts, track = "TRACK 01") {
  const shape = new Shape();
  shape.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
  const hole = new Path();
  hole.absarc(0, 0, 0.075, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = bin.add(new ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 72 }));
  geo.translate(0, 0, -0.006);

  // data side: silver with a rainbow that shifts with the angle around the hub and the view angle (diffraction),
  // fine concentric grooves and faint noise scratches
  const data = bin.mats(new MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.22, iridescence: 0.8, iridescenceIOR: 1.6 }));
  data.iridescenceThicknessMinimum = 180;
  data.iridescenceThicknessMaximum = 820;
  const pos = positionLocal;
  const r = length(pos.xy);
  const ang = atan(pos.y, pos.x);
  const hue = ang.mul(1.5).add(normalView.x.mul(5)).add(normalView.y.mul(3)).add(r.mul(9));
  const rainbow = vec3(0.5).add(cos(vec3(0, 2.094, 4.188).add(hue)).mul(0.5));
  const grooves = sin(r.mul(900)).mul(0.035);
  const scratch = step(float(0.997), fract(sin(pos.x.mul(127.1).add(pos.y.mul(311.7))).mul(43758.5))).mul(0.25);
  data.colorNode = mix(vec3(0.74, 0.76, 0.8), rainbow, 0.3).add(grooves).add(scratch);
  const edge = bin.mats(new MeshStandardNodeMaterial({ color: 0xc9ccd2, metalness: 0.6, roughness: 0.4 }));
  const disc = new Mesh(geo, [data, edge]);

  // printed label ring: white, red Founders mark band, mono track label
  const tex = bin.add(
    canvasTex(512, 512, (c, w) => {
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ed1515";
      c.beginPath();
      c.arc(w / 2, w / 2, w * 0.5, Math.PI * 1.08, Math.PI * 1.92);
      c.arc(w / 2, w / 2, w * 0.36, Math.PI * 1.92, Math.PI * 1.08, true);
      c.fill();
      c.fillStyle = "#fff";
      c.font = `800 34px ${fonts.display}`;
      c.textAlign = "center";
      c.fillText("FOUNDERS", w / 2, w * 0.16);
      c.fillStyle = VOID_CSS;
      c.font = `800 30px ${fonts.display}`;
      c.fillText("CDI", w / 2, w * 0.8);
      c.font = `500 20px ${fonts.mono}`;
      c.fillStyle = "#444";
      c.fillText(track, w / 2, w * 0.88);
    }),
  );
  const labelGeo = bin.add(new RingGeometry(0.17, 0.335, 72));
  const label = new Mesh(labelGeo, bin.mats(new MeshBasicNodeMaterial({ map: tex })));
  label.position.z = 0.0068;
  // clear plastic hub
  const hub = new Mesh(bin.add(new RingGeometry(0.075, 0.17, 48)), bin.mats(new MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: DoubleSide })));
  hub.position.z = 0.0065;

  const g = new Group();
  g.add(disc, label, hub);
  return g;
}

/**
 * LISTENING: a CD that spins all the time. Scrolling adds spin, dragging flicks it, and it settles back with
 * inertia. It slides partly out of its frame as the section scrolls by (the slot is tracked with clip: false).
 */
export const cd: Builder = ({ fonts }) => {
  const bin = new Bin();
  const tilt = new Group();
  const spin = makeDisc(bin, fonts, "TRACK 01 · SECTION 1");
  tilt.add(spin);
  tilt.rotation.set(-0.55, 0.35, 0);
  const root = new Group();
  root.add(tilt);
  let w = 1.6; // rad/s
  let flick = 0;
  let rx = 0, ry = 0;

  return {
    root,
    update(f) {
      const base = 1.6;
      w = damp(w, base + Math.min(14, Math.abs(f.vel) * 0.35) + flick, 3, f.dt);
      flick = damp(flick, 0, 1.8, f.dt);
      spin.rotation.z -= w * f.dt;
      // slide out to the right as the section passes, a little bob
      root.position.x = 0.12 - clamp(f.p) * 0.3;
      root.position.y = Math.sin(f.t * 1.1) * 0.02;
      rx = damp(rx, -0.55 + f.py * 0.25, 4, f.dt);
      ry = damp(ry, 0.35 + f.px * 0.35, 4, f.dt);
      tilt.rotation.x = rx;
      tilt.rotation.y = ry;
    },
    drag(dx) {
      flick = clamp(flick + dx * 0.08, -30, 30);
    },
    dispose: () => bin.dispose(),
  };
};
