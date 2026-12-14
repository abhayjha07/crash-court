import { RotorAssembly } from './RotorAssembly';
import { useEffect, useRef } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ComponentId, CrashSitePose } from '../../domain/types';
import { computeCrashFlickerIntensity } from './crashFlicker';

interface ProceduralDroneProps {
  crashSitePose: CrashSitePose;
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  shadowsEnabled?: boolean;
  overridePosition?: readonly [number, number, number];
  overrideRotationDeg?: readonly [number, number, number];
  replayTime?: number;
  showInspectionPulse?: boolean;
  interactive?: boolean;
  isDamagedState?: boolean;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
}

const DEG_TO_RAD = Math.PI / 180;

const PULSE_RINGS: ReadonlyArray<{
  id: ComponentId;
  position: [number, number, number];
  rotation: [number, number, number];
  outer: number;
}> = [
  {
    id: 'propellers',
    position: [0.34, 0.095, 0.34],
    rotation: [-Math.PI / 2, 0, 0],
    outer: 0.19,
  },
  {
    id: 'gps_module',
    position: [0, 0.27, -0.05],
    rotation: [-Math.PI / 2, 0, 0],
    outer: 0.125,
  },
  {
    id: 'flight_controller',
    position: [0, 0.092, 0],
    rotation: [-Math.PI / 2, 0, 0],
    outer: 0.13,
  },
  {
    id: 'telemetry_radio',
    position: [-0.21, 0.1, 0.03],
    rotation: [0, -Math.PI / 2, 0],
    outer: 0.11,
  },
  {
    id: 'battery',
    position: [0, -0.125, 0],
    rotation: [-Math.PI / 2, 0, 0],
    outer: 0.14,
  },
];

export function computeDroneRestElevation(rotationDeg: readonly [number, number, number]): number {
  // Use the lowest rotated skid or rotor envelope as a visual ground contact.
  const [roll, pitch, yaw] = rotationDeg;
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(
    new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(pitch * DEG_TO_RAD, yaw * DEG_TO_RAD, -roll * DEG_TO_RAD))
      .invert(),
  );
  const skid = 0.176 * Math.abs(up.x) + 0.19 * up.y + 0.22 * Math.abs(up.z) + 0.01;
  const rotor = 0.34 * (Math.abs(up.x) + Math.abs(up.z)) - 0.078 * up.y + 0.184 * Math.hypot(up.x, up.z);
  return Math.max(skid, rotor) + 0.012;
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
  replayTime,
  showInspectionPulse = true,
  interactive = true,
  isDamagedState = true,
  onSelectSubsystem,
  onHoverSubsystem,
}: ProceduralDroneProps) {
  const pulseMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const brokenLedRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    document.body.style.cursor = interactive && hoveredSubsystem ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [interactive, hoveredSubsystem]);

  useFrame(({ clock }) => {
    const elapsed = replayTime ?? clock.elapsedTime;
    const led = brokenLedRef.current;
    if (led) {
      const mat = led.material as THREE.MeshStandardMaterial;
      if (isDamagedState) {
        const flicker = computeCrashFlickerIntensity(elapsed);
        const lit = flicker > 0.35;
        mat.color.set(lit ? '#FF4D1A' : '#3A1812');
        mat.emissive.set('#FF4D1A');
        mat.emissiveIntensity = flicker * 2.4;
      } else {
        mat.color.set('#3FB950');
        mat.emissive.set('#3FB950');
        mat.emissiveIntensity = 0.9;
      }
    }

    if (showInspectionPulse) {
      for (let i = 0; i < PULSE_RINGS.length; i += 1) {
        const mesh = pulseMeshRefs.current[i];
        const cfg = PULSE_RINGS[i];
        if (!mesh || !cfg) {
          continue;
        }
        const inspected = inspectedSubsystems.has(cfg.id);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (selectedSubsystem === cfg.id || hoveredSubsystem === cfg.id) {
          mesh.scale.setScalar(1.08);
          mat.color.set(selectedSubsystem === cfg.id ? '#ffcf69' : '#9adfff');
          mat.opacity = 0.92;
        } else if (xrayMode || inspected) {
          mesh.scale.setScalar(0.9);
          mat.color.set(inspected ? '#3FB950' : '#90d9ff');
          mat.opacity = 0.16;
        } else {
          const wave = Math.sin(elapsed * 3.1 + i * 0.8);
          mesh.scale.setScalar(1 + 0.14 * wave);
          mat.color.set('#FF4D1A');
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

  const bindInteractions = (id: ComponentId) =>
    interactive
      ? {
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
        }
      : {};

  const highlightFor = (id: ComponentId) => {
    const isSelected = interactive && selectedSubsystem === id;
    const isHovered = interactive && hoveredSubsystem === id;
    const isInspected = interactive && inspectedSubsystems.has(id);
    return {
      emissive: isHovered ? '#FF4D1A' : isSelected ? '#E2B753' : isInspected ? '#3FB950' : '#000000',
      emissiveIntensity: isHovered ? 0.52 : isSelected ? 0.45 : isInspected ? 0.12 : 0,
    };
  };

  return (
    <group position={pos} rotation={[pitchRad, yawRad, -rollRad]}>
      {/* Non-clickable Outer Carbon Chassis & Landing Skids */}
      <group>
        {xrayMode ? (
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.32, 0.105, 0.42]} />
            <meshBasicMaterial color="#90d9ff" wireframe transparent opacity={0.38} depthWrite={false} />
          </mesh>
        ) : (
          <>
            <mesh position={[0, 0.07, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
              <boxGeometry args={[0.32, 0.018, 0.42]} />
              <meshStandardMaterial color="#33404c" roughness={0.55} metalness={0.35} />
            </mesh>
            <mesh position={[0, -0.02, 0]} castShadow={shadowsEnabled}>
              <boxGeometry args={[0.3, 0.016, 0.4]} />
              <meshStandardMaterial color="#28303d" roughness={0.55} metalness={0.35} />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={side} position={[0.111 * side, 0.08, 0]}>
                <mesh>
                  <boxGeometry args={[0.008, 0.002, 0.245]} />
                  <meshStandardMaterial color="#e8aa54" />
                </mesh>
                {[-0.155, 0.155].map((z) => (
                  <mesh key={z} position={[0, 0, z]}>
                    <cylinderGeometry args={[0.012, 0.012, 0.006, 6]} />
                    <meshStandardMaterial color="#b8c5cf" metalness={0.67} roughness={0.32} />
                  </mesh>
                ))}
              </group>
            ))}
            {[-2, -1, 0, 1, 2].map((i) => (
              <mesh key={i} position={[0, 0.08, 0.123 + i * 0.018]}>
                <boxGeometry args={[0.108, 0.003, 0.009]} />
                <meshStandardMaterial color="#0b1015" />
              </mesh>
            ))}
          </>
        )}

        {/* 4 Aluminum Frame Standoffs */}
        {[
          [-0.12, 0.025, -0.15],
          [0.12, 0.025, -0.15],
          [-0.12, 0.025, 0.15],
          [0.12, 0.025, 0.15],
        ].map((p, idx) => (
          <mesh key={idx} position={[p[0]!, p[1]!, p[2]!]}>
            <cylinderGeometry args={[0.008, 0.008, 0.085, 8]} />
            <meshStandardMaterial
              color="#7A838E"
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
                color="#242930"
                transparent={xrayMode}
                opacity={xrayMode ? 0.25 : 1}
                depthWrite={!xrayMode}
              />
            </mesh>
            <mesh position={[xPos, -0.11, 0.1]} rotation={[0, 0, xPos > 0 ? -0.18 : 0.18]}>
              <cylinderGeometry args={[0.009, 0.009, 0.18, 8]} />
              <meshStandardMaterial
                color="#242930"
                transparent={xrayMode}
                opacity={xrayMode ? 0.25 : 1}
                depthWrite={!xrayMode}
              />
            </mesh>
            <mesh position={[xPos * 1.1, -0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.44, 8]} />
              <meshStandardMaterial
                color="#2D3540"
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
        <RotorAssembly
          shadows={shadowsEnabled}
          xray={xrayMode}
          time={replayTime}
          highlight={highlightFor('propellers')}
        />
      </group>

      {/* 2. GPS MODULE */}
      <group position={[0, 0.08, -0.05]} {...bindInteractions('gps_module')}>
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.022, 0.026, 0.024, 12]} />
          <meshStandardMaterial
            color="#4B5563"
            metalness={0.5}
            roughness={0.4}
            {...highlightFor('gps_module')}
          />
        </mesh>
        <mesh position={[0, 0.095, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.008, 0.008, 0.16, 10]} />
          <meshStandardMaterial color="#242930" roughness={0.5} {...highlightFor('gps_module')} />
        </mesh>
        <mesh position={[0, 0.18, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.068, 0.072, 0.026, 20]} />
          <meshStandardMaterial
            color="#1A1F26"
            roughness={0.42}
            metalness={0.25}
            {...highlightFor('gps_module')}
          />
        </mesh>
        <mesh position={[0, 0.194, 0]}>
          <cylinderGeometry args={[0.052, 0.056, 0.006, 32]} />
          <meshStandardMaterial color="#cdd6dc" roughness={0.63} {...highlightFor('gps_module')} />
        </mesh>
        <mesh position={[0, 0.199, 0.025]}>
          <boxGeometry args={[0.016, 0.005, 0.04]} />
          <meshStandardMaterial color="#234459" {...highlightFor('gps_module')} />
        </mesh>
      </group>

      {/* 3. FLIGHT CONTROLLER / IMU + FLICKERING DAMAGED LED */}
      <group position={[0, 0.025, 0]} {...bindInteractions('flight_controller')}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[0.16, 0.016, 0.16]} />
          <meshStandardMaterial
            color={xrayMode ? '#169784' : '#176b58'}
            roughness={0.52}
            metalness={0.22}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        <mesh position={[0, 0.014, 0.015]}>
          <boxGeometry args={[0.048, 0.012, 0.048]} />
          <meshStandardMaterial
            color="#111419"
            roughness={0.42}
            metalness={0.35}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        <mesh position={[-0.038, 0.012, -0.032]}>
          <boxGeometry args={[0.036, 0.008, 0.036]} />
          <meshStandardMaterial
            color="#1F242C"
            roughness={0.45}
            {...highlightFor('flight_controller')}
          />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side} position={[0.063 * side, 0.011, -0.015]}>
            <mesh>
              <boxGeometry args={[0.012, 0.01, 0.086]} />
              <meshStandardMaterial color="#181d22" />
            </mesh>
            <mesh position={[0, 0.006, 0]}>
              <boxGeometry args={[0.005, 0.004, 0.077]} />
              <meshStandardMaterial color="#e7bc69" metalness={0.5} roughness={0.3} />
            </mesh>
          </group>
        ))}
        <mesh ref={brokenLedRef} position={[0.055, 0.015, 0.055]}>
          <sphereGeometry args={[0.011, 10, 10]} />
          <meshStandardMaterial color="#FF4D1A" emissive="#FF4D1A" emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* 4. TELEMETRY RADIO */}
      <group position={[-0.175, 0.045, 0.04]} {...bindInteractions('telemetry_radio')}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[0.042, 0.032, 0.095]} />
          <meshStandardMaterial
            color="#262C35"
            roughness={0.48}
            metalness={0.4}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
        <mesh position={[-0.015, 0.024, -0.025]}>
          <cylinderGeometry args={[0.009, 0.009, 0.018, 10]} />
          <meshStandardMaterial
            color="#E2B753"
            metalness={0.8}
            roughness={0.28}
            {...highlightFor('telemetry_radio')}
          />
        </mesh>
        <mesh position={[-0.015, 0.125, -0.025]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.005, 0.007, 0.19, 8]} />
          <meshStandardMaterial color="#14181F" roughness={0.55} {...highlightFor('telemetry_radio')} />
        </mesh>
      </group>

      {/* 5. BATTERY & POWER */}
      <group position={[0, -0.075, 0]} {...bindInteractions('battery')}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[0.145, 0.072, 0.25]} />
          <meshStandardMaterial
            color="#222730"
            roughness={0.6}
            metalness={0.2}
            {...highlightFor('battery')}
          />
        </mesh>
        {[-0.072, 0.072].map((z) => (
          <mesh key={z} position={[0, 0, z]}>
            <boxGeometry args={[0.152, 0.076, 0.024]} />
            <meshStandardMaterial color="#111419" roughness={0.82} {...highlightFor('battery')} />
          </mesh>
        ))}
        <mesh position={[0.04, 0.012, 0.14]}>
          <boxGeometry args={[0.032, 0.022, 0.032]} />
          <meshStandardMaterial color="#E2B753" roughness={0.42} {...highlightFor('battery')} />
        </mesh>
      </group>

      {/* Pulsing Recon Orange Rings on Uninspected Parts */}
      {showInspectionPulse &&
        PULSE_RINGS.map((ring, idx) => (
          <mesh
            key={ring.id}
            renderOrder={xrayMode || selectedSubsystem === ring.id ? 3 : 0}
            ref={(el) => {
              pulseMeshRefs.current[idx] = el;
            }}
            position={ring.position}
            rotation={ring.rotation}
            onClick={(e) => {
              e.stopPropagation();
              if (interactive) {
                onSelectSubsystem(ring.id);
              }
            }}
          >
            <ringGeometry args={[ring.outer - 0.006, ring.outer, 48]} />
            <meshBasicMaterial
              color="#FF4D1A"
              transparent
              opacity={0.65}
              depthTest={!xrayMode && selectedSubsystem !== ring.id}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ))}
    </group>
  );
}
