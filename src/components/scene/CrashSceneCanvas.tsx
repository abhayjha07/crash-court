import { useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OVERVIEW_CAMERA_PRESET } from '../../domain/scenePresets';
import type { ComponentId, CrashSitePose } from '../../domain/types';
import { CameraRig, type CameraFocusRequest } from './CameraRig';
import { CrashDiorama } from './CrashDiorama';
import { ProceduralDrone } from './ProceduralDrone';

interface CrashSceneCanvasProps {
  crashSitePose: CrashSitePose;
  selectedSubsystem: ComponentId;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  focusRequest: CameraFocusRequest;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
  onContextLost: () => void;
}

export default function CrashSceneCanvas({
  crashSitePose,
  selectedSubsystem,
  hoveredSubsystem,
  inspectedSubsystems,
  xrayMode,
  focusRequest,
  onSelectSubsystem,
  onHoverSubsystem,
  onContextLost,
}: CrashSceneCanvasProps) {
  const cleanupContextListenerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupContextListenerRef.current?.();
      cleanupContextListenerRef.current = null;
    };
  }, []);

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{
        position: OVERVIEW_CAMERA_PRESET.position,
        fov: 42,
        near: 0.1,
        far: 50,
      }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        cleanupContextListenerRef.current?.();
        const el = gl.domElement;
        const handleLost = (e: Event) => {
          e.preventDefault();
          onContextLost();
        };
        el.addEventListener('webglcontextlost', handleLost);
        cleanupContextListenerRef.current = () => {
          el.removeEventListener('webglcontextlost', handleLost);
        };
      }}
      onPointerMissed={() => onHoverSubsystem(null)}
    >
      <color attach="background" args={['#0B0F14']} />
      <fog attach="fog" args={['#0B0F14', 8, 22]} />

      <CrashDiorama environment={crashSitePose.environment} />

      <ProceduralDrone
        crashSitePose={crashSitePose}
        selectedSubsystem={selectedSubsystem}
        hoveredSubsystem={hoveredSubsystem}
        inspectedSubsystems={inspectedSubsystems}
        xrayMode={xrayMode}
        onSelectSubsystem={onSelectSubsystem}
        onHoverSubsystem={onHoverSubsystem}
      />

      <CameraRig
        focusRequest={focusRequest}
        crashRotationDeg={crashSitePose.rotationDeg}
      />
    </Canvas>
  );
}
