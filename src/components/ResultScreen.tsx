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
}: {
  clue: ClueDefinition;
  tone: 'emerald' | 'amber' | 'red';
  badgeText: string;
}) {
  const subsystem = getSubsystemMeta(clue.subsystem);
  const panel = getPanelMeta(clue.panel);

  const toneClasses =
    tone === 'emerald'
      ? 'border-emerald-500/40 bg-emerald-500/5'
      : tone === 'amber'
        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/5'
        : 'border-[#EF4444]/40 bg-[#EF4444]/5';

  const badgeClasses =
    tone === 'emerald'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
      : tone === 'amber'
        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]'
        : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]';

  return (
    <li className={`rounded-md border p-3.5 ${toneClasses}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {tone === 'emerald' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : tone === 'amber' ? (
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
          ) : (
            <XCircle className="h-4 w-4 text-[#EF4444]" />
          )}
          <span className="text-sm font-semibold text-[#E5E7EB]">{clue.label}</span>
        </div>
        <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeClasses}`}>
          {badgeText}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A3B8]">
        <span className="rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5">
          {subsystem.name}
        </span>
        <span className="rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5">
          {panel.shortLabel}
        </span>
        {clue.timestamp !== undefined && (
          <span className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5 font-mono tabular-nums text-[#38BDF8]">
            <Clock className="h-3 w-3" />
            {clue.timestamp.toFixed(1)}s
          </span>
        )}
      </div>

      <p className="mt-2 text-xs text-[#94A3B8]">{clue.summary}</p>
      <p className="mt-1.5 border-t border-[#1F2937]/70 pt-1.5 text-xs leading-relaxed text-[#E5E7EB]">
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

  const rankColors =
    result.rank === 'S' || result.rank === 'A'
      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
      : result.rank === 'B'
        ? 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]'
        : result.rank === 'C'
          ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#F59E0B]'
          : 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#EF4444]';

  const flaggedNoise = [...result.flaggedRedHerrings, ...result.extraBenignClues];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Verdict Header */}
      <section className="rounded-lg border border-[#1F2937] bg-[#11161D] p-6">
        <div className="flex flex-col justify-between gap-6 border-b border-[#1F2937] pb-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#38BDF8]">
                {caseData.code}
              </span>
              <span className="font-mono text-xs tracking-wider text-[#94A3B8] uppercase">
                FINAL FORENSIC INVESTIGATION REPORT
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                  solved
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                }`}
              >
                {solved ? 'CASE SOLVED' : 'REVIEW REQUIRED'}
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
            <h1 className="text-2xl font-semibold tracking-tight text-[#E5E7EB]">
              {caseData.title} — Official Docket Summary
            </h1>
            <p className="text-xs text-[#94A3B8]">{caseData.location}</p>
          </div>

          <div className="flex items-center gap-4 rounded-md border border-[#1F2937] bg-[#0B0F14] px-5 py-3.5">
            <div className="text-right">
              <div className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                Total Score
              </div>
              <div className="font-mono text-3xl font-bold tabular-nums text-[#E5E7EB]">
                {result.points.total}
                <span className="text-base font-normal text-[#94A3B8]"> / 100</span>
              </div>
            </div>
            <div className={`rounded-md border px-3.5 py-2 text-center ${rankColors}`}>
              <div className="font-mono text-xl font-bold leading-none">RANK {result.rank}</div>
              <div className="mt-1 text-[11px] font-medium whitespace-nowrap">{result.rankLabel}</div>
            </div>
          </div>
        </div>

        {/* Cause Comparison & Timestamps */}
        <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Your Verdict
            </dt>
            <dd
              className={`mt-1 text-sm font-semibold ${
                result.causeCorrect ? 'text-emerald-400' : 'text-[#EF4444]'
              }`}
            >
              {selectedCauseMeta.label} {result.causeCorrect ? '(Correct)' : '(Incorrect)'}
            </dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Official Root Cause
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#38BDF8]">{trueCauseMeta.label}</dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Fault Onset
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F59E0B]">
              t = {caseData.faultOnsetSec.toFixed(1)}s
            </dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Crash Impact
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#EF4444]">
              t = {caseData.impactSec.toFixed(1)}s
            </dd>
          </div>
        </dl>

        {/* 3-Segment Points Breakdown Bar */}
        <div className="mt-5 space-y-2.5 rounded-md border border-[#1F2937] bg-[#0B0F14] p-4">
          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Root Cause</span>
              <span className="font-mono font-semibold tabular-nums text-[#38BDF8]">
                {result.points.cause} / {MAX_CAUSE_POINTS}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Evidence Recall</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-400">
                {result.points.recall} / {MAX_RECALL_POINTS}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Noise Discipline</span>
              <span className="font-mono font-semibold tabular-nums text-[#F59E0B]">
                {result.points.precision} / {MAX_PRECISION_POINTS}
              </span>
            </div>
          </div>
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-sm bg-[#11161D] ring-1 ring-[#1F2937]"
            role="img"
            aria-label={`Score breakdown: ${result.points.cause} cause, ${result.points.recall} recall, ${result.points.precision} precision out of 100`}
          >
            <div
              className="h-full bg-[#38BDF8] transition-all"
              style={{ width: `${result.points.cause}%` }}
            />
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${result.points.recall}%` }}
            />
            <div
              className="h-full bg-[#F59E0B] transition-all"
              style={{ width: `${result.points.precision}%` }}
            />
          </div>
        </div>
      </section>

      {/* Post-Verdict Interactive 3D Flight Reconstruction */}
      <section className="space-y-3 rounded-lg border border-[#1F2937] bg-[#11161D] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              Post-Verdict 3D Flight Reconstruction
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Inspect true IMU vs reported GPS paths with unlocked onset, peak anomaly, and impact
              markers. Click any 3D marker or quick-jump pill to scrub directly.
            </p>
          </div>
          <button
            type="button"
            onClick={onInspectFaultMoment}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-3.5 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/25"
          >
            <Search className="h-3.5 w-3.5" />
            Inspect Fault Moment in 2D Workspace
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

        {/* Integrated Replay Control Bar */}
        <div className="space-y-3 rounded-md border border-[#1F2937] bg-[#0B0F14] p-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause flight replay' : isAtEnd ? 'Replay flight' : 'Play flight replay'}
                className="inline-flex h-8 items-center gap-1.5 rounded border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-2.5 text-xs font-medium text-[#38BDF8] hover:bg-[#38BDF8]/25"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : isAtEnd ? 'Replay' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={reset}
                aria-label="Reset replay to 0.0s"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#1F2937] bg-[#11161D] text-[#94A3B8] hover:text-[#E5E7EB]"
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
              <div className="relative h-1.5 w-full rounded bg-[#11161D]">
                <div
                  className="absolute top-0 h-1.5 w-1 -translate-x-1/2 rounded-full bg-[#F59E0B]"
                  style={{ left: `${onsetPct}%` }}
                  title={`Fault Onset: ${caseData.faultOnsetSec.toFixed(1)}s`}
                />
                <div
                  className="absolute top-0 right-0 h-1.5 w-1 rounded-full bg-[#EF4444]"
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
                  className={`rounded border px-2 py-1 font-mono text-[11px] tabular-nums ${
                    speed === s
                      ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]'
                      : 'border-[#1F2937] bg-[#11161D] text-[#94A3B8] hover:text-[#E5E7EB]'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2937] pt-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              <span className="text-[#38BDF8]">
                t = {currentTimeSec.toFixed(1)}s / {maxDurationSec.toFixed(1)}s
              </span>
              <span className="text-[#E5E7EB]">
                Baro Alt: {liveFrame.baroAltM.toFixed(1)} m
              </span>
              <span
                className={
                  liveFrame.gpsImuResidualM > 2.5 ? 'text-[#F59E0B]' : 'text-[#94A3B8]'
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
                  className={`rounded border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                    marker.tone === 'red'
                      ? 'border-[#EF4444]/50 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444]/20'
                      : 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B] hover:bg-[#F59E0B]/20'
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
      <section aria-labelledby="forensic-audit-heading" className="space-y-4 rounded-lg border border-[#1F2937] bg-[#11161D] p-6">
        <h2
          id="forensic-audit-heading"
          className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase"
        >
          Clue-by-Clue Forensic Audit
        </h2>

        {/* 1. Confirmed Primary Evidence */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-emerald-400">
            Confirmed Primary Evidence ({result.matchedPrimaryClues.length})
          </h3>
          {result.matchedPrimaryClues.length === 0 ? (
            <p className="rounded border border-[#1F2937] bg-[#0B0F14] p-3 text-xs text-[#94A3B8]">
              No primary evidence clues were pinned in this submission.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {result.matchedPrimaryClues.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="emerald"
                  badgeText="CONFIRMED PRIMARY"
                />
              ))}
            </ul>
          )}
        </div>

        {/* 2. Missed Primary Evidence */}
        <div className="space-y-2.5 pt-2">
          <h3 className="text-sm font-semibold text-[#F59E0B]">
            Missed Primary Evidence ({result.missedPrimaryClues.length})
          </h3>
          {result.missedPrimaryClues.length === 0 ? (
            <p className="rounded border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-emerald-400">
              Complete recall — you captured every primary anomaly in this flight log.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {result.missedPrimaryClues.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="amber"
                  badgeText="MISSED PRIMARY"
                />
              ))}
            </ul>
          )}
        </div>

        {/* 3. Noise / Red Herrings Flagged (only if player pinned any) */}
        {flaggedNoise.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <h3 className="text-sm font-semibold text-[#EF4444]">
              Noise / Red Herrings Flagged ({flaggedNoise.length})
            </h3>
            <ul className="space-y-2.5">
              {result.flaggedRedHerrings.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="red"
                  badgeText="RED HERRING (-7 PTS)"
                />
              ))}
              {result.extraBenignClues.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="amber"
                  badgeText="BENIGN NOISE (-4 PTS)"
                />
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Defender Mitigations */}
      <section aria-labelledby="mitigations-heading" className="rounded-lg border border-[#1F2937] bg-[#11161D] p-6">
        <h2
          id="mitigations-heading"
          className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#38BDF8] uppercase"
        >
          <ShieldCheck className="h-4 w-4" />
          How a Defender Could Have Stopped This
        </h2>
        <ol className="mt-4 space-y-2.5">
          {caseData.mitigations.map((step, index) => (
            <li
              key={step}
              className="flex items-start gap-3 rounded-md border border-[#1F2937] bg-[#0B0F14] p-3.5 text-sm leading-relaxed text-[#E5E7EB]"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 font-mono text-xs font-semibold tabular-nums text-[#38BDF8]">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Footer Actions */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2937] pt-4">
        <button
          type="button"
          onClick={onBackToDesk}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#11161D] px-4 py-2 text-xs font-medium text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Case Desk
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRetryCase}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#11161D] px-4 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#38BDF8]/50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry Case
          </button>

          {isProceduralCaseId(caseData.id) && onNewRandomCase ? (
            <button
              type="button"
              onClick={onNewRandomCase}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/30"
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
                className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/30"
              >
                Next Case ({nextCase.code})
                <ArrowRight className="h-4 w-4" />
              </button>
            )
          )}
        </div>
      </footer>
    </main>
  );
}
