import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

const motors = [
  { id: 'M1', x: 0.34, z: 0.34, phase: 0.45 },
  { id: 'M2', x: -0.34, z: 0.34, phase: -0.6 },
  { id: 'M3', x: 0.34, z: -0.34, phase: 1.05 },
  { id: 'M4', x: -0.34, z: -0.34, phase: -0.25 },
];

// Swept, tapered blade pairs share one indexed mesh. Angles illustrate replay time, not measured RPM.
function bladePair() {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const span = 0.012 + 0.17 * t;
      const width = 0.008 + 0.016 * Math.sin(Math.PI * t);
      for (const edge of [-1, 1]) {
        vertices.push(
          side * span,
          edge * width * (0.4 - 0.33 * t),
          side * (edge * width + t * t * 0.027),
        );
      }
      if (i > 0) {
        const k = vertices.length / 3 - 4;
        indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface RotorProps {
  shadows: boolean;
  xray: boolean;
  time?: number;
  highlight: { emissive: string; emissiveIntensity: number };
}

export function RotorAssembly({ shadows, highlight, xray, time }: RotorProps) {
  const geometry = useMemo(
    () => ({
      arm: new THREE.BoxGeometry(0.041, 0.027, Math.hypot(0.34, 0.34)),
      drum: new THREE.CylinderGeometry(0.039, 0.044, 0.038, 24),
      winding: new THREE.CylinderGeometry(0.041, 0.041, 0.011, 24),
      bearing: new THREE.CylinderGeometry(0.015, 0.019, 0.018, 12),
      blades: bladePair(),
    }),
    [],
  );
  const materials = useMemo(() => {
    const tint = { emissive: highlight.emissive, emissiveIntensity: highlight.emissiveIntensity };
    return {
      carbon: new THREE.MeshStandardMaterial({
        color: '#394954',
        roughness: 0.65,
        transparent: xray,
        opacity: xray ? 0.2 : 1,
        depthWrite: !xray,
        ...tint,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: '#b2c3cf',
        metalness: 0.64,
        roughness: 0.29,
        ...tint,
      }),
      copper: new THREE.MeshStandardMaterial({
        color: '#fa9958',
        metalness: 0.45,
        roughness: 0.32,
        ...tint,
      }),
      blades: new THREE.MeshStandardMaterial({
        color: '#546472',
        side: THREE.DoubleSide,
        roughness: 0.42,
        ...tint,
      }),
    };
  }, [highlight.emissive, highlight.emissiveIntensity, xray]);
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry]);
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  return motors.map(({ id, x, z, phase }) => (
    <group key={id}>
      <mesh
        geometry={geometry.arm}
        material={materials.carbon}
        castShadow={shadows && !xray}
        position={[x / 2, 0.025, z / 2]}
        rotation={[0, Math.atan2(x, z), 0]}
      />
      <group position={[x, 0.052, z]}>
        <mesh geometry={geometry.drum} material={materials.metal} castShadow={shadows} />
        <mesh position={[0, 0.007, 0]} geometry={geometry.winding} material={materials.copper} />
        <mesh position={[0, 0.028, 0]} geometry={geometry.bearing} material={materials.copper} />
        <mesh
          position={[0, 0.026, 0]}
          rotation={[0, phase + Math.sign(x * z) * (time ?? 0) * 28, 0]}
          geometry={geometry.blades}
          material={materials.blades}
          castShadow={shadows}
        />
      </group>
    </group>
  ));
}
