import { useEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { interpolateTelemetryFrame, projectTrajectoryToScene } from '../../domain/replayMath';
import { OVERVIEW_CAMERA_PRESET } from '../../domain/scenePresets';
import type { CaseData, ComponentId } from '../../domain/types';
import { CameraRig, type CameraFocusRequest } from './CameraRig';
import { CrashDiorama } from './CrashDiorama';
import { FlightReplayLayer } from './FlightReplayLayer';
import { ProceduralDrone, computeDroneRestElevation } from './ProceduralDrone';

interface CrashSceneCanvasProps {
  caseData: CaseData;
  sceneMode: 'wreckage' | 'replay';
  currentTimeSec: number;
  showGpsTrack: boolean;
  followDrone: boolean;
  showVerdictMarkers: boolean;
  selectedSubsystem: ComponentId;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  focusRequest: CameraFocusRequest;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
  onJumpToTime: (t: number) => void;
  onContextLost: () => void;
}

export default function CrashSceneCanvas({
  caseData,
  sceneMode,
  currentTimeSec,
  showGpsTrack,
  followDrone,
  showVerdictMarkers,
  selectedSubsystem,
  hoveredSubsystem,
  inspectedSubsystems,
  xrayMode,
  focusRequest,
  onSelectSubsystem,
  onHoverSubsystem,
  onJumpToTime,
  onContextLost,
}: CrashSceneCanvasProps) {
  const cleanupContextListenerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupContextListenerRef.current?.();
      cleanupContextListenerRef.current = null;
    };
  }, []);

  const projection = useMemo(
    () => projectTrajectoryToScene(caseData.frames),
    [caseData.frames],
  );

  const followPosition = useMemo<[number, number, number]>(() => {
    if (sceneMode !== 'replay') {
      return [0, 0.25, 0];
    }
    const frame = interpolateTelemetryFrame(caseData.frames, currentTimeSec);
    const pt = projection.projectPoint(frame.truePos);
    const minY = computeDroneRestElevation(frame.attitudeDeg);
    return [pt[0], Math.max(minY, pt[1]), pt[2]];
  }, [sceneMode, caseData.frames, currentTimeSec, projection]);

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{
        position: OVERVIEW_CAMERA_PRESET.position,
        fov: 42,
        near: 0.1,
        far: 80,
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
      <fog
        attach="fog"
        args={sceneMode === 'replay' ? ['#0B0F14', 18, 52] : ['#0B0F14', 8, 22]}
      />

      <CrashDiorama environment={caseData.crashSitePose.environment} />

      {sceneMode === 'wreckage' ? (
        <ProceduralDrone
          crashSitePose={caseData.crashSitePose}
          selectedSubsystem={selectedSubsystem}
          hoveredSubsystem={hoveredSubsystem}
          inspectedSubsystems={inspectedSubsystems}
          xrayMode={xrayMode}
          onSelectSubsystem={onSelectSubsystem}
          onHoverSubsystem={onHoverSubsystem}
        />
      ) : (
        <FlightReplayLayer
          caseData={caseData}
          projection={projection}
          currentTimeSec={currentTimeSec}
          showGpsTrack={showGpsTrack}
          showVerdictMarkers={showVerdictMarkers}
          selectedSubsystem={selectedSubsystem}
          hoveredSubsystem={hoveredSubsystem}
          inspectedSubsystems={inspectedSubsystems}
          xrayMode={xrayMode}
          onSelectSubsystem={onSelectSubsystem}
          onHoverSubsystem={onHoverSubsystem}
          onJumpToTime={onJumpToTime}
        />
      )}

      <CameraRig
        mode={sceneMode}
        focusRequest={focusRequest}
        crashRotationDeg={caseData.crashSitePose.rotationDeg}
        followDrone={followDrone}
        followPosition={followPosition}
      />
    </Canvas>
  );
}
