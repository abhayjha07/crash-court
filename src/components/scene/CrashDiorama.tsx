import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnvironmentKind } from '../../domain/types';

interface CrashDioramaProps {
  environment: EnvironmentKind;
  sceneMode: 'attract' | 'wreckage' | 'replay';
  shadowsEnabled: boolean;
  previewIndex?: number;
}

const SKY_VERTEX_SHADER = `
  varying vec3 vLocalDir;
  void main() {
    vLocalDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uHorizon;
  uniform vec3 uMid;
  uniform vec3 uZenith;
  varying vec3 vLocalDir;
  void main() {
    float h = clamp(vLocalDir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
    col = mix(col, uZenith, smoothstep(0.28, 0.88, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const PREVIEW_RIM_COLORS = [
  '#FF4D1A',
  '#E2B753',
  '#5B8FB9',
  '#3FB950',
  '#FF4D1A',
] as const;

function SkyDome({ sceneMode }: { sceneMode: 'attract' | 'wreckage' | 'replay' }) {
  const isReplay = sceneMode === 'replay';
  const uniforms = useMemo(
    () => ({
      uHorizon: {
        value: new THREE.Color(isReplay ? '#222B36' : '#3B2E2A'),
      },
      uMid: {
        value: new THREE.Color(isReplay ? '#16202C' : '#242B34'),
      },
      uZenith: {
        value: new THREE.Color(isReplay ? '#0C1219' : '#141920'),
      },
    }),
    [isReplay],
  );

  return (
    <mesh>
      <sphereGeometry args={[46, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={SKY_VERTEX_SHADER}
        fragmentShader={SKY_FRAGMENT_SHADER}
      />
    </mesh>
  );
}

function buildTopoTerrainGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(42, 42, 52, 52);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes['position'] as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);

    // Keep inner 3.4m survey pad dead flat so drone pose & markers align cleanly
    if (dist <= 3.4) {
      pos.setY(i, 0);
      continue;
    }

    const ramp = Math.min(1, (dist - 3.4) / 7.5);
    const smoothRamp = ramp * ramp * (3 - 2 * ramp);
    const ridgeA = Math.sin(x * 0.32 + 0.4) * Math.cos(z * 0.28 - 0.3);
    const ridgeB = Math.sin((x + z) * 0.19) * 0.65;
    const height = Math.max(0, (0.95 + ridgeA * 0.85 + ridgeB * 0.55) * smoothRamp);
    pos.setY(i, height);
  }

  geo.computeVertexNormals();
  return geo;
}

function PerimeterAntenna({
  position,
  shadowsEnabled,
  phase = 0,
}: {
  position: [number, number, number];
  shadowsEnabled: boolean;
  phase?: number;
}) {
  const mastRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + phase;
    if (mastRef.current) {
      mastRef.current.rotation.z = Math.sin(t * 1.4) * 0.025;
      mastRef.current.rotation.x = Math.cos(t * 1.1) * 0.018;
    }
    if (beaconRef.current) {
      const mat = beaconRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.45 + 0.5 * Math.max(0, Math.sin(t * 3.6));
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.06, 0]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[0.24, 0.12, 0.24]} />
        <meshStandardMaterial color="#181C22" roughness={0.85} />
      </mesh>
      <group ref={mastRef}>
        <mesh position={[0, 0.88, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.014, 0.024, 1.65, 8]} />
          <meshStandardMaterial color="#3A424D" metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh ref={beaconRef} position={[0, 1.72, 0]}>
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshBasicMaterial color="#FF4D1A" transparent opacity={0.85} />
        </mesh>
      </group>
    </group>
  );
}

function WindSweptPine({
  position,
  scale = 1,
  shadowsEnabled,
  phase = 0,
}: {
  position: [number, number, number];
  scale?: number;
  shadowsEnabled: boolean;
  phase?: number;
}) {
  const crownRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + phase;
    if (crownRef.current) {
      crownRef.current.rotation.z = Math.sin(t * 1.15) * 0.028;
    }
  });

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.08, 0.12, 0.9, 7]} />
        <meshStandardMaterial color="#232830" roughness={0.92} />
      </mesh>
      <group ref={crownRef}>
        <mesh position={[0, 1.18, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[0.64, 1.1, 6]} />
          <meshStandardMaterial color="#192329" roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.82, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[0.48, 0.92, 6]} />
          <meshStandardMaterial color="#1F2C33" roughness={0.88} />
        </mesh>
        <mesh position={[0, 2.34, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[0.31, 0.68, 6]} />
          <meshStandardMaterial color="#27363E" roughness={0.88} />
        </mesh>
      </group>
    </group>
  );
}

function HardwarePylon({
  position,
  shadowsEnabled,
  accent = '#FF4D1A',
}: {
  position: [number, number, number];
  shadowsEnabled: boolean;
  accent?: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[0.14, 0.04, 0.14]} />
        <meshStandardMaterial color="#1B2027" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.09, 0]} castShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.018, 0.028, 0.11, 8]} />
        <meshStandardMaterial color="#2A323B" metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.155, 0]}>
        <sphereGeometry args={[0.018, 8, 8]} />
        <meshBasicMaterial color={accent} />
      </mesh>
    </group>
  );
}

export function CrashDiorama({
  environment,
  sceneMode,
  shadowsEnabled,
  previewIndex = 0,
}: CrashDioramaProps) {
  const isReplay = sceneMode === 'replay';
  const lidarRingRef = useRef<THREE.Mesh>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);

  const terrainGeo = useMemo(() => buildTopoTerrainGeometry(), []);
  const targetRimColor = useMemo(
    () => new THREE.Color(PREVIEW_RIM_COLORS[previewIndex % PREVIEW_RIM_COLORS.length] ?? '#FF4D1A'),
    [previewIndex],
  );

  useFrame(({ clock }, delta) => {
    // 5-second expanding lidar sweep ring
    const ring = lidarRingRef.current;
    if (ring) {
      const cycle = (clock.getElapsedTime() % 5.0) / 5.0;
      const radiusScale = 0.45 + cycle * 15.0;
      ring.scale.setScalar(radiusScale);
      const mat = ring.material as THREE.MeshBasicMaterial;
      const envelope = cycle < 0.08 ? cycle / 0.08 : 1 - (cycle - 0.08) / 0.92;
      mat.opacity = Math.max(0, envelope * 0.42);
    }

    // Smoothly transition rim tint when hovering cases in attract mode
    const rim = rimLightRef.current;
    if (rim) {
      const alpha = 1 - Math.exp(-5 * Math.min(delta, 0.1));
      rim.color.lerp(targetRimColor, alpha);
    }
  });

  return (
    <group>
      <SkyDome sceneMode={sceneMode} />

      {/* Dusk Recon Illumination + Horizon Rim Light */}
      <ambientLight intensity={isReplay ? 0.48 : 0.42} color={isReplay ? '#9EB4C8' : '#C8D0D8'} />
      <hemisphereLight
        args={[isReplay ? '#5B8FB9' : '#4E5866', '#0E1115', isReplay ? 0.48 : 0.45]}
      />
      <directionalLight
        position={isReplay ? [7, 8, 6] : [8, 4.8, 6]}
        intensity={isReplay ? 1.55 : 2.15}
        color={isReplay ? '#DCE8F5' : '#FFD2A6'}
        castShadow={shadowsEnabled}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <directionalLight
        ref={rimLightRef}
        position={[-6.5, 3.2, -5.5]}
        intensity={sceneMode === 'attract' ? 1.35 : 0.85}
        color={sceneMode === 'attract' ? targetRimColor : '#5B8FB9'}
      />

      {/* Slate-Obsidian Procedural Topographic Terrain + Wireframe Contour Mesh */}
      <mesh geometry={terrainGeo} receiveShadow={shadowsEnabled}>
        <meshStandardMaterial color="#0F1318" roughness={0.94} metalness={0.08} />
      </mesh>
      <mesh geometry={terrainGeo} position={[0, 0.004, 0]}>
        <meshBasicMaterial color="#2A323B" wireframe transparent opacity={0.58} />
      </mesh>

      {/* Razor-Thin Ground Survey Grid */}
      <gridHelper args={[14, 28, '#2B343E', '#191E24']} position={[0, 0.007, 0]} />

      {/* Expanding Lidar / Radar Scan Ring */}
      <mesh ref={lidarRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[0.96, 1.0, 64]} />
        <meshBasicMaterial
          color={sceneMode === 'replay' ? '#5B8FB9' : '#E2B753'}
          transparent
          opacity={0.35}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Central Recon Pad Crosshair & Ring */}
      <group position={[0, 0.009, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.28, 1.32, 48]} />
          <meshBasicMaterial color="#E2B753" transparent opacity={0.32} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.38, 2.41, 64]} />
          <meshBasicMaterial color="#2A323B" transparent opacity={0.7} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
          <planeGeometry args={[0.03, 0.65]} />
          <meshBasicMaterial color="#7A838E" transparent opacity={0.35} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
          <planeGeometry args={[0.65, 0.03]} />
          <meshBasicMaterial color="#7A838E" transparent opacity={0.35} />
        </mesh>
      </group>

      {/* Scorched Impact Scuff Mark */}
      <mesh rotation={[-Math.PI / 2, 0, 0.35]} position={[0.05, 0.01, -0.04]}>
        <circleGeometry args={[0.42, 16]} />
        <meshBasicMaterial color="#050608" transparent opacity={0.82} />
      </mesh>

      {/* 5 Minimal Recon Survey Pylons */}
      <HardwarePylon position={[1.15, 0, 1.05]} shadowsEnabled={shadowsEnabled} accent="#FF4D1A" />
      <HardwarePylon position={[-1.18, 0, 0.92]} shadowsEnabled={shadowsEnabled} accent="#E2B753" />
      <HardwarePylon position={[1.22, 0, -0.96]} shadowsEnabled={shadowsEnabled} accent="#E2B753" />
      <HardwarePylon position={[-1.12, 0, -1.08]} shadowsEnabled={shadowsEnabled} accent="#FF4D1A" />
      <HardwarePylon position={[0.16, 0, 1.55]} shadowsEnabled={shadowsEnabled} accent="#5B8FB9" />

      {/* Perimeter Environmental Silhouettes */}
      {environment === 'shed_roof' && (
        <group>
          <group position={[-3.3, 0, -2.8]} rotation={[0, 0.35, 0]}>
            <mesh position={[0, 0.7, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
              <boxGeometry args={[2.6, 1.4, 1.8]} />
              <meshStandardMaterial color="#1A1F26" roughness={0.88} metalness={0.22} />
            </mesh>
            <mesh position={[0, 1.5, 0]} rotation={[0, 0, 0.14]} castShadow={shadowsEnabled}>
              <boxGeometry args={[2.9, 0.12, 2.05]} />
              <meshStandardMaterial color="#262D37" roughness={0.65} metalness={0.4} />
            </mesh>
          </group>
          <PerimeterAntenna position={[2.45, 0, 2.05]} shadowsEnabled={shadowsEnabled} phase={0.4} />
        </group>
      )}

      {environment === 'delivery_pad' && (
        <group>
          <PerimeterAntenna position={[2.3, 0, 2.15]} shadowsEnabled={shadowsEnabled} phase={0.1} />
          <PerimeterAntenna position={[-2.35, 0, -2.0]} shadowsEnabled={shadowsEnabled} phase={1.7} />
          <group position={[3.2, 0, -2.4]} rotation={[0, -0.45, 0]}>
            <mesh position={[0, 0.42, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
              <boxGeometry args={[1.1, 0.84, 0.85]} />
              <meshStandardMaterial color="#1D2229" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.86, 0]}>
              <boxGeometry args={[1.14, 0.05, 0.88]} />
              <meshStandardMaterial color="#E2B753" roughness={0.5} />
            </mesh>
          </group>
        </group>
      )}

      {environment === 'tree_line' && (
        <group>
          <WindSweptPine position={[-3.1, 0, -2.9]} scale={1.05} shadowsEnabled={shadowsEnabled} phase={0.2} />
          <WindSweptPine position={[2.7, 0, -3.2]} scale={0.92} shadowsEnabled={shadowsEnabled} phase={1.3} />
          <WindSweptPine position={[3.6, 0, -1.6]} scale={1.15} shadowsEnabled={shadowsEnabled} phase={2.1} />
          <WindSweptPine position={[-3.8, 0, -1.0]} scale={0.85} shadowsEnabled={shadowsEnabled} phase={0.8} />
          <PerimeterAntenna position={[2.2, 0, 2.15]} shadowsEnabled={shadowsEnabled} phase={1.1} />
        </group>
      )}

      {environment === 'urban_courtyard' && (
        <group>
          <mesh position={[-3.0, 0.45, -2.8]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[2.8, 0.9, 0.35]} />
            <meshStandardMaterial color="#1B2027" roughness={0.88} />
          </mesh>
          <mesh position={[3.0, 0.45, -2.8]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[2.8, 0.9, 0.35]} />
            <meshStandardMaterial color="#1B2027" roughness={0.88} />
          </mesh>
          <PerimeterAntenna position={[2.2, 0, 2.1]} shadowsEnabled={shadowsEnabled} phase={0.9} />
        </group>
      )}
    </group>
  );
}
