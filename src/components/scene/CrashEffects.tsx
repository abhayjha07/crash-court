import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { computeCrashFlickerIntensity } from './crashFlicker';

interface CrashEffectsProps {
  origin: readonly [number, number, number];
}

const SMOKE_COUNT = 68;
const SPARK_COUNT = 22;
const DUST_COUNT = 64;

interface SmokeSeed {
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
  swirlRadius: number;
  baseScale: number;
}

interface SparkSeed {
  phaseOffset: number;
  vx: number;
  vy: number;
  vz: number;
  burstPeriod: number;
}

const SMOKE_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (280.0 / max(0.5, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SMOKE_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float alpha = tex.a * vAlpha;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(vColor * tex.rgb, alpha);
  }
`;

function createSoftPuffTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.04,
    size * 0.5,
    size * 0.5,
    size * 0.48,
  );
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.32, 'rgba(240, 240, 240, 0.72)');
  grad.addColorStop(0.68, 'rgba(200, 200, 200, 0.24)');
  grad.addColorStop(1.0, 'rgba(180, 180, 180, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function CrashEffects({ origin }: CrashEffectsProps) {
  const crashLightRef = useRef<THREE.PointLight>(null);
  const sparkCoreMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkGlowMeshRef = useRef<THREE.InstancedMesh>(null);
  const dustPointsRef = useRef<THREE.Points>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const puffTexture = useMemo(() => createSoftPuffTexture(), []);

  useEffect(() => {
    return () => {
      puffTexture?.dispose();
    };
  }, [puffTexture]);

  const smokeSeeds = useMemo<SmokeSeed[]>(() => {
    const list: SmokeSeed[] = [];
    for (let i = 0; i < SMOKE_COUNT; i += 1) {
      const f = i / SMOKE_COUNT;
      list.push({
        phase: f,
        speed: 0.19 + (i % 7) * 0.022,
        driftX: 0.24 + Math.sin(i * 1.9) * 0.11,
        driftZ: Math.cos(i * 2.7) * 0.12,
        swirlRadius: 0.02 + (i % 5) * 0.012,
        baseScale: 0.42 + (i % 4) * 0.1,
      });
    }
    return list;
  }, []);

  const smokeArrays = useMemo(() => {
    return {
      positions: new Float32Array(SMOKE_COUNT * 3),
      sizes: new Float32Array(SMOKE_COUNT),
      alphas: new Float32Array(SMOKE_COUNT),
      colors: new Float32Array(SMOKE_COUNT * 3),
    };
  }, []);

  const smokeGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(smokeArrays.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(smokeArrays.sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(smokeArrays.alphas, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(smokeArrays.colors, 3));
    return geo;
  }, [smokeArrays]);

  useEffect(() => {
    return () => {
      smokeGeo.dispose();
    };
  }, [smokeGeo]);

  const smokeUniforms = useMemo(
    () => ({
      uMap: { value: puffTexture },
    }),
    [puffTexture],
  );

  const sparkSeeds = useMemo<SparkSeed[]>(() => {
    const list: SparkSeed[] = [];
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      const cluster = Math.floor(i / 5);
      const angle = (i * 2.39996) % (Math.PI * 2);
      const speedH = 0.55 + (i % 4) * 0.28;
      list.push({
        phaseOffset: cluster * 0.78 + (i % 5) * 0.025,
        vx: Math.cos(angle) * speedH,
        vy: 0.95 + (i % 3) * 0.42,
        vz: Math.sin(angle) * speedH,
        burstPeriod: 3.4,
      });
    }
    return list;
  }, []);

  const dustPositions = useMemo(() => {
    const arr = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const angle = i * 2.39996;
      const radius = 0.45 + ((i * 37) % 100) * 0.036;
      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = 0.14 + ((i * 53) % 100) * 0.024;
      arr[i * 3 + 2] = Math.sin(angle) * radius;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();
    const flicker = computeCrashFlickerIntensity(elapsed);

    // Localized flickering warm crash light around the downed FC & sparks
    if (crashLightRef.current) {
      crashLightRef.current.intensity = 0.4 + flicker * 2.5;
    }

    // 1. Volumetric soft-puff rising smoke plume
    const posAttr = smokeGeo.attributes['position'] as THREE.BufferAttribute;
    const sizeAttr = smokeGeo.attributes['aSize'] as THREE.BufferAttribute;
    const alphaAttr = smokeGeo.attributes['aAlpha'] as THREE.BufferAttribute;
    const colorAttr = smokeGeo.attributes['aColor'] as THREE.BufferAttribute;

    for (let i = 0; i < SMOKE_COUNT; i += 1) {
      const seed = smokeSeeds[i]!;
      const age = (elapsed * seed.speed + seed.phase) % 1;
      const rise = Math.pow(age, 0.9) * 1.85;
      const windX = seed.driftX * rise + Math.sin(elapsed * 0.9 + i * 0.7) * seed.swirlRadius;
      const windZ = seed.driftZ * rise + Math.cos(elapsed * 0.8 + i * 0.5) * seed.swirlRadius;

      smokeArrays.positions[i * 3] = origin[0] + windX;
      smokeArrays.positions[i * 3 + 1] = origin[1] + 0.04 + rise;
      smokeArrays.positions[i * 3 + 2] = origin[2] + windZ;

      smokeArrays.sizes[i] = seed.baseScale * (0.45 + age * 2.25);

      const fadeIn = Math.min(1, age / 0.14);
      const fadeOut = Math.max(0, 1 - Math.max(0, age - 0.35) / 0.65);
      smokeArrays.alphas[i] = fadeIn * fadeOut * 0.36;

      // Transition color from warm orange-lit soot near base -> dark slate charcoal higher up
      const coolMix = Math.min(1, age / 0.42);
      const warmGlow = 0.55 + flicker * 0.45;
      const r = (0.42 * warmGlow) * (1 - coolMix) + 0.24 * coolMix;
      const g = (0.24 * warmGlow) * (1 - coolMix) + 0.27 * coolMix;
      const b = 0.16 * (1 - coolMix) + 0.31 * coolMix;
      smokeArrays.colors[i * 3] = r;
      smokeArrays.colors[i * 3 + 1] = g;
      smokeArrays.colors[i * 3 + 2] = b;
    }

    posAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;

    // 2. Electrical sparks with gravity arc and ground micro-bounce
    const coreMesh = sparkCoreMeshRef.current;
    const glowMesh = sparkGlowMeshRef.current;
    if (coreMesh && glowMesh) {
      for (let i = 0; i < SPARK_COUNT; i += 1) {
        const seed = sparkSeeds[i]!;
        const cycle = (elapsed + seed.phaseOffset) % seed.burstPeriod;
        const lifeSec = 0.48;
        if (cycle > lifeSec) {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          coreMesh.setMatrixAt(i, dummy.matrix);
          glowMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        const t = cycle;
        const gAccel = 4.6;
        let py = origin[1] + 0.05 + seed.vy * t - gAccel * t * t;
        let vyNow = seed.vy - 2 * gAccel * t;

        // Micro-bounce on ground hit
        if (py < 0.015) {
          py = 0.015 + Math.abs(0.015 - py) * 0.35;
          vyNow = Math.abs(vyNow) * 0.35;
        }

        const px = origin[0] + 0.03 + seed.vx * t;
        const pz = origin[2] + 0.02 + seed.vz * t;
        const fade = Math.max(0, 1 - t / lifeSec);

        dummy.position.set(px, py, pz);
        dummy.lookAt(px + seed.vx, py + vyNow, pz + seed.vz);
        dummy.scale.set(fade * 0.75, fade * 0.75, fade * (1.2 + Math.abs(vyNow) * 0.6));
        dummy.updateMatrix();
        coreMesh.setMatrixAt(i, dummy.matrix);

        dummy.scale.set(fade * 1.4, fade * 1.4, fade * (1.6 + Math.abs(vyNow) * 0.8));
        dummy.updateMatrix();
        glowMesh.setMatrixAt(i, dummy.matrix);
      }
      coreMesh.instanceMatrix.needsUpdate = true;
      glowMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Subtle floating dust motes caught in warm crash light cone
    const dustPts = dustPointsRef.current;
    if (dustPts) {
      dustPts.rotation.y = elapsed * 0.022;
      dustPts.position.y = Math.sin(elapsed * 0.45) * 0.05;
    }
  });

  return (
    <group>
      {/* Flickering localized orange point light from sparks/shorted electronics */}
      <pointLight
        ref={crashLightRef}
        position={[origin[0] + 0.06, origin[1] + 0.1, origin[2] + 0.05]}
        color="#FF5A1F"
        intensity={1.2}
        distance={3.6}
        decay={2}
      />

      {puffTexture && (
        <points geometry={smokeGeo} frustumCulled={false}>
          <shaderMaterial
            transparent
            depthWrite={false}
            uniforms={smokeUniforms}
            vertexShader={SMOKE_VERTEX_SHADER}
            fragmentShader={SMOKE_FRAGMENT_SHADER}
          />
        </points>
      )}

      {/* Bright Spark Cores (#FFE4A0) & Orange Glow Halo (#FF4D1A) */}
      <instancedMesh ref={sparkCoreMeshRef} args={[undefined, undefined, SPARK_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.008, 0.008, 0.055]} />
        <meshBasicMaterial color="#FFE4A0" transparent opacity={0.98} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={sparkGlowMeshRef} args={[undefined, undefined, SPARK_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.015, 0.015, 0.075]} />
        <meshBasicMaterial color="#FF4D1A" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>

      <points ref={dustPointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#FFD2A6"
          size={0.022}
          transparent
          opacity={0.32}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
}
