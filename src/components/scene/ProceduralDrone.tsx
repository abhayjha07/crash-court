import { useEffect, useRef } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ComponentId, CrashSitePose } from '../../domain/types';

interface ProceduralDroneProps {
  crashSitePose: CrashSitePose;
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  shadowsEnabled?: boolean;
  overridePosition?: readonly [number, number, number];
  overrideRotationDeg?: readonly [number, number, number];
  rotorsSpinning?: boolean;
  scale?: number;
  showInspectionPulse?: boolean;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
}

const DEG_TO_RAD = Math.PI / 180;

const MOTOR_ARMS: ReadonlyArray<{
  id: string;
  angleRad: number;
  x: number;
  z: number;
  propSpinRad: number;
}> = [
  { id: 'M1', angleRad: Math.PI / 4, x: 0.34, z: 0.34, propSpinRad: 0.45 },
  { id: 'M2', angleRad: -Math.PI / 4, x: -0.34, z: 0.34, propSpinRad: -0.6 },
  { id: 'M3', angleRad: (3 * Math.PI) / 4, x: 0.34, z: -0.34, propSpinRad: 1.05 },
  { id: 'M4', angleRad: -(3 * Math.PI) / 4, x: -0.34, z: -0.34, propSpinRad: -0.25 },
];

const PULSE_RINGS: ReadonlyArray<{
  id: ComponentId;
  position: [number, number, number];
  rotation: [number, number, number];
  inner: number;
  outer: number;
}> = [
  {
    id: 'propellers',
    position: [0.34, 0.095, 0.34],
    rotation: [-Math.PI / 2, 0, 0],
    inner: 0.14,
    outer: 0.19,
  },
  {
    id: 'gps_module',
    position: [0, 0.27, -0.05],
    rotation: [-Math.PI / 2, 0, 0],
    inner: 0.085,
    outer: 0.125,
  },
  {
    id: 'flight_controller',
    position: [0, 0.092, 0],
    rotation: [-Math.PI / 2, 0, 0],
    inner: 0.09,
    outer: 0.13,
  },
  {
    id: 'telemetry_radio',
    position: [-0.21, 0.1, 0.03],
    rotation: [0, -Math.PI / 2, 0],
    inner: 0.075,
    outer: 0.11,
  },
  {
    id: 'battery',
    position: [0, -0.125, 0],
    rotation: [-Math.PI / 2, 0, 0],
    inner: 0.1,
    outer: 0.14,
  },
];

export function computeDroneRestElevation(rotationDeg: readonly [number, number, number]): number {
  const rollRad = rotationDeg[0] * DEG_TO_RAD;
  const pitchRad = rotationDeg[1] * DEG_TO_RAD;
  return 0.22 + Math.abs(Math.sin(rollRad)) * 0.22 + Math.abs(Math.sin(pitchRad)) * 0.14;
}

export function ProceduralDrone({
  crashSitePose,
  selectedSubsystem,
  hoveredSubsystem,
  inspectedSubsystems,
  xrayMode,
  shadowsEnabled = true,
  overridePosition,
  overrideRotationDeg,
  rotorsSpinning = false,
  scale = 1,
  showInspectionPulse = true,
  onSelectSubsystem,
  onHoverSubsystem,
}: ProceduralDroneProps) {
  const rotorRefs = useRef<Array<THREE.Group | null>>([]);
  const pulseMeshRefs = useRef<Array<THREE.Mesh | null>>([]);

  useEffect(() => {
    document.body.style.cursor = hoveredSubsystem ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredSubsystem]);

  useFrame(({ clock }, delta) => {
    if (rotorsSpinning) {
      const step = Math.min(delta, 0.05) * 28;
      for (let i = 0; i < rotorRefs.current.length; i += 1) {
        const grp = rotorRefs.current[i];
        if (grp) {
          grp.rotation.y += i % 2 === 0 ? step : -step;
        }
      }
    }

    if (showInspectionPulse) {
      const elapsed = clock.getElapsedTime();
      for (let i = 0; i < PULSE_RINGS.length; i += 1) {
        const mesh = pulseMeshRefs.current[i];
        const cfg = PULSE_RINGS[i];
        if (!mesh || !cfg) {
          continue;
        }
        const inspected = inspectedSubsystems.has(cfg.id);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (inspected) {
          mesh.scale.setScalar(0.92);
          mat.color.set('#5E7F5A');
          mat.opacity = 0.28;
        } else {
          const wave = Math.sin(elapsed * 3.1 + i * 0.8);
          mesh.scale.setScalar(1 + 0.14 * wave);
          mat.color.set('#E4572E');
          mat.opacity = 0.45 + 0.35 * wave;
        }
      }
    }
  });

  const activeRotation = overrideRotationDeg ?? crashSitePose.rotationDeg;
  const rollRad = activeRotation[0] * DEG_TO_RAD;
  const pitchRad = activeRotation[1] * DEG_TO_RAD;
  const yawRad = activeRotation[2] * DEG_TO_RAD;
  const restY = computeDroneRestElevation(activeRotation);
  const pos: [number, number, number] = overridePosition
    ? [overridePosition[0], overridePosition[1], overridePosition[2]]
    : [0, restY, 0];

  const bindInteractions = (id: ComponentId) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onSelectSubsystem(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      onHoverSubsystem(id);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      onHoverSubsystem(null);
    },
  });

  const highlightFor = (id: ComponentId) => {
    const isSelected = selectedSubsystem === id;
    const isHovered = hoveredSubsystem === id;
    const isInspected = inspectedSubsystems.has(id);
    return {
      emissive: isHovered
        ? '#E4572E'
        : isSelected
          ? '#D9A441'
          : isInspected
            ? '#5E7F5A'
            : '#000000',
      emissiveIntensity: isHovered ? 0.48 : isSelected ? 0.42 : isInspected ? 0.1 : 0,
    };
  };

  const chassisOpacity = xrayMode ? 0.16 : 1;

  return (
    <group position={pos} rotation={[pitchRad, yawRad, -rollRad]} scale={scale}>
      {/* Non-clickable Outer Chassis & Landing Skids (fade in X-Ray mode) */}
      <group>
        <mesh position={[0, 0.07, 0]} castShadow={shadowsEnabled && !xrayMode}>
          <boxGeometry args={[0.32, 0.018, 0.42]} />
          <meshStandardMaterial
            color={xrayMode ? '#524436' : '#292420'}
            roughness={0.6}
            metalness={0.28}
            transparent={xrayMode}
            opacity={chassisOpacity}
            depthWrite={!xrayMode}
          />
        </mesh>

        <mesh position={[0, -0.02, 0]} castShadow={shadowsEnabled && !xrayMode}>
          <boxGeometry args={[0.3, 0.016, 0.4]} />
          <meshStandardMaterial
            color={xrayMode ? '#524436' : '#292420'}
            roughness={0.6}
            metalness={0.28}
            transparent={xrayMode}
            opacity={chassisOpacity}
            depthWrite={!xrayMode}
          />
        </mesh>

        {/* Warm Brass Wireframe Chassis Helper in X-Ray mode */}
        {xrayMode && (
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.325, 0.105, 0.425]} />
            <meshBasicMaterial color="#D9A441" wireframe transparent opacity={0.42} />
          </mesh>
        )}

        {/* 4 Brass/Steel Frame Standoffs */}
        {[
          [-0.12, 0.025, -0.15],
          [0.12, 0.025, -0.15],
          [-0.12, 0.025, 0.15],
          [0.12, 0.025, 0.15],
        ].map((p, idx) => (
          <mesh key={idx} position={[p[0]!, p[1]!, p[2]!]}>
            <cylinderGeometry args={[0.008, 0.008, 0.085, 8]} />
            <meshStandardMaterial
              color="#A88B59"
              metalness={0.65}
              roughness={0.35}
              transparent={xrayMode}
              opacity={xrayMode ? 0.35 : 1}
            />
          </mesh>
        ))}

        {/* Dual Landing Skids */}
        {[-0.16, 0.16].map((xPos, idx) => (
          <group key={idx}>
            <mesh position={[xPos, -0.11, -0.1]} rotation={[0, 0, xPos > 0 ? -0.18 : 0.18]}>
              <cylinderGeometry args={[0.009, 0.009, 0.18, 8]} />
              <meshStandardMaterial
                color="#3b322a"
                transparent={xrayMode}
                opacity={xrayMode ? 0.25 : 1}
                depthWrite={!xrayMode}
              />
            </mesh>
            <mesh position={[xPos, -0.11, 0.1]} rotation={[0, 0, xPos > 0 ? -0.18 : 0.18]}>
              <cylinderGeometry args={[0.009, 0.009, 0.18, 8]} />
              <meshStandardMaterial
                color="#3b322a"
                transparent={xrayMode}
                opacity={xrayMode ? 0.25 : 1}
                depthWrite={!xrayMode}
              />
            </mesh>
            <mesh position={[xPos * 1.1, -0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.44, 8]} />
              <meshStandardMaterial
                color="#4d4238"
                transparent={xrayMode}
                opacity={xrayMode ? 0.25 : 1}
                depthWrite={!xrayMode}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* 1. PROPELLERS & MOTORS */}
      <group {...bindInteractions('propellers')}>
        {MOTOR_ARMS.map((arm, armIdx) => {
          const armLength = 0.46;
          return (
            <group key={arm.id}>
              <mesh
                position={[arm.x * 0.52, 0.025, arm.z * 0.52]}
                rotation={[0, -arm.angleRad, 0]}
                castShadow={shadowsEnabled}
              >
                <boxGeometry args={[0.028, 0.02, armLength]} />
                <meshStandardMaterial
                  color="#3D342C"
                  roughness={0.55}
                  metalness={0.35}
                  {...highlightFor('propellers')}
                />
              </mesh>

              <mesh position={[arm.x, 0.052, arm.z]} castShadow={shadowsEnabled}>
                <cylinderGeometry args={[0.04, 0.044, 0.045, 16]} />
                <meshStandardMaterial
                  color="#6B5B4A"
                  metalness={0.65}
                  roughness={0.35}
                  {...highlightFor('propellers')}
                />
              </mesh>

              <mesh position={[arm.x, 0.044, arm.z]}>
                <cylinderGeometry args={[0.042, 0.042, 0.012, 16]} />
                <meshStandardMaterial
                  color="#D9A441"
                  metalness={0.75}
                  roughness={0.3}
                  {...highlightFor('propellers')}
                />
              </mesh>

              <group
                ref={(el) => {
                  rotorRefs.current[armIdx] = el;
                }}
                position={[arm.x, 0.082, arm.z]}
                rotation={[0, arm.propSpinRad, 0]}
              >
                <mesh castShadow={shadowsEnabled}>
                  <boxGeometry args={[0.36, 0.006, 0.032]} />
                  <meshStandardMaterial
                    color="#1E1813"
                    roughness={0.48}
                    metalness={0.2}
                    {...highlightFor('propellers')}
                  />
                </mesh>
                <mesh position={[0, 0.008, 0]}>
                  <coneGeometry args={[0.014, 0.02, 10]} />
                  <meshStandardMaterial
                    color="#C9B99B"
                    metalness={0.65}
                    roughness={0.35}
                    {...highlightFor('propellers')}
                  />
                </mesh>
                {rotorsSpinning && (
                  <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <circleGeometry args={[0.185, 20]} />
                    <meshBasicMaterial
                      color="#D9A441"
                      transparent
                      opacity={0.16}
                      depthWrite={false}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                )}
              </group>
            </group>
          );
        })}
      </group>

      {/* 2. GPS MODULE */}
      <group position={[0, 0.08, -0.05]} {...bindInteractions('gps_module')}>
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.022, 0.026, 0.024, 12]} />
          <meshStandardMaterial
            color="#5C4F41"
            metalness={0.45}
            roughness={0.45}
            {...highlightFor('gps_module')}
          />
        </mesh>
        <mesh position={[0, 0.095, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.008, 0.008, 0.16, 10]} />
          <meshStandardMaterial
            color="#3D342C"
            roughness={0.5}
            {...highlightFor('gps_module')}
          />
        </mesh>
        <mesh position={[0, 0.18, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.068, 0.072, 0.026, 20]} />
          <meshStandardMaterial
            color="#2B231D"
            roughness={0.45}
            metalness={0.2}
            {...highlightFor('gps_module')}
          />
        </mesh>
        <mesh position={[0, 0.196, 0.025]}>
          <boxGeometry args={[0.016, 0.005, 0.04]} />
          <meshStandardMaterial color="#E8DCC2" {...highlightFor('gps_module')} />
        </mesh>
      </group>

      {/* 3. FLIGHT CONTROLLER / IMU */}
      <group position={[0, 0.025, 0]} {...bindInteractions('flight_controller')}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[0.16, 0.016, 0.16]} />
          <meshStandardMaterial
            color="#264729"
            roughness={0.52}
            metalness={0.22}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        <mesh position={[0, 0.014, 0.015]}>
          <boxGeometry args={[0.048, 0.012, 0.048]} />
          <meshStandardMaterial
            color="#1B1612"
            roughness={0.42}
            metalness={0.35}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        <mesh position={[-0.038, 0.012, -0.032]}>
          <boxGeometry args={[0.036, 0.008, 0.036]} />
          <meshStandardMaterial
            color="#2D251E"
            roughness={0.45}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        <mesh position={[0.055, 0.013, 0.055]}>
          <sphereGeometry args={[0.009, 10, 10]} />
          <meshStandardMaterial
            color={selectedSubsystem === 'flight_controller' ? '#D9A441' : '#6B5B4A'}
            emissive={selectedSubsystem === 'flight_controller' ? '#D9A441' : '#000000'}
            emissiveIntensity={selectedSubsystem === 'flight_controller' ? 0.85 : 0}
          />
        </mesh>
      </group>

      {/* 4. TELEMETRY RADIO */}
      <group position={[-0.175, 0.045, 0.04]} {...bindInteractions('telemetry_radio')}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[0.042, 0.032, 0.095]} />
          <meshStandardMaterial
            color="#3D342C"
            roughness={0.48}
            metalness={0.4}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
        <mesh position={[-0.015, 0.024, -0.025]}>
          <cylinderGeometry args={[0.009, 0.009, 0.018, 10]} />
          <meshStandardMaterial
            color="#D9A441"
            metalness={0.8}
            roughness={0.3}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
        <mesh position={[-0.015, 0.125, -0.025]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.005, 0.007, 0.19, 8]} />
          <meshStandardMaterial
            color="#1E1813"
            roughness={0.55}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
      </group>

      {/* 5. BATTERY & POWER */}
      <group position={[0, -0.075, 0]} {...bindInteractions('battery')}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[0.145, 0.072, 0.25]} />
          <meshStandardMaterial
            color="#3A3128"
            roughness={0.62}
            metalness={0.15}
            {...highlightFor('battery')}
          />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.152, 0.076, 0.035]} />
          <meshStandardMaterial color="#1A1612" roughness={0.82} {...highlightFor('battery')} />
        </mesh>
        <mesh position={[0.04, 0.012, 0.14]}>
          <boxGeometry args={[0.032, 0.022, 0.032]} />
          <meshStandardMaterial color="#D9A441" roughness={0.42} {...highlightFor('battery')} />
        </mesh>
      </group>

      {/* Pulsing Evidence-Orange Rings on Uninspected Parts (Fade to quiet Forest on Inspected) */}
      {showInspectionPulse &&
        PULSE_RINGS.map((ring, idx) => (
          <mesh
            key={ring.id}
            ref={(el) => {
              pulseMeshRefs.current[idx] = el;
            }}
            position={ring.position}
            rotation={ring.rotation}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSubsystem(ring.id);
            }}
          >
            <ringGeometry args={[ring.inner, ring.outer, 24]} />
            <meshBasicMaterial
              color="#E4572E"
              transparent
              opacity={0.65}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ))}
    </group>
  );
}
