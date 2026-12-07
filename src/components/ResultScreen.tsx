import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Dices,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { isProceduralCaseId } from '../domain/caseGenerator';
import {
  buildPostVerdictMarkers,
  interpolateTelemetryFrame,
  projectTrajectoryToScene,
} from '../domain/replayMath';
import {
  MAX_CAUSE_POINTS,
  MAX_PRECISION_POINTS,
  MAX_RECALL_POINTS,
  isVerdictSolved,
} from '../domain/scoring';
import { getCauseMeta, getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type { CaseData, ClueDefinition, ComponentId, VerdictResult } from '../domain/types';
import { PLAYBACK_SPEEDS, useFlightPlayback } from '../lib/useFlightPlayback';
import { CopyCaseLinkButton, SeedBadge } from './CopyCaseLinkButton';
import { SceneContainer } from './scene/SceneContainer';

interface ResultScreenProps {
  caseData: CaseData;
  result: VerdictResult;
  nextCase?: CaseData;
  onInspectFaultMoment: () => void;
  onRetryCase: () => void;
  onNextCase?: () => void;
  onNewRandomCase?: () => void;
  onBackToDesk: () => void;
}

function ClueAuditCard({
  clue,
  tone,
  badgeText,
  strikethroughTitle = false,
}: {
  clue: ClueDefinition;
  tone: 'forest' | 'orange' | 'red';
  badgeText: string;
  strikethroughTitle?: boolean;
}) {
  const subsystem = getSubsystemMeta(clue.subsystem);
  const panel = getPanelMeta(clue.panel);

  const toneClasses =
    tone === 'forest'
      ? 'border-[#5E7F5A]/70 bg-[#F2E9D5]'
      : tone === 'orange'
        ? 'border-[#E4572E]/70 bg-[#F2E9D5]'
        : 'border-[#B3261E]/75 bg-[#F2E9D5]';

  const badgeClasses =
    tone === 'forest'
      ? 'border-[#5E7F5A] bg-[#5E7F5A]/15 text-[#3B5937]'
      : tone === 'orange'
        ? 'border-[#E4572E] bg-[#E4572E]/12 text-[#B63C19]'
        : 'border-[#B3261E] bg-[#B3261E]/12 text-[#B3261E]';

  return (
    <li className={`rounded-[2px] border p-3.5 ${toneClasses}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {tone === 'forest' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5E7F5A]" />
          ) : tone === 'orange' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#E4572E]" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-[#B3261E]" />
          )}
          <span
            className={`text-sm font-semibold ${
              strikethroughTitle
                ? 'text-[#6B5B4A] line-through decoration-[#B3261E] decoration-2'
                : 'text-[#2B2118]'
            }`}
          >
            {clue.label}
          </span>
        </div>
        <span
          className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeClasses}`}
        >
          {badgeText}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#6B5B4A]">
        <span className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5">
          {subsystem.name}
        </span>
        <span className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5">
          {panel.shortLabel}
        </span>
        {clue.timestamp !== undefined && (
          <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#4C6E8A]/45 bg-[#4C6E8A]/10 px-1.5 py-0.5 font-semibold tabular-nums text-[#2B2118]">
            <Clock className="h-3 w-3 text-[#4C6E8A]" />
            {clue.timestamp.toFixed(1)}s
          </span>
        )}
      </div>

      <p className="mt-2 text-xs text-[#6B5B4A]">{clue.summary}</p>
      <p className="mt-2 border-t border-[#D8CBB0] pt-2 text-xs leading-relaxed text-[#2B2118]">
        {clue.explanation}
      </p>
    </li>
  );
}

export function ResultScreen({
  caseData,
  result,
  nextCase,
  onInspectFaultMoment,
  onRetryCase,
  onNextCase,
  onNewRandomCase,
  onBackToDesk,
}: ResultScreenProps) {
  const selectedCauseMeta = getCauseMeta(result.selectedCause);
  const trueCauseMeta = getCauseMeta(result.trueCause);
  const solved = isVerdictSolved(result);

  const [selectedSubsystem, setSelectedSubsystem] = useState<ComponentId>('flight_controller');
  const [focusSeq, setFocusSeq] = useState(0);
  const replaySliderId = useId();

  const maxDurationSec = caseData.flightDurationSec;
  const {
    currentTimeSec,
    isPlaying,
    speed,
    setSpeed,
    seek,
    reset,
    togglePlay,
  } = useFlightPlayback({
    durationSec: maxDurationSec,
    initialTimeSec: caseData.faultOnsetSec,
    enableSpaceShortcut: true,
  });

  const liveFrame = useMemo(
    () => interpolateTelemetryFrame(caseData.frames, currentTimeSec),
    [caseData.frames, currentTimeSec],
  );

  const replayMarkers = useMemo(() => {
    const proj = projectTrajectoryToScene(caseData.frames);
    return buildPostVerdictMarkers(caseData, proj);
  }, [caseData]);

  const inspectedSet = useMemo(() => new Set<ComponentId>([selectedSubsystem]), [selectedSubsystem]);
  const onsetPct = maxDurationSec > 0 ? (caseData.faultOnsetSec / maxDurationSec) * 100 : 0;
  const isAtEnd = currentTimeSec >= maxDurationSec - 0.02;

  const stampStyles =
    result.rank === 'S' || result.rank === 'A' || result.rank === 'B'
      ? 'border-[#5E7F5A] bg-[#5E7F5A]/10 text-[#3B5937]'
      : result.rank === 'C'
        ? 'border-[#E4572E] bg-[#E4572E]/10 text-[#B63C19]'
        : 'border-[#B3261E] bg-[#B3261E]/10 text-[#B3261E]';

  const causePct = MAX_CAUSE_POINTS > 0 ? (result.points.cause / MAX_CAUSE_POINTS) * 100 : 0;
  const recallPct = MAX_RECALL_POINTS > 0 ? (result.points.recall / MAX_RECALL_POINTS) * 100 : 0;
  const precisionPct =
    MAX_PRECISION_POINTS > 0 ? (result.points.precision / MAX_PRECISION_POINTS) * 100 : 0;

  const flaggedNoise = [...result.flaggedRedHerrings, ...result.extraBenignClues];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Main Formal Paper Report Container */}
      <article className="paper-surface space-y-7 rounded-[2px] border border-[#C9B99B] p-6 shadow-2xl sm:p-8">
        {/* Report Header + Large Rotated Rubber Stamp */}
        <header className="flex flex-col justify-between gap-6 border-b-2 border-[#2B2118]/20 pb-6 md:flex-row md:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[2px] border border-[#2B2118]/30 bg-[#D9A441] px-2 py-0.5 font-stamp text-xs font-bold text-[#2B2118]">
                {caseData.code}
              </span>
              <span className="font-stamp text-xs font-bold tracking-wider text-[#6B5B4A] uppercase">
                OFFICIAL INVESTIGATION REPORT
              </span>
              <span
                className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  solved
                    ? 'border-[#5E7F5A] bg-[#5E7F5A]/15 text-[#3B5937]'
                    : 'border-[#B3261E] bg-[#B3261E]/12 text-[#B3261E]'
                }`}
              >
                {solved ? 'CASE CLOSED' : 'FURTHER REVIEW'}
              </span>
              {isProceduralCaseId(caseData.id) && (
                <>
                  <SeedBadge seed={caseData.seed} difficulty={caseData.difficulty} />
                  <CopyCaseLinkButton
                    seed={caseData.seed}
                    difficulty={caseData.difficulty}
                    label="Copy Case Link"
                    compact
                  />
                </>
              )}
            </div>

            <h1 className="font-stamp text-2xl tracking-wide text-[#2B2118] sm:text-3xl">
              {caseData.title}
            </h1>
            <p className="font-mono text-xs text-[#6B5B4A]">{caseData.location}</p>
          </div>

          {/* Large Rotated Double-Bordered Score Stamp */}
          <div
            className={`shrink-0 -rotate-[6deg] rounded-[2px] border-4 border-double px-5 py-3 text-center shadow-sm ${stampStyles}`}
          >
            <div className="font-stamp text-2xl font-bold leading-none tracking-wider uppercase">
              RANK {result.rank}
            </div>
            <div className="mt-1 font-mono text-[11px] font-bold tracking-wider uppercase">
              {result.rankLabel}
            </div>
            <div className="mt-1.5 border-t border-current/30 pt-1 font-mono text-lg font-bold tabular-nums">
              {result.points.total} / 100
            </div>
          </div>
        </header>

        {/* Verdict vs Official Root Cause & Timestamps */}
        <dl className="grid divide-y divide-[#C9B99B] border border-[#C9B99B] bg-[#F2E9D5] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="p-3.5">
            <dt className="font-mono text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
              Your Verdict
            </dt>
            <dd
              className={`mt-1 text-sm font-semibold ${
                result.causeCorrect ? 'text-[#3B5937]' : 'text-[#B3261E]'
              }`}
            >
              {selectedCauseMeta.label} {result.causeCorrect ? '(Match)' : '(Mismatch)'}
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="font-mono text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
              Official Root Cause
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#2B2118]">{trueCauseMeta.label}</dd>
          </div>
          <div className="p-3.5">
            <dt className="font-mono text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
              Fault Onset
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#B47B1B]">
              t = {caseData.faultOnsetSec.toFixed(1)}s
            </dd>
          </div>
          <div className="p-3.5">
            <dt className="font-mono text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
              Crash Impact
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#B3261E]">
              t = {caseData.impactSec.toFixed(1)}s
            </dd>
          </div>
        </dl>

        {/* Three Clean Score Bars on #F2E9D5 */}
        <section
          aria-label="Investigation Scoring Breakdown"
          className="grid gap-3 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-4 sm:grid-cols-3"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#2B2118]">Root Cause</span>
              <span className="font-mono font-bold tabular-nums text-[#2B2118]">
                {result.points.cause} / {MAX_CAUSE_POINTS}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2]">
              <div
                className="h-full bg-[#2B2118] transition-all"
                style={{ width: `${causePct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#2B2118]">Evidence Recall</span>
              <span className="font-mono font-bold tabular-nums text-[#3B5937]">
                {result.points.recall} / {MAX_RECALL_POINTS}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2]">
              <div
                className="h-full bg-[#5E7F5A] transition-all"
                style={{ width: `${recallPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#2B2118]">Noise Discipline</span>
              <span className="font-mono font-bold tabular-nums text-[#B47B1B]">
                {result.points.precision} / {MAX_PRECISION_POINTS}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2]">
              <div
                className="h-full bg-[#D9A441] transition-all"
                style={{ width: `${precisionPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Unlocked 3D Flight Reconstruction inside Dark Leather/Brass Frame */}
        <section className="space-y-3 rounded-[2px] border-2 border-[#B5842A] bg-[#211A13] p-4 text-[#E8DCC2] shadow-lg sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-stamp text-xs tracking-wider text-[#D9A441] uppercase">
                Post-Verdict 3D Flight Reconstruction
              </h2>
              <p className="mt-0.5 text-xs text-[#C9B99B]">
                True IMU vs reported GPS tracks with unlocked onset, anomaly peak, and impact markers.
              </p>
            </div>
            <button
              type="button"
              onClick={onInspectFaultMoment}
              className="inline-flex shrink-0 items-center gap-2 rounded-[2px] border border-[#D9A441]/70 bg-[#2A2118] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#E8DCC2] transition-colors hover:border-[#D9A441] hover:text-[#D9A441]"
            >
              <Search className="h-3.5 w-3.5 text-[#D9A441]" />
              Inspect Fault Moment in Full Workspace
            </button>
          </div>

          <SceneContainer
            caseData={caseData}
            sceneMode="replay"
            lockedReplayMode={true}
            currentTimeSec={currentTimeSec}
            showVerdictMarkers={true}
            selectedSubsystem={selectedSubsystem}
            inspectedSubsystems={inspectedSet}
            focusSeq={focusSeq}
            focusFromExternal={false}
            heightClass="h-72 sm:h-80"
            onSelectSubsystem={(id) => {
              setSelectedSubsystem(id);
              setFocusSeq((prev) => prev + 1);
            }}
            onJumpToTime={seek}
          />

          {/* Film-Strip Replay Control Bar */}
          <div className="film-strip-bar space-y-3 rounded-[2px] border border-[#C9B99B]/35 p-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause flight replay' : isAtEnd ? 'Replay flight' : 'Play flight replay'}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-[#D9A441] bg-[#D9A441]/20 px-2.5 font-mono text-xs font-semibold text-[#D9A441] hover:bg-[#D9A441]/30"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'PAUSE' : isAtEnd ? 'REPLAY' : 'PLAY'}</span>
                </button>
                <button
                  type="button"
                  onClick={reset}
                  aria-label="Reset replay to 0.0s"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#C9B99B]/35 bg-[#1A1612] text-[#C9B99B] hover:border-[#D9A441] hover:text-[#E8DCC2]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex min-w-[160px] flex-1 flex-col gap-1">
                <label htmlFor={replaySliderId} className="sr-only">
                  Post-verdict flight replay scrubber
                </label>
                <input
                  id={replaySliderId}
                  type="range"
                  min={0}
                  max={maxDurationSec}
                  step={0.05}
                  value={currentTimeSec}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="w-full"
                />
                <div className="relative h-1 w-full bg-[#2A2118]">
                  <div
                    className="absolute top-0 h-1 w-1.5 -translate-x-1/2 bg-[#D9A441]"
                    style={{ left: `${onsetPct}%` }}
                    title={`Fault Onset: ${caseData.faultOnsetSec.toFixed(1)}s`}
                  />
                  <div
                    className="absolute top-0 right-0 h-1 w-1.5 bg-[#B3261E]"
                    title={`Impact: ${caseData.impactSec.toFixed(1)}s`}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1">
                {PLAYBACK_SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    aria-pressed={speed === s}
                    className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] tabular-nums ${
                      speed === s
                        ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#D9A441]'
                        : 'border-[#C9B99B]/30 bg-[#1A1612] text-[#C9B99B] hover:text-[#E8DCC2]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C9B99B]/20 pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                <span className="font-semibold text-[#D9A441]">
                  t = {currentTimeSec.toFixed(1)}s / {maxDurationSec.toFixed(1)}s
                </span>
                <span className="text-[#E8DCC2]">
                  Baro Alt: {liveFrame.baroAltM.toFixed(1)} m
                </span>
                <span
                  className={
                    liveFrame.gpsImuResidualM > 2.5 ? 'text-[#E4572E]' : 'text-[#C9B99B]'
                  }
                >
                  GPS–IMU Residual: {liveFrame.gpsImuResidualM.toFixed(2)} m
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {replayMarkers.map((marker) => (
                  <button
                    key={marker.id}
                    type="button"
                    onClick={() => seek(marker.t)}
                    className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                      marker.tone === 'red'
                        ? 'border-[#B3261E] bg-[#B3261E]/20 text-[#F2A6A2] hover:bg-[#B3261E]/35'
                        : 'border-[#D9A441]/70 bg-[#D9A441]/15 text-[#D9A441] hover:bg-[#D9A441]/30'
                    }`}
                  >
                    Jump to {marker.kind === 'onset' ? 'Onset' : marker.kind === 'peak' ? 'Peak' : 'Impact'} (
                    {marker.t.toFixed(1)}s)
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Clue-by-Clue Forensic Audit */}
        <section aria-labelledby="forensic-audit-heading" className="space-y-4">
          <h2
            id="forensic-audit-heading"
            className="border-b border-[#C9B99B] pb-2 font-stamp text-sm tracking-wider text-[#2B2118] uppercase"
          >
            Clue-by-Clue Forensic Audit
          </h2>

          {/* 1. Confirmed Primary Evidence */}
          <div className="space-y-2.5">
            <h3 className="font-mono text-xs font-bold tracking-wider text-[#3B5937] uppercase">
              Confirmed Primary Evidence ({result.matchedPrimaryClues.length})
            </h3>
            {result.matchedPrimaryClues.length === 0 ? (
              <p className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-3 text-xs text-[#6B5B4A]">
                No primary evidence clues were pinned in this submission.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {result.matchedPrimaryClues.map((clue) => (
                  <ClueAuditCard
                    key={clue.id}
                    clue={clue}
                    tone="forest"
                    badgeText="CONFIRMED PRIMARY"
                  />
                ))}
              </ul>
            )}
          </div>

          {/* 2. Missed Primary Evidence */}
          <div className="space-y-2.5 pt-2">
            <h3 className="font-mono text-xs font-bold tracking-wider text-[#B63C19] uppercase">
              Missed Primary Evidence ({result.missedPrimaryClues.length})
            </h3>
            {result.missedPrimaryClues.length === 0 ? (
              <p className="rounded-[2px] border border-[#5E7F5A] bg-[#F2E9D5] p-3 text-xs font-medium text-[#3B5937]">
                Complete recall — you captured every primary anomaly in this flight log.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {result.missedPrimaryClues.map((clue) => (
                  <ClueAuditCard
                    key={clue.id}
                    clue={clue}
                    tone="orange"
                    badgeText="MISSED PRIMARY"
                  />
                ))}
              </ul>
            )}
          </div>

          {/* 3. Noise / Red Herrings Flagged */}
          {flaggedNoise.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h3 className="font-mono text-xs font-bold tracking-wider text-[#B3261E] uppercase">
                Noise / Red Herrings Flagged ({flaggedNoise.length})
              </h3>
              <ul className="space-y-2.5">
                {result.flaggedRedHerrings.map((clue) => (
                  <ClueAuditCard
                    key={clue.id}
                    clue={clue}
                    tone="red"
                    badgeText="RED HERRING (-7 PTS)"
                    strikethroughTitle={true}
                  />
                ))}
                {result.extraBenignClues.map((clue) => (
                  <ClueAuditCard
                    key={clue.id}
                    clue={clue}
                    tone="red"
                    badgeText="BENIGN NOISE (-4 PTS)"
                    strikethroughTitle={true}
                  />
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Engineering Safety Bulletin: "How to prevent this" */}
        <section
          aria-labelledby="mitigations-heading"
          className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-5"
        >
          <h2
            id="mitigations-heading"
            className="flex items-center gap-2 font-stamp text-sm tracking-wider text-[#2B2118] uppercase"
          >
            <ShieldCheck className="h-4 w-4 text-[#5E7F5A]" />
            How to prevent this
          </h2>
          <ol className="mt-3 divide-y divide-[#D8CBB0] border-t border-[#D8CBB0]">
            {caseData.mitigations.map((step, index) => (
              <li
                key={step}
                className="flex items-start gap-3 py-3 text-sm leading-relaxed text-[#2B2118]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border border-[#2B2118]/30 bg-[#E8DCC2] font-mono text-xs font-bold tabular-nums text-[#2B2118]">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Footer Actions */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C9B99B] pt-5">
          <button
            type="button"
            onClick={onBackToDesk}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-4 py-2 font-mono text-xs font-semibold text-[#4A3C2E] hover:border-[#2B2118] hover:text-[#2B2118]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Desk
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {isProceduralCaseId(caseData.id) && (
              <CopyCaseLinkButton
                seed={caseData.seed}
                difficulty={caseData.difficulty}
                label="Copy Case Link"
              />
            )}

            <button
              type="button"
              onClick={onRetryCase}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#2B2118] bg-[#E8DCC2] px-4 py-2 font-mono text-xs font-semibold text-[#2B2118] hover:bg-[#DFD1B4]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Case
            </button>

            {isProceduralCaseId(caseData.id) && onNewRandomCase ? (
              <button
                type="button"
                onClick={onNewRandomCase}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#9E3516] bg-[#E4572E] px-4 py-2 font-mono text-xs font-bold text-[#F2E9D5] hover:bg-[#CF4820]"
              >
                <Dices className="h-3.5 w-3.5" />
                New Random Case ({caseData.difficulty.toUpperCase()})
              </button>
            ) : (
              nextCase &&
              onNextCase && (
                <button
                  type="button"
                  onClick={onNextCase}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#9E3516] bg-[#E4572E] px-4 py-2 font-mono text-xs font-bold text-[#F2E9D5] hover:bg-[#CF4820]"
                >
                  Next Case ({nextCase.code})
                  <ArrowRight className="h-4 w-4" />
                </button>
              )
            )}
          </div>
        </footer>
      </article>

      {/* Permanent Report Desk Footer Stamp */}
      <div className="flex justify-center">
        <span className="rounded-[2px] border border-[#C9B99B]/35 bg-[#231D17] px-3 py-1 font-mono text-[10px] tracking-widest text-[#C9B99B] uppercase">
          SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
        </span>
      </div>
    </main>
  );
}
