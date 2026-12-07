import { useMemo } from 'react';
import * as THREE from 'three';
import type { EnvironmentKind } from '../../domain/types';

interface CrashDioramaProps {
  environment: EnvironmentKind;
  sceneMode: 'wreckage' | 'replay';
  shadowsEnabled: boolean;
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

function SkyDome({ sceneMode }: { sceneMode: 'wreckage' | 'replay' }) {
  const uniforms = useMemo(
    () => ({
      uHorizon: {
        value: new THREE.Color(sceneMode === 'wreckage' ? '#E8925A' : '#4A627A'),
      },
      uMid: {
        value: new THREE.Color(sceneMode === 'wreckage' ? '#8C6A5D' : '#2C3E55'),
      },
      uZenith: {
        value: new THREE.Color(sceneMode === 'wreckage' ? '#3B4C63' : '#182330'),
      },
    }),
    [sceneMode],
  );

  return (
    <mesh>
      <sphereGeometry args={[42, 32, 16]} />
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

const markerTextureCache = new Map<number, THREE.CanvasTexture>();

function getTentMarkerTexture(num: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const existing = markerTextureCache.get(num);
  if (existing) {
    return existing;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 60, 60);
  ctx.fillStyle = '#1f160e';
  ctx.font = 'bold 40px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 32, 35);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  markerTextureCache.set(num, texture);
  return texture;
}

function CrimeSceneTentMarker({
  num,
  position,
  rotationY = 0,
  shadowsEnabled,
}: {
  num: number;
  position: [number, number, number];
  rotationY?: number;
  shadowsEnabled: boolean;
}) {
  const texture = useMemo(() => getTentMarkerTexture(num), [num]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Front & Back Folded Yellow Tent Faces */}
      <mesh position={[0, 0.065, 0.035]} rotation={[-0.38, 0, 0]} castShadow={shadowsEnabled}>
        <boxGeometry args={[0.14, 0.14, 0.012]} />
        <meshStandardMaterial
          color="#eab308"
          map={texture ?? undefined}
          roughness={0.55}
        />
      </mesh>
      <mesh position={[0, 0.065, -0.035]} rotation={[0.38, Math.PI, 0]} castShadow={shadowsEnabled}>
        <boxGeometry args={[0.14, 0.14, 0.012]} />
        <meshStandardMaterial
          color="#eab308"
          map={texture ?? undefined}
          roughness={0.55}
        />
      </mesh>
    </group>
  );
}

function SafetyCone({
  position,
  shadowsEnabled,
}: {
  position: [number, number, number];
  shadowsEnabled: boolean;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.015, 0]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[0.22, 0.03, 0.22]} />
        <meshStandardMaterial color="#2b2118" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.14, 0]} castShadow={shadowsEnabled}>
        <coneGeometry args={[0.085, 0.24, 12]} />
        <meshStandardMaterial color="#E4572E" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.042, 0.056, 0.045, 12]} />
        <meshStandardMaterial color="#E8DCC2" roughness={0.55} />
      </mesh>
    </group>
  );
}

function LowPolyPine({
  position,
  scale = 1,
  shadowsEnabled,
}: {
  position: [number, number, number];
  scale?: number;
  shadowsEnabled: boolean;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.1, 0.14, 0.9, 8]} />
        <meshStandardMaterial color="#4a3525" roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow={shadowsEnabled}>
        <coneGeometry args={[0.68, 1.15, 7]} />
        <meshStandardMaterial color="#283d2b" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.85, 0]} castShadow={shadowsEnabled}>
        <coneGeometry args={[0.52, 0.95, 7]} />
        <meshStandardMaterial color="#324c35" roughness={0.88} />
      </mesh>
      <mesh position={[0, 2.38, 0]} castShadow={shadowsEnabled}>
        <coneGeometry args={[0.34, 0.72, 7]} />
        <meshStandardMaterial color="#3d5b3f" roughness={0.88} />
      </mesh>
    </group>
  );
}

export function CrashDiorama({
  environment,
  sceneMode,
  shadowsEnabled,
}: CrashDioramaProps) {
  const isWreckage = sceneMode === 'wreckage';

  return (
    <group>
      <SkyDome sceneMode={sceneMode} />

      {/* Golden-Hour vs Dusk Twilight Lighting */}
      <ambientLight intensity={isWreckage ? 0.36 : 0.46} color={isWreckage ? '#FFE5CC' : '#CBD5E1'} />
      <hemisphereLight
        args={[isWreckage ? '#E8925A' : '#6C8CB0', '#3A3128', isWreckage ? 0.45 : 0.42]}
      />
      <directionalLight
        position={isWreckage ? [8, 4.2, 6] : [7, 8, 6]}
        intensity={isWreckage ? 2.2 : 1.5}
        color={isWreckage ? '#FFB36B' : '#E6EEF8'}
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
      <directionalLight position={[-6, 5, -5]} intensity={0.75} color="#6C8CB0" />

      {/* Dry Earth / Gravel Survey Terrain */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[36, 36]} />
        <meshStandardMaterial color="#3A3128" roughness={0.96} metalness={0.03} />
      </mesh>

      {/* Faded Chalk Survey Grid */}
      <gridHelper args={[18, 36, '#5B4E40', '#483D32']} position={[0, 0.002, 0]} />

      {/* Landing / Survey Reference Circle & Faded Chalk H */}
      <group position={[0, 0.004, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsEnabled}>
          <circleGeometry args={[1.38, 12]} />
          <meshStandardMaterial color="#42372C" roughness={0.94} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
          <ringGeometry args={[1.24, 1.3, 32]} />
          <meshStandardMaterial color="#C9B99B" transparent opacity={0.35} roughness={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.22, 0.002, 0]}>
          <planeGeometry args={[0.07, 0.56]} />
          <meshStandardMaterial color="#E8DCC2" transparent opacity={0.25} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.22, 0.002, 0]}>
          <planeGeometry args={[0.07, 0.56]} />
          <meshStandardMaterial color="#E8DCC2" transparent opacity={0.25} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <planeGeometry args={[0.38, 0.07]} />
          <meshStandardMaterial color="#E8DCC2" transparent opacity={0.25} />
        </mesh>
      </group>

      {/* Ground Impact Scuff Mark under Wreckage */}
      <mesh rotation={[-Math.PI / 2, 0, 0.35]} position={[0.06, 0.007, -0.04]}>
        <circleGeometry args={[0.45, 14]} />
        <meshStandardMaterial color="#211A14" transparent opacity={0.74} roughness={1} />
      </mesh>

      {/* 5 Yellow Numbered Crime-Scene Tent Markers (1–5) */}
      <CrimeSceneTentMarker
        num={1}
        position={[1.05, 0, 0.95]}
        rotationY={-0.6}
        shadowsEnabled={shadowsEnabled}
      />
      <CrimeSceneTentMarker
        num={2}
        position={[-1.12, 0, 0.85]}
        rotationY={0.55}
        shadowsEnabled={shadowsEnabled}
      />
      <CrimeSceneTentMarker
        num={3}
        position={[1.18, 0, -0.92]}
        rotationY={-2.3}
        shadowsEnabled={shadowsEnabled}
      />
      <CrimeSceneTentMarker
        num={4}
        position={[-1.08, 0, -1.05]}
        rotationY={2.4}
        shadowsEnabled={shadowsEnabled}
      />
      <CrimeSceneTentMarker
        num={5}
        position={[0.18, 0, 1.48]}
        rotationY={0.12}
        shadowsEnabled={shadowsEnabled}
      />

      {/* Perimeter Environmental Props by Crash Site Environment */}
      {environment === 'shed_roof' && (
        <group>
          <group position={[-3.2, 0, -2.7]} rotation={[0, 0.35, 0]}>
            <mesh position={[0, 0.7, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
              <boxGeometry args={[2.6, 1.4, 1.8]} />
              <meshStandardMaterial color="#5A4B3E" roughness={0.85} metalness={0.15} />
            </mesh>
            <mesh position={[0, 1.5, 0]} rotation={[0, 0, 0.14]} castShadow={shadowsEnabled}>
              <boxGeometry args={[2.9, 0.14, 2.05]} />
              <meshStandardMaterial color="#7C5343" roughness={0.65} metalness={0.35} />
            </mesh>
          </group>
          <SafetyCone position={[2.3, 0, 2.0]} shadowsEnabled={shadowsEnabled} />
          <SafetyCone position={[-2.2, 0, 2.0]} shadowsEnabled={shadowsEnabled} />
        </group>
      )}

      {environment === 'delivery_pad' && (
        <group>
          <SafetyCone position={[2.1, 0, 2.1]} shadowsEnabled={shadowsEnabled} />
          <SafetyCone position={[-2.1, 0, 2.1]} shadowsEnabled={shadowsEnabled} />
          <SafetyCone position={[2.1, 0, -2.1]} shadowsEnabled={shadowsEnabled} />
          <SafetyCone position={[-2.1, 0, -2.1]} shadowsEnabled={shadowsEnabled} />
          <group position={[3.2, 0, -2.4]} rotation={[0, -0.45, 0]}>
            <mesh position={[0, 0.42, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
              <boxGeometry args={[1.1, 0.84, 0.85]} />
              <meshStandardMaterial color="#6B5139" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.86, 0]}>
              <boxGeometry args={[1.14, 0.06, 0.88]} />
              <meshStandardMaterial color="#D9A441" roughness={0.55} />
            </mesh>
          </group>
        </group>
      )}

      {environment === 'tree_line' && (
        <group>
          <LowPolyPine position={[-3.0, 0, -2.8]} scale={1.05} shadowsEnabled={shadowsEnabled} />
          <LowPolyPine position={[2.6, 0, -3.2]} scale={0.92} shadowsEnabled={shadowsEnabled} />
          <LowPolyPine position={[3.6, 0, -1.5]} scale={1.15} shadowsEnabled={shadowsEnabled} />
          <LowPolyPine position={[-3.8, 0, -0.9]} scale={0.85} shadowsEnabled={shadowsEnabled} />
          <SafetyCone position={[2.0, 0, 2.1]} shadowsEnabled={shadowsEnabled} />
          <SafetyCone position={[-2.0, 0, 2.1]} shadowsEnabled={shadowsEnabled} />
        </group>
      )}

      {environment === 'urban_courtyard' && (
        <group>
          <mesh position={[-3.0, 0.45, -2.8]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[2.8, 0.9, 0.35]} />
            <meshStandardMaterial color="#594E44" roughness={0.88} />
          </mesh>
          <mesh position={[3.0, 0.45, -2.8]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[2.8, 0.9, 0.35]} />
            <meshStandardMaterial color="#594E44" roughness={0.88} />
          </mesh>
          <SafetyCone position={[2.1, 0, 2.0]} shadowsEnabled={shadowsEnabled} />
          <SafetyCone position={[-2.1, 0, 2.0]} shadowsEnabled={shadowsEnabled} />
        </group>
      )}
    </group>
  );
}
