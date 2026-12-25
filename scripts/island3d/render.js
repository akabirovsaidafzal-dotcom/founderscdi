// Offline renderer: many passes, each lit by one shadowed light (a soft sun or a random patch of sky), averaged.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { landT, inst, solids, m1, rivB, lagW, W0, WH, PLAZA, LAG, SEA, S, C } from "./scene.js";
const q = new URLSearchParams(location.search), W = +(q.get("w") || 1600), H = Math.round((W * 707) / 1000), NS = +(q.get("sun") || 16), NK = +(q.get("sky") || 32), box = (q.get("box") || "0,0,1000,707").split(",").map(Number);
const r = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); r.setSize(W, H, false); document.body.appendChild(r.domElement); r.autoClear = false;
const tex = (c) => { const t = new T.CanvasTexture(c.canvas); t.flipY = false; t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearFilter; t.generateMipmaps = false; return t; };
const cam = new T.OrthographicCamera(0, 1000, 0, -707, 1, 5000);
// v = z·S − y·C on screen: look along (0, −S, −C)
const place = () => { cam.position.set(0, S * 2500, C * 2500); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); };
place(); cam.left = box[0]; cam.right = box[2]; cam.top = -box[1]; cam.bottom = -box[3]; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
const lc = new T.OrthographicCamera(-760, 760, 760, -760, 1, 4000), SM = 4096;
const srt = new T.WebGLRenderTarget(SM, SM, { depthTexture: new T.DepthTexture(SM, SM, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter });
const U = { mask: { value: tex(m1) }, riv: { value: tex(rivB) }, lag: { value: tex(lagW) }, landT: { value: tex(landT) }, L: { value: new T.Vector3() }, lcol: { value: new T.Color() }, amb: { value: 0 }, sm: { value: srt.depthTexture }, lm: { value: new T.Matrix4() }, view: { value: new T.Vector3(0, S, C) }, spec: { value: 0 } };
const vs = `varying vec3 P;varying vec3 N;varying vec3 K;varying float Y; attribute vec3 aCol; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; K=aCol; Y=position.y;
#ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n; K=instanceColor;
#endif
 P=p.xyz; N=n; gl_Position=projectionMatrix*viewMatrix*p; }`;
const fs = `precision highp float; varying vec3 P;varying vec3 N;varying vec3 K;varying float Y; uniform sampler2D mask,riv,lag,landT; uniform highp sampler2D sm; uniform mat4 lm; uniform vec3 L,lcol,view; uniform float amb,spec; 
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
vec2 vo(vec2 x){vec2 n=floor(x),f=fract(x);float a=9.,b=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=vec2(h3(vec3(n+g,1.)),h3(vec3(n+g,2.)))*.8+.1;float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
vec3 gr(vec3 p){vec2 e=vec2(.06,0.);float a=fb(p);return vec3(fb(p+e.xyy)-a,fb(p+e.yxy)-a,fb(p+e.yyx)-a)/e.x;}
vec3 bm(vec3 n,vec3 g,float k){return normalize(n-k*(g-n*dot(g,n)));}
float shadow(vec3 p,vec3 n){vec4 s=lm*vec4(p+n*1.1+L*.6,1.);vec3 c=s.xyz*.5+.5;if(c.x<0.||c.y<0.||c.x>1.||c.y>1.)return 1.;vec2 t=c.xy*4096.-.5,f=fract(t);vec2 b=(floor(t)+.5)/4096.;float e=1./4096.;
 #define T(x,y) step(c.z-.0004,texture2D(sm,b+vec2(x,y)*e).r)
 return mix(mix(T(0.,0.),T(1.,0.),f.x),mix(T(0.,1.),T(1.,1.),f.x),f.y);}
void main(){ vec3 n=normalize(N); if(dot(n,view)<0.)n=-n; vec3 col=K; float gl=0.,shin=30.,wrap=0.,emi=0.; vec2 uv=vec2(P.x/1000.,(P.z*.6-(${W0.toFixed(1)}))/${WH.toFixed(1)});

#if KIND==0
{ if(texture2D(landT,uv).r<.5) discard; vec3 m=texture2D(mask,uv).rgb; float rv=texture2D(riv,uv).r; float f=fb(P*.05),g=fb(P*.4);
  vec3 grass=mix(vec3(.085,.21,.025),vec3(.20,.36,.045),f); vec3 sand=mix(vec3(.80,.56,.32),vec3(.93,.72,.46),fb(P*.03))*(.93+.14*g);
  float e=(fb(P*.12)-.5)*.35; float sa=smoothstep(.42,.58,m.r+e*.7),sn=smoothstep(.42,.56,m.b+e*1.2),pa=smoothstep(.46,.54,m.g+e*.12);
  col=mix(grass,sand,sa);
  // paving
  vec2 q=vec2(P.x-${PLAZA[0].toFixed(1)},P.z-${(PLAZA[1] / S).toFixed(1)}); float R=length(q); vec2 v; if(R<59.){float ring=floor(R/8.);float cnt=floor(6.283*(ring+.5)*8./11.);float a=(atan(q.y,q.x)/6.283+.5)*cnt+ring*.37;float ea=min(fract(a),1.-fract(a))*6.283*R/cnt,er=min(fract(R/8.),1.-fract(R/8.))*8.;v=vec2(min(ea,er),h3(vec3(floor(a),ring,3.)));}
  else{vec2 w=vo(P.xz*.115+.25*vec2(fb(P*.06),fb(P.zxy*.06)));v=vec2((w.y-w.x)*4.4,h3(vec3(floor(P.xz*.12),4.)));}
  float joint=smoothstep(.25,.8,v.x); vec3 st=mix(vec3(.66,.49,.33),vec3(.86,.69,.5),v.y*.6+.4*fb(P*.2))*(.92+.16*g); st=mix(vec3(.36,.29,.17),st,joint); col=mix(col,st,pa);
  col=mix(col,vec3(.8,.86,.95),sn); 
  if(n.y<.62&&rv<.3) col=mix(vec3(.36,.25,.18),vec3(.2,.3,.05),smoothstep(.45,.62,n.y));
  n=bm(n,mix(gr(P*.4)*.35,gr(P*.09)*.4,sn),1.-pa*.6);
  float wa=smoothstep(.45,.55,rv); if(wa>0.){ float rp=fb(vec3(P.x*.05,P.z*.03,1.)*2.5); float fo=smoothstep(.8,.52,rv)*smoothstep(.42,.62,fb(P*.22)); vec3 wc=mix(vec3(.02,.42,.58),vec3(.01,.25,.48),smoothstep(.5,1.,rv)); wc=mix(wc,vec3(.25,.75,.85),smoothstep(.55,.7,rp)*.6); wc=mix(wc,vec3(.95),fo*.85); col=mix(col,wc,wa); n=normalize(mix(n,bm(vec3(0,1,0),gr(vec3(P.x*.12,1.,P.z*.08)),.35),wa)); gl=wa*.5; shin=90.; } }
#elif KIND==1
{ vec2 u2=uv; float sea=step(P.y,-30.); vec3 b=vec3(0); float d=0.; for(int i=0;i<16;i++){float a=float(i)*.3927;for(int k=1;k<=3;k++){vec2 o=vec2(cos(a),sin(a))*float(k)*8.;d+=texture2D(lag,uv+vec2(o.x/1000.,o.y*.8/${WH.toFixed(1)})).r;}} d/=48.; if(sea>.5)d=.5+.5*fb(P*.012+3.);
  float rp=fb(vec3(P.x*.035,P.z*.05,2.)+fb(P*.03)*1.5),r2=fb(vec3(P.x*.12,P.z*.2,5.)); vec3 sh=vec3(.09,.62,.60),dp=vec3(.004,.20,.36); col=mix(sh,dp,smoothstep(.62,1.,d)*(.55+.6*rp)); col=mix(col,vec3(.3,.86,.86),smoothstep(.6,.78,r2)*.22);
  float fo=sea<.5?smoothstep(.72,.56,d)*smoothstep(.36,.56,fb(P*.13)+.12):0.; col=mix(col,vec3(.97),fo); n=n.y>.5?bm(vec3(0,1,0),gr(vec3(P.x*.06,2.,P.z*.1))*.35+gr(vec3(P.x*.2,5.,P.z*.33))*.12,1.):n; if(N.y<.5)col=vec3(.35,.88,.9); gl=.45; shin=110.; emi=.05; }
#elif KIND==2
{ float f=fb(P*.045),g=fb(P*vec3(.16,.09,.16)),k=fb(P*.55); float cr=smoothstep(.05,.0,abs(fb(P*vec3(.07,.03,.07)+9.)-.5)); col*=.62+.75*f+.25*g; col=mix(col,col*vec3(1.2,1.08,.95),g); col*=1.-.35*cr; vec3 n0=n; n=bm(n,gr(P*vec3(.16,.09,.16))*.62+gr(P*.55)*.2,1.); float t=n0.y+(fb(P*.11)-.5)*.75; 
  if(extra>1.5){float s=smoothstep(.34,.46,t);col=mix(col,vec3(.8,.86,.95),s);n=normalize(mix(n,bm(n0,gr(P*.09),.3),s));} else if(extra>.5){float s=smoothstep(.52,.62,t);col=mix(col,mix(vec3(.085,.21,.025),vec3(.20,.36,.045),fb(P*.07)),s);} }
#elif KIND==3
{wrap=.25;}
#elif KIND==4
{ float g=fb(P*vec3(.5,.12,.5)); col*=.6+.8*g; n=bm(n,gr(P*vec3(.5,.12,.5)),.6);}
#elif KIND==5
{ float g=fb(P*vec3(.13,.025,.13)),k=fb(P*vec3(.5,.06,.5)); vec3 n0=n; col=mix(vec3(.01,.24,.72),vec3(.22,.66,.98),g*1.2); col=mix(col,vec3(.82,.95,1.),smoothstep(.55,.8,k)*.4+pow(1.-max(dot(n,view),0.),2.5)*.5); n=bm(n,gr(P*vec3(.13,.025,.13))*(extra<1.5?.12:.5)+gr(P*vec3(.5,.06,.5))*.16,1.); gl=.6;shin=60.;emi=.16;wrap=.35; if(extra>1.5){float t=n0.y+(fb(P*.11)-.5)*.6;float s=smoothstep(.36,.48,t);col=mix(col,vec3(.8,.86,.95),s);emi*=1.-s;gl*=1.-s;} }
#elif KIND==6
{ float g=fb(P*.35); float y=fract(P.y/5.5); float br=smoothstep(0.,.1,y)*smoothstep(0.,.1,1.-y); col*=.9+.16*g; col*=mix(.93,1.,br); n=bm(n,gr(P*.35),.14);}
#elif KIND==7
{gl=.4;shin=45.;}
#elif KIND==8
{emi=.75;gl=.8;shin=90.; col=mix(vec3(1.,.55,.16),vec3(1.,.87,.5),n3(P*.3));}
#elif KIND==9
{ float g=fb(P*vec3(.3,.8,.3)); col*=.68+.65*g; n=bm(n,gr(P*vec3(.3,.8,.3)),.3);}
#elif KIND==10
{ float g=fb(vec3(P.x*.42,P.y*.018,2.)),k=fb(vec3(P.x*1.3,P.y*.05,7.)); col=mix(vec3(.10,.5,.86),vec3(.93,.98,1.),smoothstep(.36,.66,g*.6+k*.42)); col=mix(col,vec3(1.),smoothstep(-2.,-18.,P.y)*.6); emi=.12; gl=.3; }
#elif KIND==11
{wrap=.45; col*=.72+.4*clamp(Y,0.,1.);}
#endif
 float nl=dot(n,L); float d=wrap>0.?max(0.,(nl+wrap)/(1.+wrap)):max(0.,nl); float s=shadow(P,normalize(N)*sign(dot(normalize(N),view)+1e-5)); vec3 h=normalize(L+view); vec3 o=col*lcol*d*s+col*amb+col*emi*.0; o+=spec*gl*pow(max(dot(n,h),0.),shin)*s*vec3(1.,.97,.9); o+=col*emi*amb*6.; gl_FragColor=vec4(o,1.); }`;
const scene = new T.Scene(), dep = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });
const mat = (kind, extra) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: `precision highp float;\n#define KIND ${kind}\n const float extra=${extra.toFixed(1)};\n` + fs, side: T.DoubleSide, uniforms: U });
const flush = () => r.getContext().finish();
// solids, merged by material
const groups = new Map(); for (const s of solids) { const k = `${s.kind}|${s.extra}`; let g = s.geo; if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); for (const a of Object.keys(g.attributes)) if (a !== "position" && a !== "normal") g.deleteAttribute(a); g.setAttribute("aCol", new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => s.col[i % 3]), 3)); (groups.get(k) ?? groups.set(k, []).get(k)).push(g); }
for (const [k, l] of groups) { const [kind, extra] = k.split("|").map(Number); const m = new T.Mesh(mergeGeometries(l), mat(kind, extra)); m.frustumCulled = false; m.onAfterRender = flush; scene.add(m); }
// instanced shapes: y is the length, z the normal
const strip = (rows) => { const p = [], ix = []; rows.forEach(([w, y, z, c = 0]) => p.push(-w, y, z - c, 0, y, z, w, y, z - c)); for (let i = 0; i < rows.length - 1; i++) { const a = i * 3; for (const o of [0, 1]) ix.push(a + o, a + o + 1, a + o + 3, a + o + 1, a + o + 4, a + o + 3); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const GEO = { leaf: strip([[0.02, 0, 0], [0.36, 0.3, 0.09, 0.1], [0.34, 0.6, 0.07, 0.1], [0, 1.05, -0.08]]), blade: strip([[0.2, 0, 0], [0.5, 0.3, 0.02, 0.12], [0.42, 0.65, -0.02, 0.1], [0, 1, -0.12]]), needle: strip([[0.25, 0, 0], [0.5, 0.4, 0.05, 0.12], [0, 1, -0.05]]), grass: strip([[0.5, 0, 0], [0.4, 0.5, 0.02, 0.1], [0, 1, 0.12]]), blob: new T.SphereGeometry(1, 18, 12), pebble: new T.SphereGeometry(1, 12, 8), flower: new T.SphereGeometry(1, 10, 7), finger: (() => { const g = new T.CapsuleGeometry(0.8, 1, 5, 9); g.scale(1, 0.38, 1); g.translate(0, 0.5, 0); return g; })() };
let count = 0; for (const [k, l] of Object.entries(inst)) { const m = new T.InstancedMesh(GEO[k], mat(["leaf", "blade", "needle", "grass"].includes(k) ? 11 : 3, 0), l.length); l.forEach(([mx, c], i) => { m.setMatrixAt(i, mx); m.setColorAt(i, c); }); m.frustumCulled = false; m.onAfterRender = flush; scene.add(m); count += l.length; }
const rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }), acc = new T.WebGLRenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
r.getContext().getExtension("EXT_float_blend"); r.getContext().getExtension("EXT_color_buffer_float");
const fsq = (frag, un, o = {}) => { const s = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: frag, uniforms: un, depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; s.add(m); return s; }, fc = new T.Camera();
const addS = fsq("varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}", { t: { value: rt.texture } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, transparent: true });
const outU = { t: { value: acc.texture }, k: { value: 1 } }, out = fsq(`varying vec2 v;uniform sampler2D t;uniform float k;void main(){vec4 c=texture2D(t,v)*k;float a=clamp(c.a,0.,1.);vec3 x=a>0.?c.rgb/a:vec3(0);x*=1.16;x=x*(1.+x*.16)/(1.+x*.42);float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,1.14);x=pow(clamp(x,0.,1.),vec3(1./2.2));x=mix(x,x*x*(3.-2.*x),.22);gl_FragColor=vec4(x*a,a);}`, outU);
const hal = (i, b) => { let f = 1, x = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; x += f * (i % b); } return x; };
r.setClearColor(0, 0); r.setRenderTarget(acc); r.clear();
const N = NS + NK, order = [...Array(N).keys()].map((i) => ({ sun: i < NS, i: i < NS ? i : i - NS })); let n = 0;
window.__info = window.__build = { count, tris: 0 };
const pass = (o) => { const a = hal(o.i + 1, 2), b = hal(o.i + 1, 3); let L; if (o.sun) { const d = new T.Vector3(-0.5, 0.82, 0.52).normalize(), t = new T.Vector3(1, 0, 0.9).normalize(), q = new T.Vector3().crossVectors(d, t), rad = 0.05 * Math.sqrt(a); L = d.addScaledVector(t, rad * Math.cos(b * 6.283)).addScaledVector(q, rad * Math.sin(b * 6.283)).normalize(); U.lcol.value.setRGB(1.5, 1.34, 1.1).multiplyScalar(1 / NS); U.amb.value = 0; U.spec.value = 0.7 / NS; } else { const z = Math.sqrt(1 - a * 0.97), s = Math.sqrt(a * 0.97); L = new T.Vector3(s * Math.cos(b * 6.283), z, s * Math.sin(b * 6.283)); U.lcol.value.setRGB(0.92, 1.08, 1.3).multiplyScalar(0.5 / NK); U.amb.value = 0.07 / NK; U.spec.value = 0.25 / NK; }
  U.L.value.copy(L); const ctr = new T.Vector3(500, 0, 560); lc.position.copy(ctr).addScaledVector(L, 2000); lc.up.set(Math.abs(L.y) > 0.95 ? 0 : 0, Math.abs(L.y) > 0.95 ? 0 : 1, Math.abs(L.y) > 0.95 ? 1 : 0); lc.lookAt(ctr); lc.updateMatrixWorld(); U.lm.value.multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse);
  scene.overrideMaterial = dep; r.setRenderTarget(srt); r.clear(); r.render(scene, lc); scene.overrideMaterial = null;
  cam.setViewOffset(W, H, hal(n + 1, 2) - 0.5, hal(n + 1, 3) - 0.5, W, H); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); window.__info.tris = r.info.render.triangles; r.setRenderTarget(acc); r.render(addS, fc); r.getContext().finish(); n++; };
(async () => { try { for (const o of order) { pass(o); window.__n = n; await new Promise((z) => setTimeout(z, 0)); } outU.k.value = 1; const fin = out.children[0].material; fin.fragmentShader = fin.fragmentShader.replace("vec4 c=texture2D(t,v)*k;", `vec4 c=texture2D(t,v);c.a/=${N.toFixed(1)};`); fin.needsUpdate = true; r.setRenderTarget(null); r.setClearColor(0, 0); r.clear(); r.render(out, fc); window.__done = true; } catch (e) { window.__err = String(e.stack); } })();
