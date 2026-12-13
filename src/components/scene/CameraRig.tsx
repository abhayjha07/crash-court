import { type ComponentRef, useEffect, useLayoutEffect, useRef } from 'react';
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
  mode: 'attract' | 'wreckage' | 'replay';
  previewIndex?: number;
  focusRequest: CameraFocusRequest;
  crashRotationDeg: readonly [number, number, number];
  followDrone?: boolean;
  followPosition?: readonly [number, number, number];
  onYawChange?: (yawDeg: number) => void;
}

function setCameraZoom(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, zoom: number) {
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const FOLLOW_OFFSET = new THREE.Vector3(2.8, 2.0, 2.8);

export function CameraRig({
  mode,
  previewIndex = 0,
  focusRequest,
  crashRotationDeg,
  followDrone = false,
  followPosition,
  onYawChange,
}: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size, invalidate } = useThree();
  // Keep both paths visible as the telemetry drawer narrows the canvas.
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    setCameraZoom(camera, mode === 'replay' ? Math.min(1, aspect / 1.55) : 1);
    invalidate();
  }, [camera, mode, size.width, size.height, invalidate]);

  const isLerpingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const desiredPosRef = useRef(new THREE.Vector3(...focusRequest.preset.position));
  const desiredTargetRef = useRef(new THREE.Vector3(...focusRequest.preset.target));
  const prevFollowRef = useRef<THREE.Vector3 | null>(null);
  const latestFollowRef = useRef(new THREE.Vector3(0, 0.25, 0));

  // Mouse cursor parallax state (-1..1), purely ref-driven for 60fps
  const cursorTargetRef = useRef({ x: 0, y: 0 });
  const cursorSmoothRef = useRef({ x: 0, y: 0 });
  const attractPreviewAngleRef = useRef(0);
  const attractTargetVec = useRef(new THREE.Vector3());
  const attractRightVec = useRef(new THREE.Vector3());
  const reducedMotion = useRef(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reducedMotion.current = media.matches; };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const lastReportedYawRef = useRef(-999);

  useLayoutEffect(() => {
    if (followPosition) latestFollowRef.current.set(...followPosition);
  }, [followPosition]);

  useEffect(() => {
    if (mode !== 'attract') {
      return;
    }
    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      cursorTargetRef.current.x = Math.max(-1, Math.min(1, nx));
      cursorTargetRef.current.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [mode]);

  useEffect(() => {
    if (mode === 'attract') {
      isLerpingRef.current = false;
      return;
    }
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
    invalidate();
    isLerpingRef.current = true;
    prevFollowRef.current = null;
  }, [mode, focusRequest, crashRotationDeg, invalidate]);

  // Snap smoothly to follow offset in replay mode
  useEffect(() => {
    if (mode !== 'replay' || !followDrone) {
      prevFollowRef.current = null;
      return;
    }
    const target = latestFollowRef.current.clone();
    desiredTargetRef.current.copy(target);
    desiredPosRef.current.copy(target).add(FOLLOW_OFFSET);
    desiredPosRef.current.y = Math.max(0.6, desiredPosRef.current.y);
    invalidate();
    isLerpingRef.current = true;
    prevFollowRef.current = target.clone();
  }, [mode, followDrone, invalidate]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const controls = controlsRef.current;

    const reportYaw = (refTarget: THREE.Vector3) => {
      if (!onYawChange) return;
      const dx = camera.position.x - refTarget.x;
      const dz = camera.position.z - refTarget.z;
      const rawDeg = Math.atan2(dx, dz) * RAD_TO_DEG;
      const normalized = ((rawDeg % 360) + 360) % 360;
      if (Math.abs(normalized - lastReportedYawRef.current) > 0.2) {
        lastReportedYawRef.current = normalized;
        onYawChange(normalized);
      }
    };

    if (mode === 'attract') {
      const smoothAlpha = 1 - Math.exp(-4.5 * dt);
      cursorSmoothRef.current.x +=
        (cursorTargetRef.current.x - cursorSmoothRef.current.x) * smoothAlpha;
      cursorSmoothRef.current.y +=
        (cursorTargetRef.current.y - cursorSmoothRef.current.y) * smoothAlpha;

      const targetPreviewAngle = previewIndex * 0.65;
      attractPreviewAngleRef.current +=
        (targetPreviewAngle - attractPreviewAngleRef.current) * smoothAlpha;

      const angle = reducedMotion.current ? 0.45 :
        clock.getElapsedTime() * 0.11 +
        attractPreviewAngleRef.current +
        cursorSmoothRef.current.x * 0.24;
      const radius = (size.width / size.height) < 1 ? 3.5 : 2.35;
      const camY = reducedMotion.current ? 1.35 : 1.35 - cursorSmoothRef.current.y * 0.22;

      const desiredX = Math.sin(angle) * radius;
      const desiredZ = Math.cos(angle) * radius;

      camera.position.lerp(
        desiredPosRef.current.set(desiredX, camY, desiredZ),
        reducedMotion.current ? 1 : 1 - Math.exp(-4 * dt),
      );

      // Shift lookAt left of the drone so wreckage fills the right 60% heroically clear of left menu
      attractRightVec.current.set(Math.cos(angle), 0, -Math.sin(angle));
      attractTargetVec.current
        .set(0, 0.24, 0)
        .addScaledVector(attractRightVec.current, -Math.min(0.85, (size.width / size.height) * 0.5));
      camera.lookAt(attractTargetVec.current);

      if (controls) {
        controls.target.copy(attractTargetVec.current);
      }
      reportYaw(attractTargetVec.current);
      return;
    }

    if (!controls) {
      return;
    }

    if (isLerpingRef.current) {
      if (mode === 'replay' && followDrone) {
        desiredTargetRef.current.copy(latestFollowRef.current);
        desiredPosRef.current.copy(latestFollowRef.current).add(FOLLOW_OFFSET);
      }
      invalidate();
      const alpha = reducedMotion.current ? 1 : 1 - Math.exp(-7 * dt);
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
      reportYaw(controls.target);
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
          camera.position.setY(Math.max(0.35, camera.position.y));
          controls.update();
          prevFollowRef.current.copy(curr);
        }
      }
    }

    reportYaw(controls.target);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={mode !== 'attract'}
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
