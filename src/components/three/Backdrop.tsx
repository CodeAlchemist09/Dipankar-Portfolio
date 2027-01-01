import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { auroraFrag, auroraVert, dustFrag, dustVert, glowFrag, glowVert, liquidFrag, liquidVert } from "./shaders";

const damp = THREE.MathUtils.damp;

/* The canvas ignores pointer events, so track the pointer on the window. */
function usePointer() {
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  return pointer;
}

function Aurora({ still }: { still: boolean }) {
  const pointer = usePointer();
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 12 },
      uScroll: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uPointer: { value: new THREE.Vector2() },
    }),
    []
  );

  useFrame((state, delta) => {
    const u = material.current?.uniforms;
    if (!u) return;
    const dt = Math.min(delta, 0.05);
    if (!still) u.uTime.value += dt;
    state.gl.getDrawingBufferSize(u.uRes.value);
    u.uScroll.value = damp(u.uScroll.value, window.scrollY / window.innerHeight, 3, dt);
    u.uPointer.value.x = damp(u.uPointer.value.x, pointer.current.x, 1.5, dt);
    u.uPointer.value.y = damp(u.uPointer.value.y, pointer.current.y, 1.5, dt);
  });

  return (
    <mesh frustumCulled={false} renderOrder={-10}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={auroraVert}
        fragmentShader={auroraFrag}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

function makeDust(count: number) {
  const geometry = new THREE.BufferGeometry();
  const attr = (fn: () => number) => new THREE.BufferAttribute(Float32Array.from({ length: count }, fn), 1);
  // positions are computed in the shader; this only sets the draw count
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aRadius", attr(() => 2.25 + Math.pow(Math.random(), 1.6) * 1.7));
  geometry.setAttribute("aAngle", attr(() => Math.random() * Math.PI * 2));
  geometry.setAttribute("aLift", attr(() => (Math.random() - 0.5) * (Math.random() - 0.5) * 0.9));
  geometry.setAttribute("aSpeed", attr(() => 0.03 + Math.random() * 0.05));
  geometry.setAttribute("aSize", attr(() => (Math.random() > 0.985 ? 5 + Math.random() * 3 : 1.2 + Math.random() * 1.8)));
  return geometry;
}

function Sculpture({ ready, still, compact }: { ready: boolean; still: boolean; compact: boolean }) {
  const pointer = usePointer();
  const root = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const intro = useRef(0);
  const dpr = useThree((s) => s.viewport.dpr);

  const dust = useMemo(() => makeDust(compact ? 1600 : 4800), [compact]);
  useEffect(() => () => dust.dispose(), [dust]);

  const [liquid, particles, glow] = useMemo(
    () => [
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 4 }, uFade: { value: 0 } },
        vertexShader: liquidVert,
        fragmentShader: liquidFrag,
        transparent: true,
      }),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uPixelRatio: { value: 1 } },
        vertexShader: dustVert,
        fragmentShader: dustFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      new THREE.ShaderMaterial({
        uniforms: { uFade: { value: 0 } },
        vertexShader: glowVert,
        fragmentShader: glowFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ],
    []
  );

  useFrame((state, delta) => {
    const group = root.current;
    const inner = tilt.current;
    if (!group || !inner) return;
    const dt = Math.min(delta, 0.05);
    const { width, height } = state.viewport;
    const scroll = window.scrollY / window.innerHeight;

    intro.current = still ? 1 : damp(intro.current, ready ? 1 : 0, 1.6, dt);
    const leave = 1 - THREE.MathUtils.smoothstep(scroll, 0.15, 0.95);
    const fade = intro.current * leave;
    group.visible = fade > 0.002;
    if (!group.visible) return;

    const scale = compact ? Math.min(0.62, width / 6.2) : Math.min(1, width / 11);
    group.position.x = compact ? width * 0.3 : width * 0.235;
    group.position.y = (compact ? height * 0.3 : height * 0.07) + scroll * height * 0.45;
    group.scale.setScalar(scale * (0.82 + 0.18 * intro.current));

    if (!still) {
      liquid.uniforms.uTime.value += dt;
      particles.uniforms.uTime.value += dt;
    }
    inner.rotation.y = damp(inner.rotation.y, pointer.current.x * 0.28, 2, dt);
    inner.rotation.x = damp(inner.rotation.x, -pointer.current.y * 0.18, 2, dt);

    const strength = compact ? 0.5 : 1;
    liquid.uniforms.uFade.value = fade * (compact ? 0.45 : 1);
    particles.uniforms.uFade.value = fade * strength;
    particles.uniforms.uPixelRatio.value = dpr;
    glow.uniforms.uFade.value = fade * strength;
  });

  const segments = compact ? 96 : 144;

  return (
    <group ref={root} visible={false}>
      <mesh position={[0, 0, -2]} material={glow} renderOrder={-2}>
        <planeGeometry args={[9, 9]} />
      </mesh>
      <group ref={tilt}>
        <mesh material={liquid}>
          <sphereGeometry args={[1.7, segments, segments]} />
        </mesh>
        <group rotation={[0.38, 0, -0.24]}>
          <points geometry={dust} material={particles} frustumCulled={false} />
        </group>
      </group>
    </group>
  );
}

/* With reduced motion the scene is a still image that redraws only when needed. */
function StillRedraw() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let frames = 0;
    const redraw = () => invalidate();
    const settle = window.setInterval(() => {
      invalidate();
      if (++frames > 20) window.clearInterval(settle);
    }, 100);
    window.addEventListener("scroll", redraw, { passive: true });
    return () => {
      window.clearInterval(settle);
      window.removeEventListener("scroll", redraw);
    };
  }, [invalidate]);
  return null;
}

/* Lowers the render resolution on machines that cannot stay above about 27 fps (30 Hz battery modes are left alone). */
function AdaptiveQuality({ onSlow }: { onSlow: () => void }) {
  const sample = useRef({ time: 0, frames: 0 });
  useFrame((_, delta) => {
    if (delta > 0.25) return; // tab was hidden or stalled
    const s = sample.current;
    s.time += delta;
    s.frames += 1;
    if (s.time < 2) return;
    if (s.frames / s.time < 27) onSlow();
    s.time = 0;
    s.frames = 0;
  });
  return null;
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

export default function Backdrop({ ready }: { ready: boolean }) {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const compact = useMediaQuery("(max-width: 900px)");
  const [quality, setQuality] = useState(1);
  const dpr = Math.min(window.devicePixelRatio, compact ? 1.25 : 1.5) * quality;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[100lvh]">
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 0, 9.5], fov: 40 }}
        frameloop={still ? "demand" : "always"}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        style={{ pointerEvents: "none" }}
      >
        <color attach="background" args={["#07070a"]} />
        <Aurora still={still} />
        <Sculpture ready={ready} still={still} compact={compact} />
        {still ? <StillRedraw /> : <AdaptiveQuality onSlow={() => setQuality((q) => Math.max(0.7, q * 0.85))} />}
      </Canvas>
    </div>
  );
}
