import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import type { TrajectoryProjection } from '../../domain/replayMath';
import { buildPostVerdictMarkers, interpolateTelemetryFrame } from '../../domain/replayMath';
import type { CaseData, ComponentId } from '../../domain/types';
import { ProceduralDrone, computeDroneRestElevation } from './ProceduralDrone';

interface FlightReplayLayerProps {
  caseData: CaseData;
  projection: TrajectoryProjection;
  currentTimeSec: number;
  showGpsTrack: boolean;
  showVerdictMarkers: boolean;
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  xrayMode: boolean;
  shadowsEnabled: boolean;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
  onJumpToTime: (t: number) => void;
}

export function FlightReplayLayer({
  caseData,
  projection,
  currentTimeSec,
  showGpsTrack,
  showVerdictMarkers,
  selectedSubsystem,
  hoveredSubsystem,
  inspectedSubsystems,
  xrayMode,
  shadowsEnabled,
  onSelectSubsystem,
  onHoverSubsystem,
  onJumpToTime,
}: FlightReplayLayerProps) {
  const interpFrame = useMemo(
    () => interpolateTelemetryFrame(caseData.frames, currentTimeSec),
    [caseData.frames, currentTimeSec],
  );

  const isImpacted = currentTimeSec >= caseData.impactSec - 0.02;
  const activeRotDeg = isImpacted ? caseData.crashSitePose.rotationDeg : interpFrame.attitudeDeg;
  const minClearanceY = computeDroneRestElevation(activeRotDeg);

  const trueScenePos = projection.projectPoint(interpFrame.truePos);
  const gpsScenePos = projection.projectPoint(interpFrame.gpsPos);

  const droneRenderPos: [number, number, number] = [
    trueScenePos[0],
    Math.max(minClearanceY, trueScenePos[1]),
    trueScenePos[2],
  ];

  // Traversed trails up to currentTimeSec
  const { traversedTrue, traversedGps } = useMemo(() => {
    const tPts: [number, number, number][] = [];
    const gPts: [number, number, number][] = [];

    for (let i = 0; i < caseData.frames.length; i += 1) {
      const f = caseData.frames[i]!;
      if (f.t <= currentTimeSec) {
        tPts.push(projection.truePoints[i]!);
        gPts.push(projection.gpsPoints[i]!);
      } else {
        break;
      }
    }

    tPts.push(trueScenePos);
    gPts.push(gpsScenePos);

    if (tPts.length === 1) {
      tPts.push(tPts[0]!);
    }
    if (gPts.length === 1) {
      gPts.push(gPts[0]!);
    }

    return { traversedTrue: tPts, traversedGps: gPts };
  }, [caseData.frames, projection, currentTimeSec, trueScenePos, gpsScenePos]);

  const verdictMarkers = useMemo(
    () => (showVerdictMarkers ? buildPostVerdictMarkers(caseData, projection) : []),
    [showVerdictMarkers, caseData, projection],
  );

  // Palette: Brass (#D9A441) True IMU vs Slate-Blue (#4C6E8A) GPS (or Evidence-Orange #E4572E post-verdict)
  const trueColor = '#D9A441';
  const gpsLineColor = showVerdictMarkers ? '#E4572E' : '#4C6E8A';
  const showDivergenceTether =
    showVerdictMarkers && showGpsTrack && interpFrame.gpsImuResidualM > 2.0;

  return (
    <group>
      {/* Full True IMU Ghost Track */}
      <Line
        points={projection.truePoints}
        color={trueColor}
        lineWidth={1.25}
        transparent
        opacity={0.28}
      />

      {/* Active Traversed True IMU Track */}
      <Line points={traversedTrue} color={trueColor} lineWidth={3} />

      {/* Reported GPS Track */}
      {showGpsTrack && (
        <>
          <Line
            points={projection.gpsPoints}
            color={gpsLineColor}
            lineWidth={1.25}
            dashed
            dashSize={0.35}
            gapSize={0.22}
            transparent
            opacity={0.36}
          />
          <Line
            points={traversedGps}
            color={gpsLineColor}
            lineWidth={2.25}
            dashed
            dashSize={0.32}
            gapSize={0.18}
          />
          <mesh position={gpsScenePos}>
            <sphereGeometry args={[0.14, 14, 14]} />
            <meshBasicMaterial color={gpsLineColor} transparent opacity={0.88} />
          </mesh>
        </>
      )}

      {/* Post-Verdict Live Divergence Tether (> 2m) */}
      {showDivergenceTether && (
        <Line
          points={[droneRenderPos, gpsScenePos]}
          color="#E4572E"
          lineWidth={1.75}
          dashed
          dashSize={0.18}
          gapSize={0.12}
        />
      )}

      {/* Ground Nadir Drop-Line & Shadow Ring under Airborne Drone */}
      {droneRenderPos[1] > minClearanceY + 0.05 && (
        <>
          <Line
            points={[droneRenderPos, [droneRenderPos[0], 0.02, droneRenderPos[2]]]}
            color={trueColor}
            lineWidth={1}
            dashed
            dashSize={0.14}
            gapSize={0.12}
            transparent
            opacity={0.48}
          />
          <mesh
            position={[droneRenderPos[0], 0.015, droneRenderPos[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.16, 0.24, 20]} />
            <meshBasicMaterial color={trueColor} transparent opacity={0.48} />
          </mesh>
        </>
      )}

      {/* Animated Drone Along Interpolated Trajectory */}
      <ProceduralDrone
        crashSitePose={caseData.crashSitePose}
        selectedSubsystem={selectedSubsystem}
        hoveredSubsystem={hoveredSubsystem}
        inspectedSubsystems={inspectedSubsystems}
        xrayMode={xrayMode}
        shadowsEnabled={shadowsEnabled}
        overridePosition={droneRenderPos}
        overrideRotationDeg={activeRotDeg}
        rotorsSpinning={!isImpacted}
        scale={1.25}
        showInspectionPulse={false}
        onSelectSubsystem={onSelectSubsystem}
        onHoverSubsystem={onHoverSubsystem}
      />

      {/* Post-Verdict Anomaly Markers (STRICTLY HIDDEN BEFORE VERDICT) */}
      {verdictMarkers.map((marker, idx) => {
        const colorHex = marker.tone === 'red' ? '#B3261E' : '#E4572E';
        const tagPrefix =
          marker.kind === 'onset'
            ? 'ONSET'
            : marker.kind === 'peak'
              ? 'PEAK'
              : 'IMPACT';
        const labelOffsetY = idx === 1 ? 1.05 : idx === 0 ? 0.55 : 0.72;

        return (
          <group key={marker.id}>
            <Line
              points={[marker.scenePos, [marker.scenePos[0], 0.02, marker.scenePos[2]]]}
              color={colorHex}
              lineWidth={1.75}
              dashed
              dashSize={0.16}
              gapSize={0.1}
            />
            <mesh
              position={[marker.scenePos[0], 0.02, marker.scenePos[2]]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[0.18, 0.28, 20]} />
              <meshBasicMaterial color={colorHex} transparent opacity={0.85} />
            </mesh>
            <mesh
              position={marker.scenePos}
              onClick={(e) => {
                e.stopPropagation();
                onJumpToTime(marker.t);
              }}
            >
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial
                color={colorHex}
                emissive={colorHex}
                emissiveIntensity={0.8}
              />
            </mesh>

            <Html
              position={[
                marker.scenePos[0],
                marker.scenePos[1] + labelOffsetY,
                marker.scenePos[2],
              ]}
              center
              distanceFactor={12}
            >
              <button
                type="button"
                onClick={() => onJumpToTime(marker.t)}
                title={`${marker.label} @ ${marker.t.toFixed(1)}s`}
                className={`cursor-pointer border px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap shadow-md transition-transform hover:scale-105 ${
                  marker.tone === 'red'
                    ? 'border-[#B3261E] bg-[#1A1612]/95 text-[#F2E9D5]'
                    : 'border-[#D9A441] bg-[#1A1612]/95 text-[#E8DCC2]'
                }`}
              >
                {tagPrefix} · {marker.t.toFixed(1)}s
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
