import { useEffect, useMemo, useRef } from 'react';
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

const LIDAR_VERTEX_SHADER = `
  varying vec2 vGroundXZ;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vGroundXZ = worldPos.xz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const LIDAR_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uColorLead;
  uniform vec3 uColorTail;
  varying vec2 vGroundXZ;
  void main() {
    float r = length(vGroundXZ);
    float maxRadius = 15.5;
    float cycle = fract(uTime / 6.0);
    float sweepR = mix(0.4, maxRadius, cycle);

    if (r > sweepR || r > maxRadius) discard;

    float distBehind = sweepR - r;
    // Razor-sharp leading edge + exponential fade tail
    float leadEdge = smoothstep(0.14, 0.0, distBehind);
    float tailBand = exp(-distBehind * 1.45) * 0.42;
    float cycleFade = smoothstep(0.0, 0.08, cycle) * smoothstep(1.0, 0.72, cycle);

    float intensity = (leadEdge * 0.9 + tailBand) * cycleFade;
    if (intensity < 0.008) discard;

    vec3 col = mix(uColorTail, uColorLead, leadEdge);
    gl_FragColor = vec4(col, intensity);
  }
`;

const PREVIEW_RIM_COLORS = [
  '#4A78A8',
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
        value: new THREE.Color(isReplay ? '#1C2632' : '#352620'),
      },
      uMid: {
        value: new THREE.Color(isReplay ? '#111A24' : '#181E26'),
      },
      uZenith: {
        value: new THREE.Color(isReplay ? '#0A1016' : '#0D1117'),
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

    if (dist <= 3.4) {
      pos.setY(i, 0);
      continue;
    }

    const ramp = Math.min(1, (dist - 3.4) / 7.5);
    const smoothRamp = ramp * ramp * (3 - 2 * ramp);
    const ridgeA = Math.sin(x * 0.32 + 0.4) * Math.cos(z * 0.28 - 0.3);
    const ridgeB = Math.sin((x + z) * 0.19) * 0.65;
    const height = Math.max(0, (1.05 + ridgeA * 0.9 + ridgeB * 0.55) * smoothRamp);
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
        <meshStandardMaterial color="#161A20" roughness={0.85} />
      </mesh>
      <group ref={mastRef}>
        <mesh position={[0, 0.88, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.014, 0.024, 1.65, 8]} />
          <meshStandardMaterial color="#303842" metalness={0.55} roughness={0.4} />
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
        <meshStandardMaterial color="#1D2229" roughness={0.92} />
      </mesh>
      <group ref={crownRef}>
        <mesh position={[0, 1.18, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[0.64, 1.1, 6]} />
          <meshStandardMaterial color="#162026" roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.82, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[0.48, 0.92, 6]} />
          <meshStandardMaterial color="#1B272E" roughness={0.88} />
        </mesh>
        <mesh position={[0, 2.34, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[0.31, 0.68, 6]} />
          <meshStandardMaterial color="#223038" roughness={0.88} />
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
        <meshStandardMaterial color="#181C22" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.09, 0]} castShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.018, 0.028, 0.11, 8]} />
        <meshStandardMaterial color="#252C34" metalness={0.5} roughness={0.45} />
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
  const rimLightRef = useRef<THREE.DirectionalLight>(null);

  const terrainGeo = useMemo(() => buildTopoTerrainGeometry(), []);
  useEffect(() => () => terrainGeo.dispose(), [terrainGeo]);
  const sweep = useRef<THREE.ShaderMaterial>(null);
  const targetRimColor = useMemo(
    () => new THREE.Color(PREVIEW_RIM_COLORS[previewIndex % PREVIEW_RIM_COLORS.length] ?? '#4A78A8'),
    [previewIndex],
  );

  const lidarUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColorLead: { value: new THREE.Color(isReplay ? '#5B8FB9' : '#FF4D1A') },
      uColorTail: { value: new THREE.Color(isReplay ? '#3F6A8C' : '#E2B753') },
    }),
    [isReplay],
  );

  useFrame(({ clock }, delta) => {
    if (sweep.current) sweep.current.uniforms.uTime!.value = clock.elapsedTime;

    const rim = rimLightRef.current;
    if (rim) {
      const alpha = 1 - Math.exp(-5 * Math.min(delta, 0.1));
      rim.color.lerp(targetRimColor, alpha);
    }
  });

  return (
    <group>
      <SkyDome sceneMode={sceneMode} />

      {/* High-Contrast Dusk Key Light + Cool Steel-Blue Edge Rim + Low Flat Fill */}
      <directionalLight position={[-3, 5, 3]} color="#a3d6ff" intensity={isReplay ? 1.1 : 1.65} />
      <ambientLight intensity={isReplay ? 0.5 : 0.64} color={isReplay ? '#8EA4BA' : '#9AA4B2'} />
      <hemisphereLight
        args={[isReplay ? '#4A78A8' : '#9bcaff', '#302a28', isReplay ? 0.55 : 0.78]}
      />
      <directionalLight
        position={isReplay ? [7, 8, 6] : [8.5, 4.2, 5.5]}
        intensity={isReplay ? 1.7 : 2.7}
        color={isReplay ? '#DCE8F5' : '#ffb683'}
        castShadow={shadowsEnabled}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <directionalLight
        ref={rimLightRef}
        position={[-6.8, 3.0, -5.8]}
        intensity={sceneMode === 'attract' ? 2.15 : 1.9}
        color={sceneMode === 'attract' ? targetRimColor : '#72bafa'}
      />

      {/* Slate-Obsidian Procedural Topographic Terrain + Wireframe Contours */}
      <mesh geometry={terrainGeo} receiveShadow={shadowsEnabled}>
        <meshStandardMaterial color="#0C1015" roughness={0.95} metalness={0.08} />
      </mesh>
      <mesh geometry={terrainGeo} position={[0, 0.004, 0]}>
        <meshBasicMaterial color="#252D36" wireframe transparent opacity={0.55} />
      </mesh>

      {/* Minimal Ground Survey Grid */}
      <gridHelper args={[14, 28, '#262E38', '#151A20']} position={[0, 0.007, 0]} />

      {/* Custom GLSL Shader Lidar Scan Sweep */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
        <circleGeometry args={[16, 64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          ref={sweep}
          uniforms={lidarUniforms}
          vertexShader={LIDAR_VERTEX_SHADER}
          fragmentShader={LIDAR_FRAGMENT_SHADER}
        />
      </mesh>

      {/* Central Recon Pad Crosshair */}
      <group position={[0, 0.009, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.28, 1.31, 48]} />
          <meshBasicMaterial color="#E2B753" transparent opacity={0.28} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.38, 2.4, 64]} />
          <meshBasicMaterial color="#2A323B" transparent opacity={0.6} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
          <planeGeometry args={[0.025, 0.65]} />
          <meshBasicMaterial color="#7A838E" transparent opacity={0.3} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
          <planeGeometry args={[0.65, 0.025]} />
          <meshBasicMaterial color="#7A838E" transparent opacity={0.3} />
        </mesh>
      </group>

      {!isReplay && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
          <planeGeometry args={[1.45, 1.3]} />
          <shaderMaterial transparent depthWrite={false}
            vertexShader={`varying vec2 vUv;
              void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
            fragmentShader={`varying vec2 vUv;
              void main(){ float radius = length(vUv - 0.5);
                gl_FragColor = vec4(0.0, 0.0, 0.0, 0.76 * (1.0 - smoothstep(0.04, 0.5, radius))); }`} />
        </mesh>
      )}

      {/* 5 Minimal Hardware Survey Pylons */}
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
              <meshStandardMaterial color="#181C22" roughness={0.88} metalness={0.22} />
            </mesh>
            <mesh position={[0, 1.5, 0]} rotation={[0, 0, 0.14]} castShadow={shadowsEnabled}>
              <boxGeometry args={[2.9, 0.12, 2.05]} />
              <meshStandardMaterial color="#232A34" roughness={0.65} metalness={0.4} />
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
              <meshStandardMaterial color="#1B2027" roughness={0.82} />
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
            <meshStandardMaterial color="#191D24" roughness={0.88} />
          </mesh>
          <mesh position={[3.0, 0.45, -2.8]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[2.8, 0.9, 0.35]} />
            <meshStandardMaterial color="#191D24" roughness={0.88} />
          </mesh>
          <PerimeterAntenna position={[2.2, 0, 2.1]} shadowsEnabled={shadowsEnabled} phase={0.9} />
        </group>
      )}
    </group>
  );
}
