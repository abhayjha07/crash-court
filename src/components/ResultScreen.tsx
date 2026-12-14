import { FlightRecorder } from './FlightRecorder';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Dices,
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
  EXTRA_BENIGN_PENALTY,
  RED_HERRING_PENALTY,
  SOLVE_SCORE_THRESHOLD,
  MAX_CAUSE_POINTS,
  MAX_PRECISION_POINTS,
  MAX_RECALL_POINTS,
  isVerdictSolved,
} from '../domain/scoring';
import { getCauseMeta, getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type { CaseData, ClueDefinition, ComponentId, VerdictResult } from '../domain/types';
import { playSwitchClick } from '../lib/soundFx';
import { useFlightPlayback } from '../lib/useFlightPlayback';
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
  tone: 'green' | 'orange' | 'red';
  badgeText: string;
  strikethroughTitle?: boolean;
}) {
  const subsystem = getSubsystemMeta(clue.subsystem);
  const panel = getPanelMeta(clue.panel);

  const toneClasses =
    tone === 'green'
      ? 'border-[#3FB950]/45 bg-[#0A0B0D]/90'
      : tone === 'orange'
        ? 'border-[#FF4D1A]/50 bg-[#0A0B0D]/90'
        : 'border-[#EF4444]/55 bg-[#0A0B0D]/90';

  const badgeClasses =
    tone === 'green'
      ? 'border-[#3FB950]/60 bg-[#3FB950]/12 text-[#3FB950]'
      : tone === 'orange'
        ? 'border-[#FF4D1A]/60 bg-[#FF4D1A]/12 text-[#FF4D1A]'
        : 'border-[#EF4444]/60 bg-[#EF4444]/12 text-[#EF4444]';

  return (
    <li className={`border p-3.5 ${toneClasses}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {tone === 'green' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3FB950]" />
          ) : tone === 'orange' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF4D1A]" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
          )}
          <span
            className={`text-sm font-semibold ${
              strikethroughTitle
                ? 'text-[#7A838E] line-through decoration-[#EF4444] decoration-2'
                : 'text-[#F2F0EA]'
            }`}
          >
            {clue.label}
          </span>
        </div>
        <span
          className={`border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeClasses}`}
        >
          {badgeText}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#7A838E]">
        <span className="border border-[#242930] bg-[#14171C] px-1.5 py-0.5">
          {subsystem.name}
        </span>
        <span className="border border-[#242930] bg-[#14171C] px-1.5 py-0.5">
          {panel.shortLabel}
        </span>
        {clue.timestamp !== undefined && (
          <span className="inline-flex items-center gap-1 border border-[#5B8FB9]/45 bg-[#5B8FB9]/10 px-1.5 py-0.5 font-semibold tabular-nums text-[#5B8FB9]">
            <Clock className="h-3 w-3" />
            {clue.timestamp.toFixed(1)}s
          </span>
        )}
      </div>

      <p className="mt-2 text-xs text-[#D5DBE2]">{clue.summary}</p>
      <p className="mt-2 border-t border-[#1F2630] pt-2 text-xs leading-relaxed text-[#F2F0EA]">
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

  const rankStyles =
    result.rank === 'S' || result.rank === 'A' || result.rank === 'B'
      ? 'border-[#3FB950] bg-[#3FB950]/10 text-[#3FB950]'
      : result.rank === 'C'
        ? 'border-[#E2B753] bg-[#E2B753]/10 text-[#E2B753]'
        : 'border-[#EF4444] bg-[#EF4444]/10 text-[#EF4444]';

  const causePct = MAX_CAUSE_POINTS > 0 ? (result.points.cause / MAX_CAUSE_POINTS) * 100 : 0;
  const recallPct = MAX_RECALL_POINTS > 0 ? (result.points.recall / MAX_RECALL_POINTS) * 100 : 0;
  const precisionPct =
    MAX_PRECISION_POINTS > 0 ? (result.points.precision / MAX_PRECISION_POINTS) * 100 : 0;

  const evidenceAccepted = result.evidenceStatus === 'accepted';
  const feedback = {
    unsupported: 'Pin a primary observation that supports your hypothesis.',
    no_majority: 'Routine and misleading observations equal or outnumber primary matches. Remove unrelated pins.',
    unfiltered: 'Your selection is no more focused than the full file. Remove routine or misleading pins.',
    accepted: 'Your pins favor primary observations over unrelated ones.',
  };
  const flaggedNoise = [...result.flaggedRedHerrings, ...result.extraBenignClues];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 text-[#F2F0EA] sm:px-6">
      <article className="space-y-6 border border-[#242930] bg-[#0D0F12] p-5 shadow-2xl sm:p-8">
        {/* Report Header + Rank Module */}
        <header className="flex flex-col justify-between gap-6 border-b border-[#242930] pb-6 md:flex-row md:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="border border-[#FF4D1A]/60 bg-[#FF4D1A]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#FF4D1A]">
                {caseData.code}
              </span>
              <span className="font-mono text-[11px] font-semibold tracking-widest text-[#7A838E] uppercase">
                SYNTHETIC CASE DEBRIEF
              </span>
              <span
                className={`border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  solved
                    ? 'border-[#3FB950]/60 bg-[#3FB950]/12 text-[#3FB950]'
                    : 'border-[#EF4444]/60 bg-[#EF4444]/12 text-[#EF4444]'
                }`}
              >
                {solved ? 'CASE CLOSED' : 'REVIEW REQUIRED'}
              </span>
              {isProceduralCaseId(caseData.id) && (
                <>
                  <SeedBadge seed={caseData.seed} difficulty={caseData.difficulty} />
                  <CopyCaseLinkButton
                    seed={caseData.seed}
                    difficulty={caseData.difficulty}
                    label="COPY CASE LINK"
                    compact
                  />
                </>
              )}
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F2F0EA] uppercase sm:text-3xl">
              {caseData.title}
            </h1>
            <p className="font-mono text-xs text-[#A6B0BC]">{caseData.location}</p>
          </div>

          <div
            className={`shrink-0 border-2 px-5 py-3 text-center ${rankStyles}`}
          >
            <div className="font-display text-2xl font-bold leading-none tracking-wider uppercase">
              RANK {result.rank}
            </div>
            <div className="mt-1 font-mono text-[10px] font-semibold tracking-widest uppercase">
              {result.rankLabel}
            </div>
            <div className="mt-1.5 border-t border-current/25 pt-1 font-mono text-lg font-bold tabular-nums">
              {result.points.total} / 100
            </div>
          </div>
        </header>

        <section aria-label="How to read your score" className="space-y-2 border border-[#242930] bg-[#0A0B0D] p-4 text-sm leading-relaxed text-[#D5DBE2]">
          <h2 className="font-semibold text-[#F2F0EA]">How your verdict scored</h2>
          <p>
            {result.causeCorrect ? 'Cause matched' : 'Cause missed'} · {result.points.cause}/{MAX_CAUSE_POINTS} points.
            You pinned {result.matchedPrimaryClues.length} of {result.matchedPrimaryClues.length + result.missedPrimaryClues.length} primary
            observations and {flaggedNoise.length} unrelated observations.
          </p>
          <p className={evidenceAccepted ? 'text-[#86dca2]' : 'text-[#efc26a]'}>
            Evidence credit · {result.points.total - result.points.cause}/50. {feedback[result.evidenceStatus]}
          </p>
          {evidenceAccepted && <p>
            Coverage earns {result.points.recall}/{MAX_RECALL_POINTS}. Relevance starts at {MAX_PRECISION_POINTS} and
            loses {RED_HERRING_PENALTY} per misleading clue and {EXTRA_BENIGN_PENALTY} per routine clue, down to zero.
          </p>}
          <p>A correct cause and {SOLVE_SCORE_THRESHOLD} points close the case. This score compares your choices
            with a synthetic answer key. It measures neither diagnostic confidence nor real-world proficiency.</p>
          <p className="text-xs text-[#abb6c2]">Replay follows synthetic samples. Flight dynamics and collision forces are not modeled.</p>
        </section>

        {/* Verdict vs Scenario Answer */}
        <dl className="grid grid-cols-1 gap-px border border-[#242930] bg-[#242930] sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-[#0A0B0D] p-3.5">
            <dt className="font-mono text-[10px] tracking-widest text-[#7A838E] uppercase">
              YOUR VERDICT
            </dt>
            <dd
              className={`mt-1 text-sm font-semibold ${
                result.causeCorrect ? 'text-[#3FB950]' : 'text-[#EF4444]'
              }`}
            >
              {selectedCauseMeta.label} {result.causeCorrect ? '(Match)' : '(Mismatch)'}
            </dd>
          </div>
          <div className="bg-[#0A0B0D] p-3.5">
            <dt className="font-mono text-[10px] tracking-widest text-[#7A838E] uppercase">
              SCENARIO ANSWER
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#F2F0EA]">{trueCauseMeta.label}</dd>
          </div>
          <div className="bg-[#0A0B0D] p-3.5">
            <dt className="font-mono text-[10px] tracking-widest text-[#7A838E] uppercase">
              FAULT ONSET
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#E2B753]">
              t = {caseData.faultOnsetSec.toFixed(1)}s
            </dd>
          </div>
          <div className="bg-[#0A0B0D] p-3.5">
            <dt className="font-mono text-[10px] tracking-widest text-[#7A838E] uppercase">
              CRASH IMPACT
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#EF4444]">
              t = {caseData.impactSec.toFixed(1)}s
            </dd>
          </div>
        </dl>

        {/* Three Clean Score Bars */}
        <section
          aria-label="Investigation Scoring Breakdown"
          className="grid gap-4 border border-[#242930] bg-[#0A0B0D] p-4 sm:grid-cols-3"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#7A838E]">ROOT CAUSE</span>
              <span className="font-mono font-bold tabular-nums text-[#E2B753]">
                {result.points.cause} / {MAX_CAUSE_POINTS}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden border border-[#242930] bg-[#0D0F12]">
              <div
                className="h-full bg-[#E2B753] transition-all"
                style={{ width: `${causePct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#7A838E]">EVIDENCE RECALL</span>
              <span className="font-mono font-bold tabular-nums text-[#3FB950]">
                {evidenceAccepted ? result.points.recall : 0} / {MAX_RECALL_POINTS}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden border border-[#242930] bg-[#0D0F12]">
              <div
                className="h-full bg-[#3FB950] transition-all"
                style={{ width: `${evidenceAccepted ? recallPct : 0}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#7A838E]">NOISE DISCIPLINE</span>
              <span className="font-mono font-bold tabular-nums text-[#5B8FB9]">
                {evidenceAccepted ? result.points.precision : 0} / {MAX_PRECISION_POINTS}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden border border-[#242930] bg-[#0D0F12]">
              <div
                className="h-full bg-[#5B8FB9] transition-all"
                style={{ width: `${evidenceAccepted ? precisionPct : 0}%` }}
              />
            </div>
          </div>
        </section>

        {/* Embedded Unlocked 3D Flight Reconstruction */}
        <section className="space-y-3 border border-[#242930] bg-[#0A0B0D] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-mono text-xs font-semibold tracking-wider text-[#E2B753] uppercase">
                UNLOCKED 3D FLIGHT RECONSTRUCTION
              </h2>
              <p className="mt-0.5 text-xs text-[#7A838E]">
                Compare the simulated true path (REFERENCE) with reported GPS. Jump to onset, peak, or impact to see how the signals diverge.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onInspectFaultMoment();
              }}
              className="inline-flex shrink-0 items-center gap-2 border border-[#242930] bg-[#14171C] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#F2F0EA] transition-colors hover:border-[#FF4D1A] hover:text-[#FF4D1A]"
            >
              <Search className="h-3.5 w-3.5 text-[#FF4D1A]" />
              INSPECT FAULT IN WORKSPACE
            </button>
          </div>

          <SceneContainer
            caseData={caseData}
            sceneMode="replay"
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

          <div className="film-strip-bar space-y-3 border border-[#242930] p-3.5">
            <FlightRecorder data={caseData} frame={liveFrame} playing={isPlaying} speed={speed}
              review toggle={togglePlay} reset={reset} seek={seek} changeSpeed={setSpeed} />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#242930] pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                <span className="font-semibold text-[#E2B753]">
                  t = {currentTimeSec.toFixed(1)}s / {maxDurationSec.toFixed(1)}s
                </span>
                <span className="text-[#F2F0EA]">
                  Baro Alt: {liveFrame.baroAltM.toFixed(1)} m
                </span>
                <span
                  className={
                    liveFrame.gpsImuResidualM > 2.5 ? 'text-[#FF4D1A]' : 'text-[#7A838E]'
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
                    onClick={() => {
                      playSwitchClick();
                      seek(marker.t);
                    }}
                    className={`border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                      marker.tone === 'red'
                        ? 'border-[#EF4444]/60 bg-[#EF4444]/12 text-[#EF4444] hover:bg-[#EF4444]/25'
                        : 'border-[#E2B753]/60 bg-[#E2B753]/12 text-[#E2B753] hover:bg-[#E2B753]/25'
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
            className="border-b border-[#242930] pb-2 font-mono text-xs font-bold tracking-widest text-[#7A838E] uppercase"
          >
            CLUE-BY-CLUE FORENSIC AUDIT
          </h2>

          <div className="space-y-2.5">
            <h3 className="font-mono text-xs font-bold tracking-wider text-[#3FB950] uppercase">
              CONFIRMED PRIMARY EVIDENCE ({result.matchedPrimaryClues.length})
            </h3>
            {result.matchedPrimaryClues.length === 0 ? (
              <p className="border border-[#242930] bg-[#0A0B0D] p-3 text-xs text-[#7A838E]">
                No primary evidence clues were pinned in this submission.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {result.matchedPrimaryClues.map((clue) => (
                  <ClueAuditCard
                    key={clue.id}
                    clue={clue}
                    tone="green"
                    badgeText="CONFIRMED PRIMARY"
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <h3 className="font-mono text-xs font-bold tracking-wider text-[#FF4D1A] uppercase">
              MISSED PRIMARY EVIDENCE ({result.missedPrimaryClues.length})
            </h3>
            {result.missedPrimaryClues.length === 0 ? (
              <p className="border border-[#3FB950]/60 bg-[#3FB950]/10 p-3 text-xs font-medium text-[#3FB950]">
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

          {flaggedNoise.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h3 className="font-mono text-xs font-bold tracking-wider text-[#EF4444] uppercase">
                NOISE / RED HERRINGS FLAGGED ({flaggedNoise.length})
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

        {/* Engineering Countermeasures */}
        <section
          aria-labelledby="mitigations-heading"
          className="border border-[#242930] bg-[#0A0B0D] p-5"
        >
          <h2
            id="mitigations-heading"
            className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-[#F2F0EA] uppercase"
          >
            <ShieldCheck className="h-4 w-4 text-[#3FB950]" />
            Defensive concepts to explore
          </h2>
          <ol className="mt-3 divide-y divide-[#242930] border-t border-[#242930]">
            {caseData.mitigations.map((step, index) => (
              <li
                key={step}
                className="flex items-start gap-3 py-3 text-sm leading-relaxed text-[#F2F0EA]/90"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center border border-[#242930] bg-[#14171C] font-mono text-xs font-bold tabular-nums text-[#E2B753]">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Footer Actions */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#242930] pt-5">
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onBackToDesk();
            }}
            className="inline-flex items-center gap-1.5 border border-[#242930] bg-[#0A0B0D] px-4 py-2 font-mono text-xs font-semibold text-[#7A838E] hover:border-[#F2F0EA] hover:text-[#F2F0EA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            BACK TO DESK
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {isProceduralCaseId(caseData.id) && (
              <CopyCaseLinkButton
                seed={caseData.seed}
                difficulty={caseData.difficulty}
                label="COPY CASE LINK"
              />
            )}

            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onRetryCase();
              }}
              className="inline-flex items-center gap-1.5 border border-[#242930] bg-[#14171C] px-4 py-2 font-mono text-xs font-semibold text-[#F2F0EA] hover:border-[#E2B753] hover:text-[#E2B753]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              RETRY CASE
            </button>

            {isProceduralCaseId(caseData.id) && onNewRandomCase ? (
              <button
                type="button"
                onClick={() => {
                  playSwitchClick();
                  onNewRandomCase();
                }}
                className="inline-flex items-center gap-1.5 border border-[#FF4D1A] bg-[#FF4D1A] px-4 py-2 font-mono text-xs font-bold text-[#0A0B0D] hover:bg-[#ff6538]"
              >
                <Dices className="h-3.5 w-3.5" />
                NEW RANDOM CASE ({caseData.difficulty.toUpperCase()})
              </button>
            ) : (
              nextCase &&
              onNextCase && (
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onNextCase();
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#FF4D1A] bg-[#FF4D1A] px-4 py-2 font-mono text-xs font-bold text-[#0A0B0D] hover:bg-[#ff6538]"
                >
                  NEXT CASE ({nextCase.code})
                  <ArrowRight className="h-4 w-4" />
                </button>
              )
            )}
          </div>
        </footer>
      </article>

      <div className="flex justify-center">
        <span className="border border-[#242930] bg-[#0D0F12] px-3 py-1 font-mono text-[10px] tracking-widest text-[#7A838E] uppercase">
          SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
        </span>
      </div>
    </main>
  );
}
