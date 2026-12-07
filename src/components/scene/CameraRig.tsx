import { type ComponentRef, useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CameraFocusPreset } from '../../domain/scenePresets';
import { computeDroneRestElevation } from './ProceduralDrone';

export interface CameraFocusRequest {
  seq: number;
  preset: CameraFocusPreset;
  applyDroneTilt: boolean;
}

interface CameraRigProps {
  focusRequest: CameraFocusRequest;
  crashRotationDeg: readonly [number, number, number];
}

const DEG_TO_RAD = Math.PI / 180;

export function CameraRig({ focusRequest, crashRotationDeg }: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();

  const isLerpingRef = useRef(false);
  const desiredPosRef = useRef(new THREE.Vector3(...focusRequest.preset.position));
  const desiredTargetRef = useRef(new THREE.Vector3(...focusRequest.preset.target));

  useEffect(() => {
    const { preset, applyDroneTilt } = focusRequest;
    const targetVec = new THREE.Vector3(...preset.target);
    const posVec = new THREE.Vector3(...preset.position);

    if (applyDroneTilt) {
      const restY = computeDroneRestElevation(crashRotationDeg);
      const pivot = new THREE.Vector3(0, restY, 0);
      const euler = new THREE.Euler(
        crashRotationDeg[1] * DEG_TO_RAD,
        crashRotationDeg[2] * DEG_TO_RAD,
        -crashRotationDeg[0] * DEG_TO_RAD,
      );

      // Transform subsystem target relative to the tilted drone pivot
      const localTarget = targetVec.clone().sub(pivot).applyEuler(euler).add(pivot);
      const offset = posVec.clone().sub(targetVec);
      targetVec.copy(localTarget);
      posVec.copy(localTarget).add(offset);
      posVec.y = Math.max(0.35, posVec.y);
    }

    desiredPosRef.current.copy(posVec);
    desiredTargetRef.current.copy(targetVec);
    isLerpingRef.current = true;
  }, [focusRequest, crashRotationDeg]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls || !isLerpingRef.current) {
      return;
    }

    const alpha = 1 - Math.exp(-7 * Math.min(delta, 0.1));
    camera.position.lerp(desiredPosRef.current, alpha);
    controls.target.lerp(desiredTargetRef.current, alpha);
    controls.update();

    const posDone = camera.position.distanceTo(desiredPosRef.current) < 0.015;
    const targetDone = controls.target.distanceTo(desiredTargetRef.current) < 0.015;
    if (posDone && targetDone) {
      camera.position.copy(desiredPosRef.current);
      controls.target.copy(desiredTargetRef.current);
      controls.update();
      isLerpingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={0.75}
      maxDistance={8.5}
      maxPolarAngle={Math.PI / 2 - 0.06}
      onStart={() => {
        // Cancel animated lerp immediately so user drag/zoom never fights controls
        isLerpingRef.current = false;
      }}
    />
  );
}
