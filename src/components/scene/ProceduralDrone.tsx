import { useEffect, useRef } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ComponentId, CrashSitePose } from '../../domain/types';

interface ProceduralDroneProps {
  crashSitePose: CrashSitePose;
  selectedSubsystem: ComponentId;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  overridePosition?: readonly [number, number, number];
  overrideRotationDeg?: readonly [number, number, number];
  rotorsSpinning?: boolean;
  scale?: number;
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
  overridePosition,
  overrideRotationDeg,
  rotorsSpinning = false,
  scale = 1,
  onSelectSubsystem,
  onHoverSubsystem,
}: ProceduralDroneProps) {
  const rotorRefs = useRef<Array<THREE.Group | null>>([]);

  useEffect(() => {
    document.body.style.cursor = hoveredSubsystem ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredSubsystem]);

  useFrame((_, delta) => {
    if (!rotorsSpinning) {
      return;
    }
    const step = Math.min(delta, 0.05) * 28;
    for (let i = 0; i < rotorRefs.current.length; i += 1) {
      const grp = rotorRefs.current[i];
      if (grp) {
        grp.rotation.y += i % 2 === 0 ? step : -step;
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
      emissive: isSelected || isHovered ? '#38BDF8' : isInspected ? '#0e7490' : '#000000',
      emissiveIntensity: isSelected ? 0.55 : isHovered ? 0.35 : isInspected ? 0.1 : 0,
    };
  };

  const chassisOpacity = xrayMode ? 0.16 : 1;

  return (
    <group position={pos} rotation={[pitchRad, yawRad, -rollRad]} scale={scale}>
      {/* Non-clickable Outer Carbon Chassis & Landing Skids (fade in X-Ray mode) */}
      <group>
        {/* Top Deck Plate */}
        <mesh position={[0, 0.07, 0]} castShadow={!xrayMode}>
          <boxGeometry args={[0.32, 0.018, 0.42]} />
          <meshStandardMaterial
            color="#1e293b"
            roughness={0.55}
            metalness={0.35}
            transparent={xrayMode}
            opacity={chassisOpacity}
            depthWrite={!xrayMode}
          />
        </mesh>

        {/* Bottom Deck Plate */}
        <mesh position={[0, -0.02, 0]} castShadow={!xrayMode}>
          <boxGeometry args={[0.3, 0.016, 0.4]} />
          <meshStandardMaterial
            color="#1e293b"
            roughness={0.55}
            metalness={0.35}
            transparent={xrayMode}
            opacity={chassisOpacity}
            depthWrite={!xrayMode}
          />
        </mesh>

        {/* Wireframe frame silhouette helper in X-Ray mode */}
        {xrayMode && (
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.325, 0.105, 0.425]} />
            <meshBasicMaterial color="#38BDF8" wireframe transparent opacity={0.28} />
          </mesh>
        )}

        {/* 4 Aluminum Frame Standoffs */}
        {[
          [-0.12, 0.025, -0.15],
          [0.12, 0.025, -0.15],
          [-0.12, 0.025, 0.15],
          [0.12, 0.025, 0.15],
        ].map((pos, idx) => (
          <mesh key={idx} position={[pos[0]!, pos[1]!, pos[2]!]}>
            <cylinderGeometry args={[0.008, 0.008, 0.085, 8]} />
            <meshStandardMaterial
              color="#64748b"
              metalness={0.7}
              roughness={0.3}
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
                color="#334155"
                transparent={xrayMode}
                opacity={xrayMode ? 0.25 : 1}
                depthWrite={!xrayMode}
              />
            </mesh>
            <mesh position={[xPos, -0.11, 0.1]} rotation={[0, 0, xPos > 0 ? -0.18 : 0.18]}>
              <cylinderGeometry args={[0.009, 0.009, 0.18, 8]} />
              <meshStandardMaterial
                color="#334155"
                transparent={xrayMode}
                opacity={xrayMode ? 0.25 : 1}
                depthWrite={!xrayMode}
              />
            </mesh>
            <mesh position={[xPos * 1.1, -0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.44, 8]} />
              <meshStandardMaterial
                color="#475569"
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
              {/* Carbon Arm Tube */}
              <mesh
                position={[arm.x * 0.52, 0.025, arm.z * 0.52]}
                rotation={[0, -arm.angleRad, 0]}
                castShadow
              >
                <boxGeometry args={[0.028, 0.02, armLength]} />
                <meshStandardMaterial
                  color="#334155"
                  roughness={0.5}
                  metalness={0.4}
                  {...highlightFor('propellers')}
                />
              </mesh>

              {/* Motor Mount & Brushless Bell */}
              <mesh position={[arm.x, 0.052, arm.z]} castShadow>
                <cylinderGeometry args={[0.04, 0.044, 0.045, 16]} />
                <meshStandardMaterial
                  color="#64748b"
                  metalness={0.7}
                  roughness={0.3}
                  {...highlightFor('propellers')}
                />
              </mesh>

              {/* Rotor Stator Accent Band */}
              <mesh position={[arm.x, 0.044, arm.z]}>
                <cylinderGeometry args={[0.042, 0.042, 0.012, 16]} />
                <meshStandardMaterial
                  color="#94a3b8"
                  metalness={0.8}
                  roughness={0.25}
                  {...highlightFor('propellers')}
                />
              </mesh>

              {/* Two-Blade Propeller + Hub Spinner + Optional Rotor Blur Disc */}
              <group
                ref={(el) => {
                  rotorRefs.current[armIdx] = el;
                }}
                position={[arm.x, 0.082, arm.z]}
                rotation={[0, arm.propSpinRad, 0]}
              >
                <mesh castShadow>
                  <boxGeometry args={[0.36, 0.006, 0.032]} />
                  <meshStandardMaterial
                    color="#0f172a"
                    roughness={0.45}
                    metalness={0.2}
                    {...highlightFor('propellers')}
                  />
                </mesh>
                <mesh position={[0, 0.008, 0]}>
                  <coneGeometry args={[0.014, 0.02, 10]} />
                  <meshStandardMaterial
                    color="#94a3b8"
                    metalness={0.7}
                    roughness={0.3}
                    {...highlightFor('propellers')}
                  />
                </mesh>
                {rotorsSpinning && (
                  <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <circleGeometry args={[0.185, 20]} />
                    <meshBasicMaterial
                      color="#38BDF8"
                      transparent
                      opacity={0.14}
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

      {/* 2. GPS MODULE (Mast + Circular GNSS Puck) */}
      <group position={[0, 0.08, -0.05]} {...bindInteractions('gps_module')}>
        {/* Mast Base */}
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.022, 0.026, 0.024, 12]} />
          <meshStandardMaterial
            color="#475569"
            metalness={0.5}
            roughness={0.4}
            {...highlightFor('gps_module')}
          />
        </mesh>
        {/* Carbon Mast Stalk */}
        <mesh position={[0, 0.095, 0]} castShadow>
          <cylinderGeometry args={[0.008, 0.008, 0.16, 10]} />
          <meshStandardMaterial
            color="#334155"
            roughness={0.45}
            {...highlightFor('gps_module')}
          />
        </mesh>
        {/* GNSS Puck */}
        <mesh position={[0, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.068, 0.072, 0.026, 20]} />
          <meshStandardMaterial
            color="#1e293b"
            roughness={0.4}
            metalness={0.25}
            {...highlightFor('gps_module')}
          />
        </mesh>
        {/* Heading Indicator Accent */}
        <mesh position={[0, 0.196, 0.025]}>
          <boxGeometry args={[0.016, 0.005, 0.04]} />
          <meshStandardMaterial
            color="#cbd5e1"
            {...highlightFor('gps_module')}
          />
        </mesh>
      </group>

      {/* 3. FLIGHT CONTROLLER / IMU (Internal PCB Stack) */}
      <group position={[0, 0.025, 0]} {...bindInteractions('flight_controller')}>
        {/* Main Green/Dark PCB */}
        <mesh castShadow>
          <boxGeometry args={[0.16, 0.016, 0.16]} />
          <meshStandardMaterial
            color="#14532d"
            roughness={0.5}
            metalness={0.25}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        {/* MEMS IMU / Gyro Package */}
        <mesh position={[0, 0.014, 0.015]}>
          <boxGeometry args={[0.048, 0.012, 0.048]} />
          <meshStandardMaterial
            color="#0f172a"
            roughness={0.4}
            metalness={0.4}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        {/* MCU Chip */}
        <mesh position={[-0.038, 0.012, -0.032]}>
          <boxGeometry args={[0.036, 0.008, 0.036]} />
          <meshStandardMaterial
            color="#1e293b"
            roughness={0.4}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        {/* Status LED (Cyan when selected/inspected, muted slate otherwise) */}
        <mesh position={[0.055, 0.013, 0.055]}>
          <sphereGeometry args={[0.009, 10, 10]} />
          <meshStandardMaterial
            color={selectedSubsystem === 'flight_controller' ? '#38BDF8' : '#64748b'}
            emissive={selectedSubsystem === 'flight_controller' ? '#38BDF8' : '#000000'}
            emissiveIntensity={selectedSubsystem === 'flight_controller' ? 0.9 : 0}
          />
        </mesh>
      </group>

      {/* 4. TELEMETRY RADIO (Side Module + SMA Dipole Whip Antenna) */}
      <group position={[-0.175, 0.045, 0.04]} {...bindInteractions('telemetry_radio')}>
        {/* Radio Transceiver Body */}
        <mesh castShadow>
          <boxGeometry args={[0.042, 0.032, 0.095]} />
          <meshStandardMaterial
            color="#334155"
            roughness={0.45}
            metalness={0.45}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
        {/* SMA Brass Collar */}
        <mesh position={[-0.015, 0.024, -0.025]}>
          <cylinderGeometry args={[0.009, 0.009, 0.018, 10]} />
          <meshStandardMaterial
            color="#ca8a04"
            metalness={0.8}
            roughness={0.3}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
        {/* Vertical 915 MHz Dipole Antenna */}
        <mesh position={[-0.015, 0.125, -0.025]} castShadow>
          <cylinderGeometry args={[0.005, 0.007, 0.19, 8]} />
          <meshStandardMaterial
            color="#0f172a"
            roughness={0.5}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
      </group>

      {/* 5. BATTERY & POWER (Underslung 4S LiPo Pack + XT60 Connector) */}
      <group position={[0, -0.075, 0]} {...bindInteractions('battery')}>
        {/* 4S LiPo Pack */}
        <mesh castShadow>
          <boxGeometry args={[0.145, 0.072, 0.25]} />
          <meshStandardMaterial
            color="#334155"
            roughness={0.6}
            metalness={0.15}
            {...highlightFor('battery')}
          />
        </mesh>
        {/* Retention Strap */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.152, 0.076, 0.035]} />
          <meshStandardMaterial
            color="#0f172a"
            roughness={0.8}
            {...highlightFor('battery')}
          />
        </mesh>
        {/* XT60 Yellow Connector Accent */}
        <mesh position={[0.04, 0.012, 0.14]}>
          <boxGeometry args={[0.032, 0.022, 0.032]} />
          <meshStandardMaterial
            color="#eab308"
            roughness={0.4}
            {...highlightFor('battery')}
          />
        </mesh>
      </group>
    </group>
  );
}
