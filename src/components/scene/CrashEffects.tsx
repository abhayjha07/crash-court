import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CrashEffectsProps {
  origin: readonly [number, number, number];
}

const SMOKE_COUNT = 26;
const SPARK_COUNT = 16;
const DUST_COUNT = 72;

interface SmokeParticleState {
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
  spin: number;
  baseScale: number;
}

interface SparkParticleState {
  phaseOffset: number;
  vx: number;
  vy: number;
  vz: number;
  burstPeriod: number;
}

export function CrashEffects({ origin }: CrashEffectsProps) {
  const smokeMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const dustPointsRef = useRef<THREE.Points>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const smokeSeeds = useMemo<SmokeParticleState[]>(() => {
    const list: SmokeParticleState[] = [];
    for (let i = 0; i < SMOKE_COUNT; i += 1) {
      const f = i / SMOKE_COUNT;
      list.push({
        phase: f,
        speed: 0.24 + (i % 5) * 0.035,
        driftX: 0.14 + Math.sin(i * 1.7) * 0.08,
        driftZ: Math.cos(i * 2.3) * 0.09,
        spin: (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 3) * 0.2),
        baseScale: 0.042 + (i % 4) * 0.012,
      });
    }
    return list;
  }, []);

  const sparkSeeds = useMemo<SparkParticleState[]>(() => {
    const list: SparkParticleState[] = [];
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const speedH = 0.45 + (i % 4) * 0.22;
      list.push({
        phaseOffset: Math.floor(i / 4) * 0.72 + (i % 4) * 0.03,
        vx: Math.cos(angle) * speedH,
        vy: 0.85 + (i % 3) * 0.35,
        vz: Math.sin(angle) * speedH,
        burstPeriod: 2.9,
      });
    }
    return list;
  }, []);

  const dustPositions = useMemo(() => {
    const arr = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const angle = i * 2.39996;
      const radius = 0.7 + ((i * 37) % 100) * 0.042;
      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = 0.15 + ((i * 53) % 100) * 0.025;
      arr[i * 3 + 2] = Math.sin(angle) * radius;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();

    // 1. Lazily rising dark slate-gray smoke wisps
    const smokeMesh = smokeMeshRef.current;
    if (smokeMesh) {
      for (let i = 0; i < SMOKE_COUNT; i += 1) {
        const seed = smokeSeeds[i]!;
        const age = (elapsed * seed.speed + seed.phase) % 1;
        const rise = age * 1.45;
        const spread = Math.sin(elapsed * 0.8 + i) * 0.06 * age;
        const envelope = age < 0.16 ? age / 0.16 : 1 - (age - 0.16) / 0.84;
        const scale = Math.max(0.001, seed.baseScale * (0.6 + age * 1.9) * Math.max(0, envelope));

        dummy.position.set(
          origin[0] + seed.driftX * rise + spread,
          origin[1] + 0.06 + rise,
          origin[2] + seed.driftZ * rise,
        );
        dummy.rotation.set(elapsed * seed.spin, elapsed * 0.4, i);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        smokeMesh.setMatrixAt(i, dummy.matrix);
      }
      smokeMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Intermittent electrical sparks arching with gravity
    const sparkMesh = sparkMeshRef.current;
    if (sparkMesh) {
      for (let i = 0; i < SPARK_COUNT; i += 1) {
        const seed = sparkSeeds[i]!;
        const cycle = (elapsed + seed.phaseOffset) % seed.burstPeriod;
        const lifeSec = 0.42;
        if (cycle > lifeSec) {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          sparkMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        const t = cycle;
        const px = origin[0] + 0.04 + seed.vx * t;
        const py = Math.max(0.015, origin[1] + 0.05 + seed.vy * t - 4.4 * t * t);
        const pz = origin[2] + 0.03 + seed.vz * t;
        const fade = 1 - t / lifeSec;

        dummy.position.set(px, py, pz);
        dummy.lookAt(px + seed.vx, py + seed.vy - 8.8 * t, pz + seed.vz);
        dummy.scale.set(fade, fade, fade * (0.9 + t * 1.8));
        dummy.updateMatrix();
        sparkMesh.setMatrixAt(i, dummy.matrix);
      }
      sparkMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Slow drifting dust motes across scene beam
    const dustPts = dustPointsRef.current;
    if (dustPts) {
      dustPts.rotation.y = elapsed * 0.025;
      dustPts.position.y = Math.sin(elapsed * 0.45) * 0.06;
    }
  });

  return (
    <group>
      <instancedMesh ref={smokeMeshRef} args={[undefined, undefined, SMOKE_COUNT]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#7A838E" transparent opacity={0.18} depthWrite={false} />
      </instancedMesh>

      <instancedMesh ref={sparkMeshRef} args={[undefined, undefined, SPARK_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.01, 0.01, 0.05]} />
        <meshBasicMaterial color="#FF6A2B" transparent opacity={0.95} depthWrite={false} />
      </instancedMesh>

      <points ref={dustPointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[dustPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#E2B753"
          size={0.026}
          transparent
          opacity={0.38}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
}
