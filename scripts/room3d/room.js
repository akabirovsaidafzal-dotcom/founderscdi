// The room behind the laptop on the landing page. Units are centimetres; the laptop's front edge stands at (0, 0, 0).
// Many passes, each lit by one shadowed light (sun through a window, a patch of sky, or a point of the lamp), averaged.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const q = new URLSearchParams(location.search), W = +(q.get("w") || 1200), tall = q.get("tall") === "1", night = q.get("night") === "1", N = +(q.get("n") || 40);
const VW = tall ? 58 : 98, ASP = tall ? 0.6 : 1.6, F = tall ? 0.1 : 0.16, D = 130, EYE = 23, H = Math.round(W / ASP), VH = VW / ASP;
let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), rr = (a, b) => a + (b - a) * R();
const parts = []; const add = (g, kind, c, x = 0, y = 0, z = 0) => { g.translate(x, y, z); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); for (const a of Object.keys(g.attributes)) if (a !== "position" && a !== "normal") g.deleteAttribute(a); g.setAttribute("aCol", new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => c[i % 3]), 3)); parts.push({ g, kind }); };
const box = (w, h, d, r = 0.5) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
const WALL = [0.86, 0.85, 0.835], WOOD = [0.66, 0.55, 0.43], WHITE = [0.84, 0.83, 0.81], BLACK = [0.035, 0.035, 0.038], RED = [0.62, 0.02, 0.018], ZW = -150;
add(new T.PlaneGeometry(900, 600), 0, WALL, 0, 100, ZW);
add(new T.PlaneGeometry(900, 500).rotateX(-Math.PI / 2), 1, WOOD, 0, -74, 0);
add(box(900, 9, 1.6), 0, WHITE, 0, -69.5, ZW + 0.9);
add(box(420, 4.4, 88, 0.9), 1, [0.72, 0.6, 0.46], 0, -2.2, -14);
// bookshelf
{ const w = tall ? 46 : 62, x0 = tall ? -58 : -101, d = 27, top = tall ? 24 : 38, t = 2.2, z = ZW + d / 2 + 0.5, bays = 4, bh = (top + 72) / bays;
  for (const x of [x0, x0 + w]) add(box(t, top + 74, d, 0.3), 1, WOOD, x, (top - 74) / 2, z); for (let i = 0; i <= bays; i++) add(box(w, t, d, 0.3), 1, WOOD, x0 + w / 2, -73 + i * bh, z); add(box(w, top + 74, 0.8, 0.1), 1, WOOD.map((v) => v * 0.92), x0 + w / 2, (top - 74) / 2, ZW + 0.9);
  const pal = [[0.8, 0.79, 0.76], [0.84, 0.82, 0.78], [0.5, 0.49, 0.47], [0.1, 0.1, 0.105], [0.7, 0.68, 0.64], RED, [0.28, 0.28, 0.285]];
  for (let i = 0; i < bays; i++) { const y = -73 + i * bh + t / 2; let x = x0 + t / 2 + 1; const end = x0 + w - t / 2 - 1, gapAt = rr(0.55, 0.75), kind = i % 3; while (x < end - 2) { if ((x - x0) / w > gapAt) break; const bw = rr(1.9, 4.6), h = Math.min(bh - 5, rr(17, 26)), dp = rr(15, 20), c = pal[Math.floor(R() * pal.length)]; if (x + bw > end) break; const k = (v) => c.map((q) => q * v); add(box(bw, h, dp, 0.35), 2, k(rr(0.9, 1.05)), x + bw / 2, y + h / 2, z + 3); if (R() < 0.5) add(box(bw * 0.7, 0.6, 0.12, 0.05), 0, c[0] > 0.45 && c[1] > 0.3 ? [0.2, 0.2, 0.2] : [0.85, 0.83, 0.78], x + bw / 2, y + h * 0.82, z + 3 + dp / 2); x += bw + 0.12; }
    const cx = (x + end) / 2 + 1; if (kind === 0) { let yy = y; for (let j = 0; j < 3; j++) { const h = rr(2.4, 3.6), bw = Math.min(end - x - 2, rr(15, 19)); if (bw < 6) break; const g = box(bw, h, 15, 0.3); g.rotateY(rr(-0.08, 0.08)); add(g, 2, pal[[5, 1, 3][j]], cx, yy + h / 2, z + 2); yy += h; } }
    else if (kind === 1) { const pr = [[0, 0], [4.2, 0], [5.6, 3], [5.8, 7], [4.2, 11], [2, 14], [1.7, 17], [2.3, 18.5], [1.9, 18.5], [1.3, 17]]; add(new T.LatheGeometry(new T.CatmullRomCurve3(pr.map((p) => new T.Vector3(p[0], p[1], 0))).getPoints(60).map((p) => new T.Vector2(Math.max(0, p.x), p.y)), 72), 4, [0.86, 0.85, 0.83], cx, y, z + 2); }
    else { const s = new T.SphereGeometry(5.6, 56, 40); add(s, 4, [0.8, 0.79, 0.77], cx, y + 5.6, z + 2); } } }
// floor lamp
const LX = tall ? 38 : 69, LY = tall ? 20 : 29, LZ = ZW + 34;
add(new T.CylinderGeometry(14, 14.6, 1.8, 72), 6, BLACK, LX, -73, LZ); add(new T.CylinderGeometry(0.75, 0.75, LY + 76, 24), 6, BLACK, LX, (LY - 72) / 2 + 2, LZ);
{ const s = new T.LatheGeometry([[16.6, 0], [11.6, 22], [11.35, 22], [16.35, 0], [16.6, 0]].map((p) => new T.Vector2(...p)), 96); add(s, 3, [0.9, 0.86, 0.79], LX, LY - 9, LZ); add(new T.SphereGeometry(3.1, 24, 18), 5, [1, 0.9, 0.75], LX, LY + 2, LZ); }

const r = new T.WebGLRenderer({ alpha: false, preserveDrawingBuffer: true }); r.setSize(W, H, false); document.body.appendChild(r.domElement); r.autoClear = false;
const cam = new T.PerspectiveCamera(); cam.position.set(0, EYE, D); cam.updateMatrixWorld(); const SM = 4096;
const frame = (jx, jy) => { const n = 10 / D, px = VW / W, l = -VW / 2 + jx * px, b = -F * VH - EYE + jy * px; cam.projectionMatrix.makePerspective(l * n, (l + VW) * n, (b + VH) * n, b * n, 10, 900); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
const srt = new T.WebGLRenderTarget(SM, SM, { depthTexture: new T.DepthTexture(SM, SM, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter });
const U = { sm: { value: srt.depthTexture }, lm: { value: new T.Matrix4() }, L: { value: new T.Vector3() }, lp: { value: new T.Vector3() }, lc: { value: new T.Color() }, amb: { value: new T.Color() }, pt: { value: 0 }, em: { value: 0 }, eye: { value: cam.position } };
const vs = `attribute vec3 aCol;varying vec3 P,N,K;void main(){P=position;N=normal;K=aCol;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const fs = `varying vec3 P,N,K;uniform highp sampler2D sm;uniform mat4 lm;uniform vec3 L,lp,lc,amb,eye;uniform float pt,em;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 n=normalize(N),v=normalize(eye-P);if(dot(n,v)<0.)n=-n;vec3 c=K;float gl=0.,sh=40.;
#if KIND==0
 c*=.97+.06*fb(P*.35);
#elif KIND==1
 vec3 q=P.y<-60.?P.zyx:P;float g=fb(vec3(q.x*.035,q.y*.9,q.z*.75)),k=fb(vec3(q.x*.12,q.y*3.,q.z*3.4));c*=.8+.28*g+.12*k;c=mix(c,c*vec3(.86,.8,.74),smoothstep(.56,.68,g)*.5);gl=.12;sh=24.;
#elif KIND==2
 c*=.93+.12*fb(P*vec3(3.,.6,3.));gl=.06;
#elif KIND==4||KIND==6
 gl=.35;sh=70.;
#endif
 vec3 l=L;float at=1.;if(pt>.5){vec3 d=lp-P;float D=length(d);l=d/D;at=5200./(D*D+900.);float y=abs(l.y);at*=mix(.16,1.,smoothstep(.42,.74,y));}
 float nl=max(dot(n,l),0.);vec4 s=lm*vec4(P+n*.45,1.);vec3 t=s.xyz/s.w*.5+.5;float vis=1.;if(s.w>0.&&t.x>0.&&t.y>0.&&t.x<1.&&t.y<1.)vis=step(t.z-(pt>.5?.00006:.0004),texture2D(sm,t.xy).r);
 vec3 o=c*(lc*nl*vis*at+amb*(.75+.25*n.y));o+=lc*vis*at*gl*pow(max(dot(n,normalize(l+v)),0.),sh)*nl;
#if KIND==3
 float gy=smoothstep(26.,0.,abs(P.y-lp.y));o=o*.8+K*em*vec3(1.,.8,.55)*(.55+.75*gy)+K*(1.-em)*amb*.5;
#elif KIND==5
 o=K*(.5+em*5.)*amb*0.+K*em*3.;
#endif
 gl_FragColor=vec4(o,1.);}`;
const scene = new T.Scene(), dep = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide }), sky = new T.Scene();
for (const k of [0, 1, 2, 3, 4, 5, 6]) { const l = parts.filter((p) => p.kind === k); if (!l.length) continue; const m = new T.Mesh(mergeGeometries(l.map((p) => p.g)), new T.ShaderMaterial({ vertexShader: vs, fragmentShader: `#define KIND ${k}\n` + fs, uniforms: U, side: T.DoubleSide })); m.frustumCulled = false; m.userData.lamp = k === 3 || k === 5 || k === 6; scene.add(m); }
// the window: only the sun sees it
const SUN = new T.Vector3(-0.62, 0.42, 0.66).normalize(), gobo = new T.Group(); { const c = new T.Vector3(tall ? 6 : 34, tall ? 66 : 44, ZW).addScaledVector(SUN, 230), m = new T.MeshBasicMaterial({ side: T.DoubleSide }), bar = (x, y, w, h) => { const b = new T.Mesh(new T.PlaneGeometry(w, h), m); b.position.set(x, y, 0); gobo.add(b); }; const w = tall ? 60 : 92, h = tall ? 92 : 84; bar(-300 - w / 2, 0, 600, 1400); bar(300 + w / 2, 0, 600, 1400); bar(0, 350 + h / 2, w, 700); bar(0, -350 - h / 2, w, 700); bar(0, 0, 3.4, h); bar(0, h * 0.12, w, 3.4); gobo.position.copy(c); gobo.lookAt(c.clone().add(SUN)); gobo.visible = false; scene.add(gobo); }
const rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }), acc = new T.WebGLRenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); const gl = r.getContext(); gl.getExtension("EXT_float_blend"); gl.getExtension("EXT_color_buffer_float");
const fsq = (f, u, o = {}) => { const s = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; s.add(m); return s; }, fc = new T.Camera();
const addS = fsq("varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}", { t: { value: rt.texture } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
const out = fsq(`varying vec2 v;uniform sampler2D t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 x=texture2D(t,v).rgb;x=x*(1.+x*.12)/(1.+x*.32);x=pow(clamp(x,0.,1.),vec3(1./2.2));gl_FragColor=vec4(x+(h(gl_FragCoord.xy)-.5)/255.,1.);}`, { t: { value: acc.texture } });
const hal = (i, b) => { let f = 1, x = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; x += f * (i % b); } return x; };
r.setClearColor(0, 1); r.setRenderTarget(acc); r.setClearColor(0, 0); r.clear();
const oc = new T.OrthographicCamera(-330, 330, 330, -330, 1, 1400), pc = new T.PerspectiveCamera(150, 1, 2, 900), lampMeshes = scene.children.filter((m) => m.userData.lamp);
const NA = Math.round(N * 0.35), NB = N - NA; let n = 0;
const pass = (main, i) => { const a = hal(i + 1, 2), b = hal(i + 1, 3); let lcam = oc; U.pt.value = 0; const k = main ? NA : NB; U.em.value = (night ? 1.25 : 0.12) / N; gobo.visible = false;
  if (main && !night) { const t = new T.Vector3(1, 0, 0.9).normalize(), u = new T.Vector3().crossVectors(SUN, t), rad = 0.045 * Math.sqrt(a); U.L.value.copy(SUN).addScaledVector(t, rad * Math.cos(b * 6.283)).addScaledVector(u, rad * Math.sin(b * 6.283)).normalize(); U.lc.value.setRGB(0.62, 0.55, 0.45).multiplyScalar(1 / k); U.amb.value.setRGB(0, 0, 0); gobo.visible = true; }
  else if (main) { U.pt.value = 1; const an = b * 6.283, ph = Math.acos(1 - 2 * a); U.lp.value.set(LX + 4 * Math.sin(ph) * Math.cos(an), LY + 2 + 4 * Math.cos(ph), LZ + 4 * Math.sin(ph) * Math.sin(an)); U.lc.value.setRGB(1.35, 0.92, 0.56).multiplyScalar(1 / k); U.amb.value.setRGB(0, 0, 0); lcam = pc; }
  else { const z = Math.sqrt(1 - a * 0.96), s = Math.sqrt(a * 0.96), d = new T.Vector3(s * Math.cos(b * 6.283), z * 0.75, s * Math.sin(b * 6.283) * 0.8 + 0.62).normalize(); if (d.z < 0.08) d.z = 0.08; U.L.value.copy(d.normalize()); (night ? U.lc.value.setRGB(0.055, 0.056, 0.062) : U.lc.value.setRGB(1.12, 1.12, 1.13)).multiplyScalar(1 / k); (night ? U.amb.value.setRGB(0.022, 0.018, 0.015) : U.amb.value.setRGB(0.34, 0.33, 0.315)).multiplyScalar(1 / k); }
  if (lcam === oc) { const c = new T.Vector3(0, 0, -60); oc.position.copy(c).addScaledVector(U.L.value, 600); oc.up.set(0, 1, 0.01); oc.lookAt(c); } else { pc.position.copy(U.lp.value); pc.lookAt(LX - 40, -74, LZ + 60); } lcam.updateMatrixWorld(); lcam.updateProjectionMatrix(); U.lm.value.multiplyMatrices(lcam.projectionMatrix, lcam.matrixWorldInverse);
  lampMeshes.forEach((m) => (m.visible = lcam === oc)); scene.overrideMaterial = dep; r.setRenderTarget(srt); r.clear(); r.render(scene, lcam); scene.overrideMaterial = null; gobo.visible = false; lampMeshes.forEach((m) => (m.visible = true));
  frame(hal(n + 1, 2) - 0.5, hal(n + 1, 3) - 0.5); r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const upd = cam.updateMatrixWorld; cam.updateMatrixWorld = () => {}; r.render(scene, cam); cam.updateMatrixWorld = upd; r.setRenderTarget(acc); r.render(addS, fc); gl.finish(); n++; };
window.__info = { parts: parts.length };
(async () => { try { for (let i = 0; i < N; i++) { pass(i < NA, i < NA ? i : i - NA); await new Promise((z) => setTimeout(z, 0)); } r.setRenderTarget(null); r.render(out, fc); window.__done = true; } catch (e) { window.__err = String(e.stack); } })();
