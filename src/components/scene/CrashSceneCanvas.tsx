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
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  qualityMode: 'high' | 'low';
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
  qualityMode,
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

  const shadowsEnabled = qualityMode === 'high';

  return (
    <Canvas
      shadows={shadowsEnabled}
      dpr={shadowsEnabled ? [1, 1.5] : 1}
      camera={{
        position: OVERVIEW_CAMERA_PRESET.position,
        fov: 42,
        near: 0.1,
        far: 90,
      }}
      gl={{ antialias: shadowsEnabled, powerPreference: 'high-performance' }}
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
      <color
        attach="background"
        args={[sceneMode === 'replay' ? '#243242' : '#73584A']}
      />
      <fog
        attach="fog"
        args={sceneMode === 'replay' ? ['#2A3B4E', 18, 54] : ['#73584A', 12, 34]}
      />

      <CrashDiorama
        environment={caseData.crashSitePose.environment}
        sceneMode={sceneMode}
        shadowsEnabled={shadowsEnabled}
      />

      {sceneMode === 'wreckage' ? (
        <ProceduralDrone
          crashSitePose={caseData.crashSitePose}
          selectedSubsystem={selectedSubsystem}
          hoveredSubsystem={hoveredSubsystem}
          inspectedSubsystems={inspectedSubsystems}
          xrayMode={xrayMode}
          shadowsEnabled={shadowsEnabled}
          showInspectionPulse={true}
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
          shadowsEnabled={shadowsEnabled}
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
