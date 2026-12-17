import { createRoot, extend, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { ScrollTrigger } from "gsap/ScrollTrigger";

extend({ Points: THREE.Points, BufferGeometry: THREE.BufferGeometry, BufferAttribute: THREE.BufferAttribute, ShaderMaterial: THREE.ShaderMaterial, Sprite: THREE.Sprite, SpriteMaterial: THREE.SpriteMaterial, Group: THREE.Group });

const FIREFLIES = 90;
/* positions and phases, made once when this chunk loads (not during render) */
const FIREFLY_DATA = (() => {
  const pos = new Float32Array(FIREFLIES * 3);
  const seed = new Float32Array(FIREFLIES);
  for (let i = 0; i < FIREFLIES; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 11;
    pos[i * 3 + 1] = (Math.random() - 0.4) * 6;
    pos[i * 3 + 2] = Math.random() * 2;
    seed[i] = Math.random() * 100;
  }
  return { pos, seed };
})();

/** Fireflies: one Points draw call, all motion in the vertex shader (no per-frame CPU work besides one uniform). */
function Fireflies() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const { pos, seed } = FIREFLY_DATA;
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uDpr: { value: Math.min(window.devicePixelRatio, 1.5) } }), []);
  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += dt;
  });
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
        <bufferAttribute attach="attributes-aSeed" args={[seed, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`
          uniform float uTime; uniform float uDpr; attribute float aSeed; varying float vA;
          void main() {
            vec3 p = position;
            p.x += sin(uTime * 0.35 + aSeed) * 0.35;
            p.y += cos(uTime * 0.27 + aSeed * 1.7) * 0.28;
            vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.6 + aSeed * 3.0));
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = (7.0 + mod(aSeed, 5.0)) * uDpr * (10.0 / -mv.z);
            gl_Position = projectionMatrix * mv;
          }`}
        fragmentShader={`
          varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d) * vA;
            gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.55), vec3(1.0), smoothstep(0.25, 0.0, d)), a);
          }`}
      />
    </points>
  );
}

/** A few soft cloud sprites drifting slowly across the island. */
function Clouds() {
  const group = useRef<THREE.Group>(null);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  const clouds = useMemo(() => Array.from({ length: 5 }, (_, i) => ({ x: -6 + i * 3, y: 1.2 + (i % 2) * 1.4 - (i === 3 ? 3.2 : 0), s: 2.4 + (i % 3), v: 0.12 + (i % 2) * 0.06 })), []);
  useFrame((_, dt) => {
    group.current?.children.forEach((c, i) => {
      c.position.x += clouds[i].v * dt;
      if (c.position.x > 7) c.position.x = -7;
    });
  });
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <sprite key={i} position={[c.x, c.y, 1.5]} scale={[c.s * 1.8, c.s, 1]}>
          <spriteMaterial map={tex} transparent depthWrite={false} opacity={0.35} />
        </sprite>
      ))}
    </group>
  );
}

/** Mounts the single WebGL canvas over the island. Returns an unmount function. */
export function mountSky(host: HTMLElement, section: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.2s;-webkit-mask-image:radial-gradient(closest-side,#000 55%,transparent);mask-image:radial-gradient(closest-side,#000 55%,transparent)";
  host.appendChild(canvas);
  const root = createRoot(canvas);
  let active = true;
  const size = () => ({ width: host.clientWidth, height: host.clientHeight, top: 0, left: 0 });
  const configure = () =>
    root.configure({
      size: size(),
      dpr: Math.min(window.devicePixelRatio, 1.5),
      frameloop: active ? "always" : "never",
      events: undefined,
      gl: { alpha: true, antialias: false, powerPreference: "low-power" },
      camera: { position: [0, 0, 10], fov: 40 },
    });
  const render = () =>
    configure().then(() =>
      root.render(
        <>
          <Clouds />
          <Fireflies />
        </>,
      ),
    );
  render().then(() => requestAnimationFrame(() => (canvas.style.opacity = "1")));

  const ro = new ResizeObserver(() => render());
  ro.observe(host);
  const st = ScrollTrigger.create({
    trigger: section,
    start: "top bottom",
    end: "bottom top",
    onToggle: (s) => {
      active = s.isActive;
      render();
    },
  });
  return () => {
    st.kill();
    ro.disconnect();
    root.unmount();
    canvas.remove();
  };
}
