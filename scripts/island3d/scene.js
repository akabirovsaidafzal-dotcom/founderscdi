// The Learning world island as real 3D geometry, laid out on the 1000×707 frame of the original artwork.
// (u, v) = a point in that picture; the camera is orthographic, so a point at height y sits at v = z·S − y·C.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export const S = 0.6, C = 0.8;
let seed = 7;
const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), rr = (a, b) => a + (b - a) * R();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const P = (u, v, y = 0) => new T.Vector3(u, y, (v + y * C) / S);
// smooth 3D value noise
const hsh = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 61); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), l = (p, q, t) => p + (q - p) * t;
  const g = (i, j, k) => hsh(X + i, Y + j, Z + k); return l(l(l(g(0,0,0), g(1,0,0), a), l(g(0,1,0), g(1,1,0), a), b), l(l(g(0,0,1), g(1,0,1), a), l(g(0,1,1), g(1,1,1), a), b), c) * 2 - 1; };

/* ── masks in plan space (u, w): w = z·S ── */
const W0 = -60, WH = 820, K = 2;
const SEA = -52, LAG = -12;
const edgeV = [[0, 232], [75, 252], [130, 268], [200, 272], [255, 268], [330, 256], [360, 240]];
const lin = (pts, u) => { for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]); } return pts.at(-1)[1]; };
const rise = (u) => 60 * ss(345, 70, u);
const base = (u, w) => { const r = rise(u); if (r <= 0) return 0; const e = lin(edgeV, u) + r * C; return r * (1 - ss(e - 1.5, e + 1.5, w)); };
const onG = (u, v) => { // plan w of the ground point seen at picture point (u, v)
  let w = v + rise(u) * C; if (base(u, w) > rise(u) * 0.5 || rise(u) === 0) return w; return v; };
const mk = () => { const c = new OffscreenCanvas(1000 * K, WH * K).getContext("2d", { willReadFrequently: true }); c.scale(K, K); c.translate(0, -W0); return c; };
const spline = (pts, closed) => new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], 0)), closed, "centripetal").getPoints(pts.length * 14);
const draw = (c, pts, { closed = true, width = 0, lvl = null, color = "#fff" } = {}) => { const q = spline(pts, closed).map((p) => [p.x, lvl === null ? onG(p.x, p.y) : p.y + lvl * C]); c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); if (closed) { c.closePath(); c.fillStyle = color; c.fill(); } else { c.lineWidth = width; c.lineCap = c.lineJoin = "round"; c.strokeStyle = color; c.stroke(); } };
const ell = (c, u, v, rx, ry, color = "#fff", lvl = null) => { c.beginPath(); c.ellipse(u, lvl === null ? onG(u, v) : v + lvl * C, rx, ry, 0, 0, 7); c.fillStyle = color; c.fill(); };
const blur = (c, px) => { const o = mk(); o.save(); o.resetTransform(); o.filter = `blur(${px * K}px)`; o.drawImage(c.canvas, 0, 0); o.restore(); return o; };
const reader = (c) => { const d = c.getImageData(0, 0, 1000 * K, WH * K).data; return (u, w) => { const x = clamp(Math.round(u * K), 0, 1000 * K - 1), y = clamp(Math.round((w - W0) * K), 0, WH * K - 1), i = (y * 1000 * K + x) * 4; return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; }; };

const LAND = [[42,236],[43,220],[46,196],[58,165],[105,130],[160,105],[215,92],[270,78],[340,80],[420,88],[480,104],[520,112],[570,95],[620,85],[700,90],[800,115],[880,155],[930,195],[955,228],[945,262],[892,270],[880,300],[912,318],[918,342],[888,362],[852,372],[872,392],[894,415],[893,434],[855,450],[822,464],[788,478],[765,488],[735,491],[700,488],[660,482],[610,488],[572,487],[562,500],[578,528],[600,549],[596,558],[560,566],[510,574],[480,584],[440,594],[400,588],[380,582],[354,580],[395,560],[430,535],[437,515],[420,495],[395,482],[350,478],[310,465],[288,445],[280,420],[262,400],[230,385],[190,378],[140,376],[88,372],[76,345],[64,330],[66,304],[52,296]];
const SHORE = [[354,580],[395,560],[430,535],[437,515],[420,495],[395,482],[350,478],[310,465],[288,445],[280,420],[262,400],[230,385],[190,378],[140,376],[88,372],[76,345],[66,330],[74,300]];
const LAGOON = [[...[6, 288]],[2,306],[12,318],[8,338],[18,352],[34,362],[27,382],[46,415],[48,445],[82,472],[90,505],[120,530],[152,545],[185,566],[225,582],[260,594],[310,600],[350,598],[385,590],[460,540],[460,480],[320,440],[300,390],[230,350],[110,340],[90,300],[80,275],[30,270]];
const SAND = [[60,322],[100,308],[150,306],[205,318],[250,338],[300,338],[345,352],[352,382],[402,384],[432,408],[470,436],[494,470],[482,500],[474,530],[446,550],[384,577],[354,580],[300,560],[60,420]];
const SNOW = [[503,150],[498,184],[545,190],[526,206],[565,240],[612,247],[640,238],[662,244],[606,264],[640,278],[688,290],[676,304],[730,316],[800,311],[872,300],[962,276],[985,200],[900,120],[800,60],[700,50],[600,60],[515,105]];
const PATHS = [[[302,231],[340,241],[375,249],[402,266],[424,284],[448,296]],[[540,290],[562,272],[590,256],[620,248],[650,232]],[[536,340],[558,358],[592,373],[640,373],[680,382],[700,398],[708,424],[742,446],[790,457],[824,466]],[[452,338],[432,358],[400,380]]];
const RIVER = [[222,92],[244,114],[275,132],[310,148],[320,168],[313,190],[350,200],[400,203],[438,214],[446,234],[430,254],[418,262]];
const RIVER2 = [[112,204],[88,211],[64,222],[50,234]];
const CLEAR = [[262,219,46,24],[294,371,46,25],[683,218,41,22],[615,413,48,25]];
const PLAZA = [494, 314, 58];

const land = mk(); land.fillStyle = '#000'; land.fillRect(0, W0, 1000, WH); draw(land, LAND); const landT = blur(land, 1.2), wide = reader(blur(land, 3));
const m1 = mk(); // R sand/dirt, G path, B snow
{ const a = mk(), b = mk(), s = mk();
  draw(a, SAND); CLEAR.forEach(([u, v, x, y]) => ell(a, u, v, x, y));
  PATHS.forEach((p) => draw(b, p, { closed: false, width: 11 })); ell(b, PLAZA[0], PLAZA[1], PLAZA[2], PLAZA[2] * S); b.globalCompositeOperation = "destination-out"; ell(b, PLAZA[0], PLAZA[1], 27, 27 * S);
  draw(s, SNOW); s.globalCompositeOperation = "destination-out"; ell(s, 683, 218, 58, 33); PATHS.forEach((p) => draw(s, p, { closed: false, width: 26 }));
  m1.save(); m1.resetTransform(); m1.fillRect(0, 0, 2000, 9999); m1.globalCompositeOperation = "lighter";
  for (const [k, col] of [[a, "#f00"], [b, "#0f0"], [s, "#00f"]]) { k.save(); k.resetTransform(); k.globalCompositeOperation = "source-in"; k.fillStyle = col; k.fillRect(0, 0, 2000, 9999); k.restore(); m1.filter = "blur(4px)"; m1.drawImage(k.canvas, 0, 0); }
  m1.restore(); }
const riv = mk(); riv.fillRect(0, W0, 1000, WH); draw(riv, RIVER, { closed: false, width: 19 }); draw(riv, RIVER2, { closed: false, width: 22 });
const rivB = blur(riv, 2.5);
const lagW = mk(); lagW.fillStyle = "#000"; lagW.fillRect(0, W0, 1000, WH); draw(lagW, LAGOON, { lvl: LAG }); { lagW.save(); const cut = mk(); draw(cut, LAND, { lvl: LAG }); lagW.resetTransform(); const inv = mk(); inv.resetTransform(); inv.fillStyle = "#000"; inv.drawImage(cut.canvas, 0, 0); inv.globalCompositeOperation = "source-in"; inv.fillRect(0, 0, 2000, 9999); lagW.drawImage(inv.canvas, 0, 0); lagW.restore(); }
const isLand = reader(blur(land, 0.01)), M1 = reader(m1), RV = reader(rivB);
const shoreMask = mk(); shoreMask.fillRect(0, W0, 1000, WH); draw(shoreMask, SHORE, { closed: false, width: 34, lvl: 0 }); const SH = reader(blur(shoreMask, 9));
const height = (u, w) => { let h = base(u, w); const r = RV(u, w)[0]; h -= 5 * r; const front = ss(500, 600, w) * 8; h -= front * (1 - M1(u, w)[0]);
  if (base(u, w) < 4) h += (LAG - 2.5) * clamp(SH(u, w)[0] * 1.15) ; h += (1 - r) * M1(u, w)[2] * (2 + 2.2 * vn(u * 0.03, w * 0.05, 3)); h += (1 - r) * (1 - M1(u, w)[1]) * 0.9 * vn(u * 0.05, w * 0.08, 9); return h; };
const G = (u, v) => { let w = onG(u, v); for (let i = 0; i < 4; i++) w = v + height(u, w) * C; return new T.Vector3(u, height(u, w), w / S); };

/* ── geometry stores ── */
const inst = {}; const add = (k, m, col) => (inst[k] ??= []).push([m, col]);
const solids = []; const solid = (geo, kind, col = [1, 1, 1], extra = 0) => solids.push({ geo, kind, col, extra });
const M = new T.Matrix4(), Q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
const hsl = (h, s, l) => new T.Color().setHSL(h, s, l);
const orient = (p, dir, nrm, sx, sy, sz = sx) => { const y = dir.clone().normalize(), z = nrm.clone().addScaledVector(y, -nrm.dot(y)).normalize(), x = new T.Vector3().crossVectors(y, z); return new T.Matrix4().makeBasis(x.multiplyScalar(sx), y.multiplyScalar(sy), z.multiplyScalar(sz)).setPosition(p); };

// terrain
{ const st = 1, nx = Math.floor(1000 / st), ny = Math.floor(WH / st), pos = [], id = new Int32Array((nx + 1) * (ny + 1)).fill(-1), ix = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i * st, w = W0 + j * st; if (wide(u, w)[0] < 0.06) continue; id[j * (nx + 1) + i] = pos.length / 3; pos.push(u, height(u, w), w / S); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = id[j * (nx + 1) + i], b = id[j * (nx + 1) + i + 1], c = id[(j + 1) * (nx + 1) + i], d = id[(j + 1) * (nx + 1) + i + 1]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; ix.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); solid(g, 0); }

// water sheets
const sheet = (pts, y, kind) => { const q = spline(pts, true); const sh = new T.Shape(q.map((p) => new T.Vector2(p.x, -(p.y + y * C) / S))); const g = new T.ShapeGeometry(sh, 1); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); solid(g, kind);
  const e = new T.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: false }); e.rotateX(-Math.PI / 2); e.translate(0, y - 5.05, 0); solid(e, kind); };
sheet(LAGOON, LAG, 1);
const SEAP = [[880,285],[930,300],[960,300],[985,296],[999,312],[996,330],[972,342],[958,352],[968,366],[983,388],[984,402],[966,420],[946,440],[945,452],[954,468],[953,482],[935,502],[925,512],[923,545],[902,553],[880,566],[850,578],[800,587],[775,586],[748,582],[722,586],[695,598],[660,606],[628,607],[604,596],[590,545],[600,505],[700,480],[800,440],[840,380]];
sheet(SEAP, SEA, 1);

// boulders: a sphere cut by random planes, softened
const boulder = (sub = 28, cuts = 11) => { const g = new T.SphereGeometry(1, sub * 1.6, sub), p = g.attributes.position, pl = [], v = new T.Vector3(), o = rr(0, 90); for (let i = 0; i < cuts; i++) pl.push([new T.Vector3(rr(-1, 1), rr(-0.5, 1), rr(-1, 1)).normalize(), rr(0.72, 0.92)]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let s = 0; for (const [n, d] of pl) s += Math.pow(Math.max(0, v.dot(n) / d), 14); const r = Math.pow(1 + s, -1 / 14) * (1 + 0.07 * vn(v.x * 2 + o, v.y * 2, v.z * 2) + 0.025 * vn(v.x * 6 + o, v.y * 6, v.z * 6)); v.multiplyScalar(r); p.setXYZ(i, v.x, v.y, v.z); } return fix(g); };
const fix = (g) => { g.deleteAttribute("uv"); const k = mergeV(g); k.computeVertexNormals(); return k; };
const mergeV = (g) => { const m = new Map(), p = g.attributes.position, map = [], out = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let j = m.get(k); if (j === undefined) { j = out.length / 3; out.push(p.getX(i), p.getY(i), p.getZ(i)); m.set(k, j); } map.push(j); } const r = new T.BufferGeometry(); r.setAttribute("position", new T.Float32BufferAttribute(out, 3)); const ix = []; for (let i = 0; i < g.index.count; i += 3) { const a = map[g.index.getX(i)], b = map[g.index.getX(i + 1)], c = map[g.index.getX(i + 2)]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); } r.setIndex(ix); return r; };
const GREY = [0.36, 0.34, 0.35], BROWN = [0.42, 0.29, 0.21], DARK = [0.33, 0.27, 0.27];
// rock(u, v of the foot, half width, height, top: 0 bare · 1 grass · 2 snow)
const rock = (u, v, r, h, { y = null, col = GREY, top = 0 } = {}) => { const p = y === null ? G(u, v - r * S * 0.6) : P(u, v - r * S * 0.6, y); const g = boulder(); g.scale(r, h, r * 0.85); g.rotateY(rr(0, 6)); g.translate(p.x, p.y + h * 0.25, p.z); solid(g, 2, col, top); };
// col(u, v of the top edge, v of the foot, half width, level of the foot): a big rounded rock column
const col = (u, vt, vb, r, yb, { c = BROWN, top = 1, kind = 2, taper = 0.12, dz = 0.9 } = {}) => { const rz = r * dz, H = Math.max(8, (vb - vt - 2 * rz * S * 0.92) / C), p = P(u, vb - rz * S, yb) , o = rr(0, 99), a0 = rr(0, 6);
  const g2 = new T.SphereGeometry(1, 92, 56), w = g2.attributes.position;
  for (let i = 0; i < w.count; i++) { let x = w.getX(i), y = w.getY(i), z = w.getZ(i); const e = 0.36, f = (t) => Math.sign(t) * Math.pow(Math.abs(t), e); const len = Math.hypot(x, z) || 1, ca = x / len, sa = z / len, yy = f(y), rad = Math.pow(len, 0.42); const an = Math.atan2(sa, ca) + a0; const sq = Math.pow(Math.pow(Math.abs(Math.cos(an)), 3.2) + Math.pow(Math.abs(Math.sin(an)), 3.2), -1 / 3.2);
    const t = (yy + 1) / 2; let k = rad * (0.9 * sq) * (1 + taper * (1 - t)) * (1 + 0.1 * vn(ca * 1.6 + o, t * 0.9, sa * 1.6) * (1 - 0.5 * t) + 0.05 * vn(ca * 5 + o, t * 1.6, sa * 5) + 0.018 * vn(ca * 14 + o, t * 7, sa * 14)); x = ca * k * r; z = sa * k * rz; y = t * H + 1.6 * vn(x * 0.08 + o, 1, z * 0.08) * t; w.setXYZ(i, x, y, z); }
  const n = fix(g2); n.translate(p.x, p.y, p.z); solid(n, kind, c, top); return p.y + H; };

/* ── foliage ── */
const leafOn = (p, n, size, c, droop = 0.35) => { const t = new T.Vector3(rr(-1, 1), rr(-1, 0.2) - droop, rr(-1, 1)); t.addScaledVector(n, -t.dot(n)).normalize().addScaledVector(n, 0.45); const nn = n.clone().add(new T.Vector3(rr(-0.35, 0.35), rr(0, 0.5), rr(-0.35, 0.35))); add("leaf", orient(p, t, nn, size * rr(0.75, 1.2), size * rr(0.8, 1.25)), c); };
const lobe = (c, rx, ry, rz, size, hue, sat, lit, dens = 1.5) => { const area = 12.56 * Math.pow((Math.pow(rx * ry, 1.6) + Math.pow(rx * rz, 1.6) + Math.pow(ry * rz, 1.6)) / 3, 1 / 1.6), n = Math.floor((area / (size * size)) * dens * 1.5), o = rr(0, 50);
  const core = new T.SphereGeometry(1, 28, 18); core.scale(rx * 0.86, ry * 0.86, rz * 0.86); core.translate(c.x, c.y, c.z); core.deleteAttribute("uv"); solid(core, 3, hsl(hue, sat, lit * 0.42).toArray());
  for (let i = 0; i < n; i++) { const y = 1 - 1.75 * R(), a = R() * 6.283, s = Math.sqrt(1 - Math.min(1, y * y)); const d = new T.Vector3(Math.cos(a) * s, y, Math.sin(a) * s); if (d.z < -0.55) continue; const bump = 1 + 0.13 * vn(d.x * 3 + o, d.y * 3, d.z * 3), k = bump * rr(0.9, 1.05), p = new T.Vector3(c.x + d.x * rx * k, c.y + d.y * ry * k, c.z + d.z * rz * k), nn = new T.Vector3(d.x / rx, d.y / ry, d.z / rz).normalize(); leafOn(p, nn, size, hsl(hue + rr(-0.018, 0.018) + 0.012 * d.y, sat * rr(0.88, 1.08), lit * rr(0.8, 1.16) * (0.88 + 0.2 * d.y))); } };
const tube = (pts, r0, r1, kind, c, seg = 40, rad = 18, ring = 0) => { const cu = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(cu, seg, 1, rad), q = g.attributes.position, v = new T.Vector3(), ctr = new T.Vector3(); for (let i = 0; i <= seg; i++) { cu.getPointAt(i / seg, ctr); const t = i / seg, r = (r0 + (r1 - r0) * Math.pow(t, 0.7)) * (1 + ring * (((t * seg) / 2) % 1)); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(q, k).sub(ctr).multiplyScalar(r * (1 + 0.12 * vn(j * 0.9, i * 0.25, 5) * (ring ? 0.3 : 1))).add(ctr); q.setXYZ(k, v.x, v.y, v.z); } } g.deleteAttribute("uv"); g.computeVertexNormals(); solid(g, kind, c); return cu; };
// broadleaf tree: foot at (u, v), lobes as [du, dv(up), rx, ry]
const tree = (u, v, lobes, hue = 0.25, lit = 0.33, { trunk = 6, size = 3.1 } = {}) => { const p = G(u, v); const top = Math.max(...lobes.map((l) => l[1])); tube([p.clone().add(new T.Vector3(0, -3, 0)), p.clone().add(new T.Vector3(trunk * 0.4, top * 0.3, 0)), p.clone().add(new T.Vector3(0, (top / C) * 0.8, 0))], trunk * 1.25, trunk * 0.55, 4, [0.3, 0.19, 0.11]);
  lobes.forEach(([du, dv, rx, ry, dz = 0]) => { const c = new T.Vector3(p.x + du, p.y + dv / C, p.z + dz); if (trunk > 3) tube([p.clone().add(new T.Vector3(0, (dv / C) * 0.35, 0)), p.clone().add(new T.Vector3(du * 0.5, (dv / C) * 0.62, dz * 0.5)), c], trunk * 0.5, trunk * 0.2, 4, [0.3, 0.19, 0.11], 14, 10); lobe(c, rx, ry, rx * 0.85, size, hue + rr(-0.01, 0.01), 0.72, lit * rr(0.92, 1.08)); }); };
const bush = (u, v, r, { hue = 0.29, lit = 0.23, size = 2.3, y = null, sat = 0.62, flat = 0.75 } = {}) => { const p = y === null ? G(u, v) : P(u, v, y); const n = r > 12 ? 5 : 3; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rr(0, 1), k = i ? r * 0.42 : 0; lobe(new T.Vector3(p.x + Math.cos(a) * k, p.y + r * (i ? 0.28 : 0.45), p.z + Math.sin(a) * k * 0.8), r * (i ? 0.58 : 0.66), r * flat * (i ? 0.55 : 0.7), r * 0.6, size, hue, sat, lit * rr(0.9, 1.1), 1.3); } };
const frond = (p, a, len, dropK, w, c, lift = 0.55, n = 26) => { const d = new T.Vector3(Math.cos(a), 0, Math.sin(a)), side = new T.Vector3(-d.z, 0, d.x); const at = (t) => p.clone().addScaledVector(d, len * t * (1 - 0.12 * t)).add(new T.Vector3(0, len * (lift * t - dropK * t * t), 0));
  for (let i = 1; i <= n; i++) { const t = i / n, q = at(t), tan = at(t + 0.02).sub(at(t - 0.02)).normalize(), nn = new T.Vector3().crossVectors(side, tan).negate(); if (nn.y < 0) nn.negate(); const L = w * Math.pow(Math.sin(Math.PI * Math.min(0.98, t * 0.86 + 0.12)), 0.75); for (const s of [-1, 1]) { const dir = side.clone().multiplyScalar(s).addScaledVector(tan, 0.55 + 0.5 * t).add(new T.Vector3(0, -0.42, 0)); add("blade", orient(q, dir, nn.clone().addScaledVector(side, s * 0.25), (len / n) * 1.25, L * rr(0.92, 1.06)), c.clone().multiplyScalar(rr(0.85, 1.12))); } }
  tube([at(0), at(0.35), at(0.7), at(1)], len * 0.018, len * 0.006, 3, [0.32, 0.42, 0.1], 14, 6); };
const palm = (u, v, h, len, { lean = 0, hue = 0.268, lit = 0.28, y = null } = {}) => { const p = y === null ? G(u, v) : P(u, v, y), t = p.clone().add(new T.Vector3(lean, h / C, 0)); tube([p.clone().add(new T.Vector3(0, -2, 0)), p.clone().add(new T.Vector3(lean * 0.2, (h / C) * 0.45, 0)), t], len * 0.13, len * 0.075, 4, [0.42, 0.28, 0.16], 44, 18, 0.16); const n = 12; for (let i = 0; i < n; i++) frond(t, (i / n) * 6.283 + rr(-0.15, 0.15), len * rr(0.92, 1.1), rr(0.72, 1.0), len * 0.3, hsl(hue + rr(-0.012, 0.012), 0.78, lit)); for (let i = 0; i < 6; i++) frond(t, i * 1.05 + 0.4, len * 0.72, 0.5, len * 0.24, hsl(hue - 0.01, 0.8, lit * 1.12), 0.95); };
const fern = (u, v, len, { hue = 0.3, lit = 0.27, y = null, sat = 0.6 } = {}) => { const p = y === null ? G(u, v) : P(u, v, y); p.y += 1; for (let i = 0; i < 13; i++) frond(p, (i / 13) * 6.283 + rr(-0.2, 0.2), len * rr(0.8, 1.1), 0.95, len * 0.34, hsl(hue + rr(-0.015, 0.015), sat, lit * rr(0.88, 1.12)), rr(0.8, 1.35), 16); };
const pine = (u, v, h, r, { y = null, snow = 1, hue = 0.4, lit = 0.17 } = {}) => { const p = y === null ? G(u, v) : P(u, v, y), H = h / C; tube([p.clone().add(new T.Vector3(0, -2, 0)), p.clone().add(new T.Vector3(0, H * 0.5, 0)), p.clone().add(new T.Vector3(0, H, 0))], r * 0.16, 0.5, 4, [0.33, 0.2, 0.12], 10, 12); const cone = new T.ConeGeometry(r * 0.62, H * 0.86, 24, 1); cone.translate(p.x, p.y + H * 0.55, p.z); cone.deleteAttribute("uv"); solid(cone, 3, hsl(hue, 0.4, lit * 0.45).toArray());
  const tiers = Math.round(8 + h / 14); for (let k = 0; k < tiers; k++) { const t = k / (tiers - 0.4), Y = p.y + H * (0.13 + 0.85 * t), rad = r * Math.pow(1 - t, 0.85) + 0.8, nb = Math.round(8 + 9 * (1 - t)); for (let b = 0; b < nb; b++) { const a = (b / nb) * 6.283 + k * 0.7 + rr(-0.12, 0.12), d = new T.Vector3(Math.cos(a), 0, Math.sin(a)), L = rad * rr(0.86, 1.1); const at = (s) => new T.Vector3(p.x + d.x * L * s, Y + rad * (0.12 * s - 0.5 * s * s), p.z + d.z * L * s); const side = new T.Vector3(-d.z, 0, d.x);
        for (let i = 2; i <= 9; i++) { const s = i / 9, q = at(s), w = L * 0.36 * (1.12 - s * 0.75); for (const e of [-1, 0, 1]) { const dir = side.clone().multiplyScalar(e).addScaledVector(d, 0.9).add(new T.Vector3(0, -0.45 - 0.2 * R(), 0)); add("needle", orient(q, dir, up, w * 0.36, w), hsl(hue + rr(-0.02, 0.02), 0.42, lit * rr(0.8, 1.25))); } }
        if (snow && R() < 0.86 * snow) { const s = rr(0.55, 0.8), q = at(s); q.y += L * 0.06; const tn = at(s + 0.05).sub(at(s - 0.05)).normalize(); add("blob", orient(q, tn, up, L * 0.17 * rr(0.8, 1.2), L * 0.36 * rr(0.8, 1.15), L * 0.09), new T.Color(0.93, 0.96, 1)); } } }
  if (snow) add("blob", orient(new T.Vector3(p.x, p.y + H * 0.985, p.z), up, d0, r * 0.07, H * 0.035), new T.Color(0.95, 0.97, 1)); };
const d0 = new T.Vector3(0, 0, 1);

/* ── the island ── */
// under the island: tiers of big rounded rocks that narrow to a point
{ const B = [[150,552],[250,612],[350,650],[430,684],[500,706],[560,692],[610,658],[670,628],[720,602]], A = [[150,540],[250,584],[350,592],[440,590],[560,568],[600,604],[720,584]];
  [[1, 20], [0.72, 23], [0.42, 25], [0.14, 24]].forEach(([t, r0], k) => { for (let u = 165 + k * 9; u < 706; u += r0 * 1.35) { const a = lin(A, u), b = lin(B, u), vb = a + (b - a) * t + rr(-3, 3) + 8 * (1 - t), r = r0 * rr(0.85, 1.2) * (0.55 + 0.45 * ss(150, 300, u) * (1 - ss(600, 720, u))); if ((b - a < 8 && k) || (t < 0.2 && u > 585)) continue; col(u, vb - 30 - r * 1.35, vb, r, -58 - 85 * t - 48 * ss(560, 600, u), { c: [0.4, 0.265, 0.18], top: R() < 0.28 && t < 0.9 ? 1 : 0, taper: -0.22 }); } }); }
// cliffs follow the edge of the land: big rounded columns whose grassy tops just peep out from under it
const ledge = (u, v, r, yTop, yFoot, c) => { const rz = r * 0.9, vt = v - 1.32 * rz * S, vb = vt + (yTop - yFoot) * C + 2 * rz * S * 0.92; col(u, vt, vb, r, yFoot, { c }); };
{ const e = spline(edgeV.slice(0, -1), false); let next = 58; for (const q of e) if (q.x >= next && q.x < 318) { const r = rr(18, 25) * (1 - 0.35 * ss(230, 320, q.x)); ledge(q.x, q.y + (q.x < 84 ? -15 : 1), r, rise(q.x) - (q.x < 84 ? 6 : 0.6), LAG - 6, BROWN); next = q.x + r * 1.45; } ledge(28, 232, 27, 58, LAG - 6, BROWN); bush(16, 226, 13, { y: 56 }); bush(36, 222, 14, { y: 56, hue: 0.25 }); bush(28, 214, 15, { y: 56 }); }
{ const q = spline(LAND, true), a = q.findIndex((p) => p.x > 940 && p.y > 240); let d = 0, next = 0, last = q[a]; for (let i = a; i < q.length; i++) { const p = q[i]; if (p.x < 372 && p.y > 540) break; d += Math.hypot(p.x - last.x, (p.y - last.y) / S); last = p; if (d < next) continue; const back = p.x > 940 || p.y < 275, r = rr(17, 26), low = p.x < 590 && p.y > 500; ledge(p.x - (p.x > 840 ? r * 0.35 : 0), p.y + (low ? 2 : 1), r, -0.6 - 8 * ss(500, 600, p.y), back ? SEA : low ? -58 : SEA, p.x > 840 && p.y < 380 ? [0.4, 0.32, 0.26] : BROWN); next = d + r * 1.35; } }
// snow mountain: ice and capped rock, back to front
const ICE = [0.16, 0.55, 0.95], ice = (u, a, b, r, y = 0, o = {}) => col(u, a, b, r, y, { c: ICE, top: 2, kind: 5, ...o }), sn = (u, a, b, r, y = 0, o = {}) => col(u, a, b, r, y, { c: [0.35, 0.34, 0.39], top: 2, ...o });
const spire = (u, vt, vb, r, y = 0) => { const p = P(u, vb - r * S * 0.7, y), H = (vb - vt - r * S * 0.7) / C, n = 7, g = new T.CylinderGeometry(r * 0.78, r, H * 0.62, n, 1).toNonIndexed(); g.translate(0, H * 0.31, 0); const t = new T.ConeGeometry(r * 0.78, H * 0.38, n, 1).toNonIndexed(); t.translate(0, H * 0.81, 0); const k = mergeGeometries([g, t]); k.rotateY(rr(0, 1)); k.rotateZ(rr(-0.05, 0.05)); k.translate(p.x, p.y, p.z); k.deleteAttribute("uv"); k.computeVertexNormals(); solid(k, 5, ICE, 1); };
sn(735,14,80,17); sn(766,17,95,25); sn(716,24,118,33); sn(795,34,118,37); sn(826,72,140,26);
ice(690,36,128,18); ice(642,34,116,17); spire(666,0,126,27); spire(634,76,116,8); spire(655,88,126,8); spire(707,104,142,7); spire(700,112,140,5);
sn(734,82,144,18); sn(852,94,190,33); sn(884,120,215,24); sn(818,118,190,30); sn(790,122,184,22); sn(908,146,240,26); sn(938,186,300,24,-20); 
ice(846,142,262,19,-10); ice(872,140,300,14,-40); ice(858,176,300,13,-40); 
sn(800,196,268,24); ice(766,204,266,18); sn(832,204,268,17); sn(880,208,310,20,-SEA * -1); sn(912,214,322,27,SEA); ice(944,228,318,16,SEA); ice(888,246,324,13,SEA); ice(925,256,326,13,SEA); sn(970,268,312,17,SEA);
spire(734,126,178,9); spire(757,112,180,14); spire(769,150,176,6); spire(724,152,176,5); spire(767,250,292,9); spire(753,268,288,4); spire(783,268,290,5);
[[608,130,24,22],[628,148,12,9],[648,158,11,7],[662,154,12,9],[584,143,12,6],[620,190,8,4],[666,262,14,8],[706,286,21,18],[732,300,11,6],[842,277,9,5],[850,296,20,11],[814,112,14,9,],[840,116,10,6]].forEach(([u, v, r, h]) => rock(u, v, r, h, { top: 2, col: [0.36, 0.34, 0.38] }));
// rocks
[[285,111,16,17],[348,166,10,8],[338,190,12,12],[376,196,19,15],[407,195,10,9],[293,185,12,10],[253,190,11,9],[193,214,12,14],[150,230,13,11],[84,214,16,12],[400,246,12,10],[415,234,15,13],[462,232,13,11],[486,246,12,8],[474,266,11,9],[494,262,8,6],[332,286,18,18],[310,274,12,11],[370,306,12,12],[125,302,15,13],[224,312,20,17],[142,336,15,13],[114,348,15,12],[222,350,19,12],[80,362,12,11],[330,398,7,5],[337,430,12,9],[392,392,13,13],[470,492,19,15],[463,560,18,16],[350,590,10,8],[597,340,17,15],[646,300,13,10],[475,366,10,8],[566,424,8,5],[556,494,16,14],[600,540,10,10]].forEach(([u, v, r, h]) => rock(u, v, r, h));
[[66,374,12,17],[78,377,10,12],[84,442,19,20],[120,491,18,20],[142,504,15,14],[204,556,20,19],[282,596,14,9],[24,296,16,24]].forEach(([u, v, r, h]) => rock(u, v, r, h, { y: LAG }));
[[946,322,18,21],[950,396,19,24],[910,476,12,14],[918,462,10,14],[661,570,21,20],[656,546,22,20],[728,545,20,22],[760,548,13,10],[694,550,14,12],[816,564,17,22],[806,568,10,9],[826,560,9,12]].forEach(([u, v, r, h]) => rock(u, v, r, h, { y: SEA }));
// foam where the sea meets the rocks
const foam = (u, v, r, y) => { const p = P(u, v - r * S * 0.6, y + 0.35), o = rr(0, 90), n = 120, pos = [], ix = []; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, c = Math.cos(a), s = Math.sin(a), k = r * (1.22 + 0.16 * vn(c * 3 + o, s * 3, 1) + 0.09 * vn(c * 11 + o, s * 11, 2)); pos.push(p.x + c * r * 0.7, p.y, p.z + s * r * 0.6, p.x + c * k, p.y, p.z + s * k * 0.95); if (i < n) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); solid(g, 3, [0.78, 0.9, 0.94]); };
[[66,374,13],[78,377,11],[84,442,20],[120,491,19],[142,504,16],[204,556,21],[282,596,13]].forEach(([u, v, r]) => foam(u, v, r, LAG)); [[946,322,19],[950,396,20],[910,476,13],[661,570,22],[656,546,22],[728,545,21],[760,548,14],[694,550,14],[816,564,18]].forEach(([u, v, r]) => foam(u, v, r, SEA));
// jungle, back to front
bush(54, 206, 13, { y: 56, hue: 0.28 }); bush(66, 200, 14, { y: 58, hue: 0.26 }); bush(46, 212, 11, { y: 56, hue: 0.31 });
tree(410,92,[[0,30,28,17],[-16,20,16,12],[18,18,17,11]],0.29,0.25);
tree(286,84,[[-22,14,26,18],[6,20,24,17],[-40,4,20,14]],0.3,0.23);
tree(327,98,[[0,78,42,17],[-32,66,24,13],[34,64,24,13],[-40,42,26,12,6],[44,40,30,14,6],[-4,88,26,11]],0.262,0.27,{trunk:12,size:3.2});
tree(450,100,[[-12,18,26,13],[14,8,22,12]],0.258,0.27);
tree(482,142,[[-18,34,30,15],[8,30,26,14],[-4,46,20,11]],0.285,0.23);
tree(150,112,[[-4,26,30,15],[20,20,20,11],[-20,14,18,10]],0.258,0.27);
tree(188,152,[[-6,38,34,16],[20,26,24,14],[28,12,17,12],[-22,24,20,12]],0.262,0.26,{trunk:7});
tree(116,156,[[-8,24,26,17],[14,20,18,12]],0.32,0.22);
tree(84,182,[[-6,42,22,12],[-14,24,24,14],[8,28,20,12]],0.268,0.25);
palm(202,98,36,26); palm(381,146,48,33,{lean:4}); palm(165,166,36,24); palm(128,176,24,20,{lit:0.3}); palm(122,214,26,21,{hue:0.2,lit:0.3}); palm(334,132,16,18,{hue:0.21});
[[312,112,13],[418,140,14],[445,150,13],[395,160,13],[155,176,19],[166,200,18],[232,178,16],[150,262,19],[214,250,20],[345,298,16]].forEach(([u,v,l]) => fern(u,v,l,{hue:0.36,lit:0.24}));
fern(180,240,21,{hue:0.23,lit:0.32}); fern(430,164,14,{hue:0.99,lit:0.3,sat:0.75}); fern(200,276,12);
[[120,222,24,0.3],[256,160,20,0.29],[280,162,16,0.27],[240,155,16,0.36],[200,182,20,0.37],[370,166,18,0.28],[360,216,20,0.29],[380,222,18,0.27],[328,218,13,0.33],[38,212,14,0.27],[60,192,18,0.26],[352,160,12,0.3],[446,190,16,0.28],[480,190,17,0.26],[492,170,14,0.28],[366,274,17,0.3],[395,290,18,0.31],[330,100,12,0.33],[440,264,18,0.29],[468,240,12,0.2],[290,250,14,0.32],[262,252,12,0.32],[320,252,11,0.32],[105,250,12,0.29],[236,262,11,0.3],[78,240,12,0.27]].forEach(([u,v,r,h]) => bush(u,v,r,{hue:h}));
tree(238,96,[[-6,20,24,14],[14,14,18,12]],0.31,0.2); tree(370,96,[[0,26,26,15],[-16,16,18,12]],0.3,0.2); tree(70,150,[[0,22,24,14],[16,14,16,11]],0.3,0.21); tree(150,150,[[0,22,24,14],[-18,14,18,12]],0.31,0.2); tree(224,132,[[0,20,22,13],[-14,12,16,10]],0.3,0.21); tree(46,206,[[0,20,20,13],[-8,10,16,11]],0.29,0.22);
{ const near = (l, u, v, d) => l.some(([a, b, x = 0, y = 0]) => Math.hypot((u - a) / (x + d), (v - b) / (y + d * 0.7)) < 1); let n = 0; for (let i = 0; i < 4000 && n < 120; i++) { const u = rr(40, 492), v = rr(92, 262); if (v < 92 + Math.abs(u - 270) * 0.3 || (u > 300 && v > 225)) continue; const p = G(u, v), w = p.z * S; if (isLand(u, w)[0] < 0.5 || isLand(u, w + 8)[0] < 0.5 || M1(u, w)[1] > 0.1 || M1(u, w)[2] > 0.1 || M1(u, w)[0] > 0.1 || near([[262, 219, 46, 24]], u, v, 13)) continue; let wet = 0; for (const [a, b] of [[0, 0], [11, 0], [-11, 0], [0, 9], [0, -9]]) wet = Math.max(wet, RV(u + a, w + b)[0]); if (wet > 0.1) continue; n++; const k = R(); if (k < 0.3) fern(u, v, rr(10, 16), { hue: rr(0.27, 0.39), lit: rr(0.17, 0.25) }); else bush(u, v, rr(9, 16), { hue: rr(0.26, 0.36), lit: rr(0.17, 0.26) }); } }
// coast
palm(160,345,58,27); palm(270,325,54,27,{lit:0.35}); palm(306,308,20,20); palm(200,335,24,17); palm(246,342,32,17); palm(410,342,30,26,{hue:0.23}); palm(374,434,68,34,{lean:2}); palm(420,462,46,33,{lean:26});
[[90,335,20,0.26],[118,318,15,0.28],[76,346,12,0.27],[180,344,14,0.27],[156,366,22,0.29],[288,330,15,0.22],[326,334,13,0.29],[386,440,24,0.3],[362,442,16,0.29],[410,436,14,0.29],[424,462,17,0.29],[472,438,22,0.29],[448,432,12,0.29],[368,390,14,0.29],[395,398,11,0.3],[494,470,16,0.29],[490,504,15,0.29],[484,540,17,0.27],[368,574,16,0.28],[414,582,13,0.3],[440,576,13,0.29],[486,556,11,0.3],[235,368,9,0.26]].forEach(([u,v,r,h]) => bush(u,v,r,{hue:h}));
[[372,440,10],[475,436,11],[148,360,11],[248,344,10],[585,508,13],[538,612,9]].forEach(([u,v,l]) => fern(u,v,l,{hue:0.03,lit:0.36,sat:0.75,y:v>600?-30:null}));
// meadow
[[530,268,14,0.27],[586,314,16,0.29],[570,332,14,0.36],[618,334,8,0.3],[768,344,11,0.28],[526,394,16,0.29],[663,358,15,0.28],[545,456,24,0.3],[565,470,22,0.31],[570,440,20,0.3],[528,440,15,0.31],[620,484,12,0.28],[728,478,12,0.29],[668,448,14,0.38],[655,474,12,0.36],[695,440,12,0.38],[868,352,12,0.28],[858,402,18,0.28],[894,436,18,0.27],[620,300,10,0.36],[710,514,12,0.3],[620,548,14,0.27],[505,470,13,0.24]].forEach(([u,v,r,h]) => bush(u,v,r,{hue:h}));
palm(520,498,18,16,{hue:0.2}); bush(797,440,14,{hue:0.01,lit:0.36,sat:0.7}); bush(786,430,13,{hue:0.36}); 
[[712,446,54,17],[735,390,42,16],[710,384,34,11],[722,436,22,8]].forEach(([u,v,h,r]) => pine(u,v,h,r,{snow:0,hue:0.36,lit:0.2}));
// snow pines
pine(531,156,82,22); pine(552,172,84,23); pine(582,110,64,18); pine(615,94,74,21); pine(589,198,60,19); pine(640,146,36,14); pine(679,156,24,10); pine(713,178,20,9); pine(606,230,28,12); pine(739,240,18,10); pine(790,206,66,21,{y:0}); pine(810,274,68,22,{y:8}); pine(900,238,64,22,{y:96}); pine(920,204,26,10,{y:106}); pine(935,218,20,9,{y:90}); pine(821,92,34,14,{y:80}); pine(822,398,1,1,{snow:0});
// corals
const coral = (u, v, r, c, n = 70) => { const p = P(u, v, LAG - 1); for (let i = 0; i < n * 2.2; i++) { const a = R() * 6.283, t = Math.pow(R(), 0.6), d = new T.Vector3(Math.cos(a) * t, rr(0.5, 1) * (1.15 - t * 0.7), Math.sin(a) * t); add("finger", orient(p.clone().add(new T.Vector3(d.x * r * 0.35, 0, d.z * r * 0.35)), d, new T.Vector3(0.1, 0.2, 1), r * 0.055, r * rr(0.55, 0.85) * d.length()), new T.Color(...c).multiplyScalar(rr(0.8, 1.2))); } };
coral(162,434,17,[0.62,0.36,0.78]); coral(246,512,25,[0.93,0.5,0.42],110); coral(185,516,15,[0.68,0.36,0.72]); coral(284,545,12,[0.75,0.45,0.72]); coral(258,554,9,[0.6,0.35,0.78]); coral(160,472,16,[0.7,0.66,0.3]); coral(212,438,13,[0.4,0.55,0.66]); coral(190,452,11,[0.6,0.5,0.7]); coral(332,524,24,[0.3,0.62,0.55],110); coral(350,540,13,[0.5,0.66,0.45]); coral(326,554,11,[0.45,0.6,0.42]); coral(208,490,14,[0.25,0.6,0.55]); coral(102,410,15,[0.4,0.6,0.42]);
// plaza ring and clearing stones
for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; if (i % 2) bush(PLAZA[0] + Math.cos(a) * 26, PLAZA[1] + Math.sin(a) * 26 * S, 4.6, { hue: rr(0.24, 0.32), lit: 0.3, size: 1.5 }); else rock(PLAZA[0] + Math.cos(a) * 26, PLAZA[1] + Math.sin(a) * 26 * S + 2, 3.4, 3); }
bush(494, 300, 7, { hue: 0.33, size: 1.7 });
CLEAR.forEach(([u, v, x, y], k) => { for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.283 + rr(-0.03, 0.03), U = u + Math.cos(a) * (x + 1.5), V = v + Math.sin(a) * (y + 1); if (R() < 0.25) continue; const p = G(U, V); if (k === 1 || k === 3) add("pebble", orient(p, up, d0, rr(1, 1.9), rr(0.8, 1.4)), new T.Color(0.8, 0.74, 0.64).multiplyScalar(rr(0.7, 1.05))); else for (let j = 0; j < 3; j++) add("flower", orient(p.clone().add(new T.Vector3(rr(-3, 3), 2.4, rr(-3, 3))), up, d0, 0.95, 0.95), new T.Color(1, 1, k ? 0.96 : 0.75)); } });

// lighthouse
{ const p = G(823, 420), L = (pts, kind, c, x = 0) => { const g = new T.LatheGeometry(pts.map((q) => new T.Vector2(q[0], q[1])), 96); g.deleteAttribute("uv"); g.translate(p.x, p.y, p.z); solid(g, kind, c, x); };
  const white = [0.86, 0.84, 0.8], blk = [0.05, 0.05, 0.055], red = [0.5, 0.022, 0.018];
  L([[31,-3],[31,4],[29.5,5.5],[28.6,6],[26,30],[23.6,58],[22,84],[22.4,86],[24,89],[25,90]], 6, white);
  L([[25,90],[30,92],[30.5,93],[30.5,96],[0,96]], 7, blk); L([[18.5,96],[18.5,102],[17,103]], 7, red);
  L([[15.4,103],[15.4,124]], 8, [1, 0.72, 0.32]); L([[17,124],[21,125],[21.5,127],[20,131],[16.5,137],[11,142],[5,145],[3.6,147],[3.6,150],[5,152],[3.6,155],[1.6,157],[1,166],[0.2,172]], 7, red);
  const cyl = (r, h, x, y, z, c, kind = 7, seg = 10) => { const g = new T.CylinderGeometry(r, r, h, seg); g.translate(p.x + x, p.y + y, p.z + z); g.deleteAttribute("uv"); solid(g, kind, c); };
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; cyl(0.7, 22, Math.cos(a) * 16, 113.5, Math.sin(a) * 16, red); } for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; cyl(0.45, 12, Math.cos(a) * 29.6, 102, Math.sin(a) * 29.6, blk); }
  for (const y of [99, 103.5, 108]) { const g = new T.TorusGeometry(29.6, 0.55, 8, 90); g.rotateX(Math.PI / 2); g.translate(p.x, p.y + y, p.z); g.deleteAttribute("uv"); solid(g, 7, blk); } { const g = new T.TorusGeometry(16, 0.7, 8, 60); g.rotateX(Math.PI / 2); g.translate(p.x, p.y + 113, p.z); g.deleteAttribute("uv"); solid(g, 7, red); }
  const win = (a, y, r) => { const g = new T.BoxGeometry(6.4, 12, 2.4, 1, 1, 1), f = new T.BoxGeometry(8.6, 14.4, 1.8); g.translate(0, 0, 0.6); for (const [q, k, c] of [[f, 6, [0.5, 0.46, 0.42]], [g, 7, [0.07, 0.09, 0.12]]]) { q.translate(0, 0, r); q.rotateY(a); q.translate(p.x, p.y + y, p.z); q.deleteAttribute("uv"); solid(q, k, c); } }; win(0.42, 32, 26.2); win(0.36, 70, 23.4);
  // cottage
  const h = G(764, 424), rot = -0.5, put = (g, k, c, x = 0) => { g.rotateY(rot); g.translate(h.x, h.y, h.z); g.deleteAttribute("uv"); solid(g, k, c, x); };
  const sh = new T.Shape([[-15,-2],[15,-2],[15,23],[0,37],[-15,23]].map((q) => new T.Vector2(...q))); const bd = new T.ExtrudeGeometry(sh, { depth: 40, bevelEnabled: false }); bd.translate(0, 0, -20); bd.rotateY(Math.PI / 2); put(bd, 6, white);
  for (const s of [-1, 1]) for (let r = 0; r < 7; r++) for (let i = 0; i < 12; i++) { const g = new T.BoxGeometry(3.9, 0.9, 4.2); g.rotateX(s * 0.75); const t = (r + 0.5) / 7; g.translate(-22.6 + i * 4.1 + (r % 2) * 0.9, 39.2 - t * 19.5 + rr(-0.12, 0.12), s * (t * 20.4)); put(g, 3, [0.4 * rr(0.82, 1.12), 0.02, 0.016]); }
  { const g = new T.CylinderGeometry(1.1, 1.1, 50, 10); g.rotateZ(Math.PI / 2); g.translate(0, 39.8, 0); put(g, 7, [0.28, 0.014, 0.012]); }
  for (const [x, y, z, w, d, c] of [[-6, 11, 15.2, 6.4, 1, [0.07, 0.09, 0.12]], [-6, 11, 15, 8.6, 0.9, [0.45, 0.36, 0.3]]]) { const g = new T.BoxGeometry(w, w * 1.15, d); g.translate(x, y, z); put(g, 7, c); } { const g = new T.BoxGeometry(1, 16, 9); g.translate(20.2, 6, 1); put(g, 7, [0.32, 0.19, 0.11]); const c = new T.CylinderGeometry(1.8, 1.8, 0.8, 24); c.rotateZ(Math.PI / 2); c.translate(20.3, 26, 0); put(c, 7, [0.07, 0.09, 0.12]); } }
// fences
const wood = () => [0.36 * rr(0.8, 1.15), 0.22 * rr(0.85, 1.1), 0.12]; const post = (p, h, r) => { const g = new T.CylinderGeometry(r, r * 1.08, h, 12); g.translate(p.x, p.y + h / 2 - 1, p.z); g.deleteAttribute("uv"); solid(g, 9, wood()); };
[[[729,443],[752,460],[780,466],[815,460]],[[838,461],[842,449],[862,442],[869,424],[866,410],[850,401]],[[764,386],[776,381],[792,380]]].forEach((l) => { const c = new T.CatmullRomCurve3(l.map((q) => G(...q))), n = Math.round(c.getLength() / 11); let prev; for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); post(p, 13, 1.15); if (prev) for (const y of [5, 9.5]) tube([prev.clone().add(new T.Vector3(0, y, 0)), prev.clone().lerp(p, 0.5).add(new T.Vector3(0, y - 0.5, 0)), p.clone().add(new T.Vector3(0, y, 0))], 0.75, 0.7, 9, wood(), 6, 8); prev = p; } });
// pier
{ const a = P(828, 468, -4), b = P(912, 514, -14), d = b.clone().sub(a), len = d.length(), dir = d.clone().normalize(), side = new T.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(-1), n = Math.round(len / 4.3); for (let i = 0; i < n; i++) { const g = new T.BoxGeometry(27 * rr(0.95, 1.04), 1.7, 3.9), p = a.clone().addScaledVector(dir, (i + 0.5) * 4.3); g.applyMatrix4(new T.Matrix4().makeBasis(side, new T.Vector3().crossVectors(dir, side).normalize(), dir).setPosition(p)); g.deleteAttribute("uv"); solid(g, 9, [0.5 * rr(0.78, 1.12), 0.29 * rr(0.8, 1.1), 0.155]); }
  for (const s of [-1, 1]) { const o = side.clone().multiplyScalar(s * 12); tube([a.clone().add(o).add(new T.Vector3(0, -2.4, 0)), a.clone().lerp(b, 0.5).add(o).add(new T.Vector3(0, -2.4, 0)), b.clone().add(o).add(new T.Vector3(0, -2.4, 0))], 1.6, 1.6, 9, [0.3, 0.18, 0.1], 8, 8); let q0; for (const t of [0.02, 0.35, 0.68, 0.98]) { const p = a.clone().lerp(b, t).add(side.clone().multiplyScalar(s * 14)); const top = p.y + 8, g = new T.CylinderGeometry(2, 2.3, top - SEA + 8, 16); g.translate(p.x, (top + SEA - 8) / 2, p.z); g.deleteAttribute("uv"); solid(g, 9, wood()); const k = new T.CylinderGeometry(2.4, 2.4, 1.4, 16); k.translate(p.x, top, p.z); k.deleteAttribute("uv"); solid(k, 9, [0.5, 0.34, 0.16]); const lo = new T.Vector3(p.x, SEA + 5, p.z), hi = new T.Vector3(p.x, p.y - 4, p.z); if (q0) { tube([q0[0], q0[0].clone().lerp(hi, 0.5), hi], 0.9, 0.9, 9, wood(), 4, 8); tube([q0[1], q0[1].clone().lerp(lo, 0.5), lo], 0.9, 0.9, 9, wood(), 4, 8); } q0 = [lo, hi]; } } }
// waterfall
{ const pts = [[0,1,-14],[0,2,2],[0,-1,15],[0,-13,24],[0,-34,27],[0,-54,28],[0,-72,29]], top = P(56, 246, 60), c = new T.CatmullRomCurve3(pts.map((q) => top.clone().add(new T.Vector3(q[0], q[1], q[2])))), g = new T.PlaneGeometry(1, 1, 60, 120), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const s = q.getX(i), t = 0.5 - q.getY(i), p = c.getPointAt(clamp(t)); q.setXYZ(i, p.x + s * (34 - 4 * t) + 2, p.y, p.z + 1.1 * vn(s * 9, t * 1.2, 4) - s * s * 10); } g.computeVertexNormals(); solid(g, 10); for (const [k, y] of [[27, 0], [20, 0.5], [14, 1], [9, 1.5], [5, 2]]) foam(56, (top.z + 27) * S - LAG * C + k * S * 0.6, k, LAG + y); }
// grass
{ let n = 0; const col1 = new T.Color(); for (let i = 0; i < 900000 && n < 330000; i++) { const u = R() * 1000, w = W0 + R() * WH; if (isLand(u, w)[0] < 0.5) continue; const m = M1(u, w), r = RV(u, w)[0]; if (m[0] > 0.45 || m[1] > 0.4 || m[2] > 0.5 || r > 0.35 || Math.abs(w - lin(edgeV, u) - rise(u) * C) < 2.5) continue; if (base(u, w) < 4 && SH(u, w)[0] > 0.5) continue; const patch = vn(u * 0.02, w * 0.03, 20); const h = (2.3 + 1.5 * vn(u * 0.06, w * 0.09, 30)) * rr(0.7, 1.3); const a = R() * 6.283, lean = new T.Vector3(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45); col1.setHSL(0.258 + 0.02 * patch + rr(-0.012, 0.012), 0.76, (0.245 + 0.05 * patch) * rr(0.86, 1.14)); add("grass", orient(new T.Vector3(u, height(u, w) - 0.2, w / S), lean, new T.Vector3(Math.sin(a), 0.5, Math.abs(Math.cos(a)) + 0.4), 0.52, Math.max(1.1, h)), col1.clone()); n++; } }

export { landT, inst, solids, m1, rivB, lagW, W0, WH, PLAZA, LAG, SEA, clamp };
