import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { interpolateTelemetryFrame, type TrajectoryProjection } from '../../domain/replayMath';
import { OVERVIEW_CAMERA_PRESET } from '../../domain/scenePresets';
import type { CaseData, ComponentId } from '../../domain/types';
import { CameraRig, type CameraFocusRequest } from './CameraRig';
import { CrashDiorama } from './CrashDiorama';
import { CrashEffects } from './CrashEffects';
import { FlightReplayLayer } from './FlightReplayLayer';
import { ProceduralDrone, computeDroneRestElevation } from './ProceduralDrone';

interface CrashSceneCanvasProps {
  caseData: CaseData;
  sceneMode: 'attract' | 'wreckage' | 'replay';
  previewIndex?: number;
  currentTimeSec: number;
  showGpsTrack: boolean;
  followDrone: boolean;
  showVerdictMarkers: boolean;
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  qualityMode: 'high' | 'low';
  projection: TrajectoryProjection;
  focusRequest: CameraFocusRequest;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
  onJumpToTime: (t: number) => void;
  onYawChange?: (yawDeg: number) => void;
  onContextLost: () => void;
}

export default function CrashSceneCanvas({
  caseData,
  sceneMode,
  previewIndex = 0,
  currentTimeSec,
  showGpsTrack,
  followDrone,
  showVerdictMarkers,
  selectedSubsystem,
  hoveredSubsystem,
  inspectedSubsystems,
  xrayMode,
  qualityMode,
  projection,
  focusRequest,
  onSelectSubsystem,
  onHoverSubsystem,
  onJumpToTime,
  onYawChange,
  onContextLost,
}: CrashSceneCanvasProps) {
  const [markerHost, setMarkerHost] = useState<HTMLDivElement | null>(null);
  const markerPortal = useMemo(() => (markerHost ? { current: markerHost } : undefined), [markerHost]);
  const cleanupContextListenerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupContextListenerRef.current?.();
      cleanupContextListenerRef.current = null;
    };
  }, []);

  const replayFrame = useMemo(
    () => (sceneMode === 'replay' ? interpolateTelemetryFrame(caseData.frames, currentTimeSec) : null),
    [caseData.frames, currentTimeSec, sceneMode],
  );
  const followPosition = useMemo(() => {
    if (!replayFrame) return undefined;
    const pt = projection.projectPoint(replayFrame.truePos);
    const rotation =
      replayFrame.t >= caseData.impactSec ? caseData.crashSitePose.rotationDeg : replayFrame.attitudeDeg;
    pt[1] = Math.max(computeDroneRestElevation(rotation), pt[1]);
    return pt;
  }, [replayFrame, caseData, projection]);

  const shadowsEnabled = qualityMode === 'high';
  const restElevation = computeDroneRestElevation(caseData.crashSitePose.rotationDeg);

  return (
    <div className="relative h-full w-full">
      {/* Keep Drei's imperative HTML nodes outside React-managed Canvas children. */}
      <div ref={setMarkerHost} className="pointer-events-none absolute inset-0 z-10" />
      {markerPortal && (
        <Canvas
          frameloop={sceneMode === 'replay' ? 'demand' : 'always'}
          shadows={shadowsEnabled ? 'percentage' : false}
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
          <color attach="background" args={[sceneMode === 'replay' ? '#0C1219' : '#12161D']} />
          <fogExp2
            attach="fog"
            args={[
              sceneMode === 'replay' ? '#0E151D' : '#161B22',
              sceneMode === 'replay' ? 0.036 : 0.068,
            ]}
          />

          <CrashDiorama
            environment={caseData.crashSitePose.environment}
            sceneMode={sceneMode}
            shadowsEnabled={shadowsEnabled}
            previewIndex={previewIndex}
          />

          {!replayFrame || !followPosition ? (
            <>
              <ProceduralDrone
                crashSitePose={caseData.crashSitePose}
                selectedSubsystem={selectedSubsystem}
                hoveredSubsystem={hoveredSubsystem}
                inspectedSubsystems={inspectedSubsystems}
                xrayMode={xrayMode && sceneMode === 'wreckage'}
                shadowsEnabled={shadowsEnabled}
                showInspectionPulse={sceneMode === 'wreckage'}
                interactive={sceneMode === 'wreckage'}
                isDamagedState={true}
                onSelectSubsystem={onSelectSubsystem}
                onHoverSubsystem={onHoverSubsystem}
              />
              <CrashEffects origin={[0.06, restElevation, 0.04]} />
            </>
          ) : (
            <FlightReplayLayer
              markerPortal={markerPortal}
              caseData={caseData}
              projection={projection}
              interpFrame={replayFrame}
              droneRenderPos={followPosition}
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
            previewIndex={previewIndex}
            focusRequest={focusRequest}
            crashRotationDeg={caseData.crashSitePose.rotationDeg}
            followDrone={followDrone}
            followPosition={followPosition}
            onYawChange={onYawChange}
          />
        </Canvas>
      )}
    </div>
  );
}
