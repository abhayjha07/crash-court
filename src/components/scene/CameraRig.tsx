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
  mode: 'wreckage' | 'replay';
  focusRequest: CameraFocusRequest;
  crashRotationDeg: readonly [number, number, number];
  followDrone?: boolean;
  followPosition?: readonly [number, number, number];
}

const DEG_TO_RAD = Math.PI / 180;
const FOLLOW_OFFSET = new THREE.Vector3(2.8, 2.0, 2.8);

export function CameraRig({
  mode,
  focusRequest,
  crashRotationDeg,
  followDrone = false,
  followPosition,
}: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();

  const isLerpingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const desiredPosRef = useRef(new THREE.Vector3(...focusRequest.preset.position));
  const desiredTargetRef = useRef(new THREE.Vector3(...focusRequest.preset.target));
  const prevFollowRef = useRef<THREE.Vector3 | null>(null);
  const latestFollowRef = useRef(new THREE.Vector3(0, 0.25, 0));

  if (followPosition) {
    latestFollowRef.current.set(followPosition[0], followPosition[1], followPosition[2]);
  }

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

      const localTarget = targetVec.clone().sub(pivot).applyEuler(euler).add(pivot);
      const offset = posVec.clone().sub(targetVec);
      targetVec.copy(localTarget);
      posVec.copy(localTarget).add(offset);
      posVec.y = Math.max(0.35, posVec.y);
    }

    desiredPosRef.current.copy(posVec);
    desiredTargetRef.current.copy(targetVec);
    isLerpingRef.current = true;
    prevFollowRef.current = null;
  }, [focusRequest, crashRotationDeg]);

  // When toggling Follow Drone on, gently snap to follow offset around current drone position
  useEffect(() => {
    if (mode !== 'replay' || !followDrone) {
      prevFollowRef.current = null;
      return;
    }
    const target = latestFollowRef.current.clone();
    desiredTargetRef.current.copy(target);
    desiredPosRef.current.copy(target).add(FOLLOW_OFFSET);
    desiredPosRef.current.y = Math.max(0.6, desiredPosRef.current.y);
    isLerpingRef.current = true;
    prevFollowRef.current = target.clone();
  }, [mode, followDrone]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) {
      return;
    }

    if (isLerpingRef.current) {
      const alpha = 1 - Math.exp(-7 * Math.min(delta, 0.1));
      camera.position.lerp(desiredPosRef.current, alpha);
      controls.target.lerp(desiredTargetRef.current, alpha);
      controls.update();

      const posDone = camera.position.distanceTo(desiredPosRef.current) < 0.02;
      const targetDone = controls.target.distanceTo(desiredTargetRef.current) < 0.02;
      if (posDone && targetDone) {
        camera.position.copy(desiredPosRef.current);
        controls.target.copy(desiredTargetRef.current);
        controls.update();
        isLerpingRef.current = false;
        if (mode === 'replay' && followDrone) {
          prevFollowRef.current = latestFollowRef.current.clone();
        }
      }
      return;
    }

    if (mode === 'replay' && followDrone && !isDraggingRef.current) {
      const curr = latestFollowRef.current;
      if (!prevFollowRef.current) {
        prevFollowRef.current = curr.clone();
      } else {
        const deltaMove = curr.clone().sub(prevFollowRef.current);
        if (deltaMove.lengthSq() > 1e-8) {
          camera.position.add(deltaMove);
          controls.target.add(deltaMove);
          camera.position.y = Math.max(0.35, camera.position.y);
          controls.update();
          prevFollowRef.current.copy(curr);
        }
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={0.75}
      maxDistance={mode === 'replay' ? 30 : 8.5}
      maxPolarAngle={Math.PI / 2 - 0.06}
      onStart={() => {
        isLerpingRef.current = false;
        isDraggingRef.current = true;
      }}
      onEnd={() => {
        isDraggingRef.current = false;
        if (mode === 'replay' && followDrone) {
          prevFollowRef.current = latestFollowRef.current.clone();
        }
      }}
    />
  );
}
