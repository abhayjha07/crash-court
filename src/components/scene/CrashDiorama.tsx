import type { EnvironmentKind } from '../../domain/types';

interface CrashDioramaProps {
  environment: EnvironmentKind;
}

function SafetyCone({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.015, 0]} receiveShadow>
        <boxGeometry args={[0.22, 0.03, 0.22]} />
        <meshStandardMaterial color="#1e293b" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.14, 0]} castShadow>
        <coneGeometry args={[0.085, 0.24, 12]} />
        <meshStandardMaterial color="#ea580c" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.042, 0.056, 0.045, 12]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
      </mesh>
    </group>
  );
}

function LowPolyPine({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.14, 0.9, 8]} />
        <meshStandardMaterial color="#3f2e21" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <coneGeometry args={[0.68, 1.15, 7]} />
        <meshStandardMaterial color="#143a2b" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.85, 0]} castShadow>
        <coneGeometry args={[0.52, 0.95, 7]} />
        <meshStandardMaterial color="#1b4d38" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.38, 0]} castShadow>
        <coneGeometry args={[0.34, 0.72, 7]} />
        <meshStandardMaterial color="#215e45" roughness={0.85} />
      </mesh>
    </group>
  );
}

export function CrashDiorama({ environment }: CrashDioramaProps) {
  return (
    <group>
      {/* Studio / Avionics Inspection Lighting */}
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#38BDF8', '#0B0F14', 0.32]} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-5, 4, -4]} intensity={0.6} color="#38BDF8" />

      {/* Ground Survey Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#0d141d" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Coordinate Survey Grid */}
      <gridHelper args={[16, 32, '#1e293b', '#131c26']} position={[0, 0.002, 0]} />

      {/* Landing / Inspection Reference Pad */}
      <group position={[0, 0.004, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.35, 8]} />
          <meshStandardMaterial color="#151d28" roughness={0.88} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
          <ringGeometry args={[1.22, 1.28, 32]} />
          <meshStandardMaterial color="#334155" roughness={0.8} />
        </mesh>
        {/* Pad H Markings */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.22, 0.002, 0]}>
          <planeGeometry args={[0.07, 0.56]} />
          <meshStandardMaterial color="#38BDF8" transparent opacity={0.28} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.22, 0.002, 0]}>
          <planeGeometry args={[0.07, 0.56]} />
          <meshStandardMaterial color="#38BDF8" transparent opacity={0.28} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <planeGeometry args={[0.38, 0.07]} />
          <meshStandardMaterial color="#38BDF8" transparent opacity={0.28} />
        </mesh>
      </group>

      {/* Subtle Ground Impact Scuff Mark under Wreckage */}
      <mesh rotation={[-Math.PI / 2, 0, 0.35]} position={[0.06, 0.007, -0.04]}>
        <circleGeometry args={[0.42, 14]} />
        <meshStandardMaterial color="#070a0e" transparent opacity={0.65} roughness={1} />
      </mesh>

      {/* Perimeter Environmental Props by Crash Site Environment */}
      {environment === 'shed_roof' && (
        <group>
          {/* Low-poly metal agricultural shed corner on perimeter */}
          <group position={[-3.1, 0, -2.6]} rotation={[0, 0.35, 0]}>
            <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.6, 1.4, 1.8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.75} metalness={0.3} />
            </mesh>
            <mesh position={[0, 1.5, 0]} rotation={[0, 0, 0.14]} castShadow>
              <boxGeometry args={[2.9, 0.14, 2.05]} />
              <meshStandardMaterial color="#475569" roughness={0.55} metalness={0.5} />
            </mesh>
          </group>
          <SafetyCone position={[2.2, 0, 1.9]} />
          <SafetyCone position={[-2.1, 0, 2.0]} />
          <SafetyCone position={[2.4, 0, -1.8]} />
        </group>
      )}

      {environment === 'delivery_pad' && (
        <group>
          <SafetyCone position={[2.0, 0, 2.0]} />
          <SafetyCone position={[-2.0, 0, 2.0]} />
          <SafetyCone position={[2.0, 0, -2.0]} />
          <SafetyCone position={[-2.0, 0, -2.0]} />
          {/* Logistics Cargo Crate on Perimeter */}
          <group position={[3.2, 0, -2.4]} rotation={[0, -0.45, 0]}>
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.1, 0.84, 0.85]} />
              <meshStandardMaterial color="#273244" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.86, 0]}>
              <boxGeometry args={[1.14, 0.06, 0.88]} />
              <meshStandardMaterial color="#38BDF8" roughness={0.5} />
            </mesh>
          </group>
        </group>
      )}

      {environment === 'tree_line' && (
        <group>
          <LowPolyPine position={[-3.0, 0, -2.8]} scale={1.05} />
          <LowPolyPine position={[2.6, 0, -3.2]} scale={0.92} />
          <LowPolyPine position={[3.6, 0, -1.5]} scale={1.15} />
          <LowPolyPine position={[-3.8, 0, -0.9]} scale={0.85} />
          <SafetyCone position={[1.9, 0, 2.1]} />
          <SafetyCone position={[-1.9, 0, 2.1]} />
        </group>
      )}

      {environment === 'urban_courtyard' && (
        <group>
          <mesh position={[-3.0, 0.45, -2.8]} castShadow receiveShadow>
            <boxGeometry args={[2.8, 0.9, 0.35]} />
            <meshStandardMaterial color="#1f2937" roughness={0.85} />
          </mesh>
          <mesh position={[3.0, 0.45, -2.8]} castShadow receiveShadow>
            <boxGeometry args={[2.8, 0.9, 0.35]} />
            <meshStandardMaterial color="#1f2937" roughness={0.85} />
          </mesh>
          <SafetyCone position={[2.0, 0, 2.0]} />
          <SafetyCone position={[-2.0, 0, 2.0]} />
        </group>
      )}
    </group>
  );
}
