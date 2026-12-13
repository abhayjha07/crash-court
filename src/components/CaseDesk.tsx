import { useId, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, ChevronRight, Dices, Volume2, VolumeX } from 'lucide-react';
import { MAX_SEED, MIN_SEED } from '../domain/caseGenerator';
import type { CaseData, CaseProgressRecord, Difficulty } from '../domain/types';
import { playHoverTick, playSwitchClick } from '../lib/soundFx';
import { CopyCaseLinkButton } from './CopyCaseLinkButton';
import { SignalScopeCanvas } from './SignalScopeCanvas';

interface CaseDeskProps {
  cases: readonly CaseData[];
  progressByCase: Readonly<Record<string, CaseProgressRecord>>;
  previewIndex: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onPreviewCase: (caseData: CaseData | null, index: number) => void;
  onSelectCase: (caseId: string) => void;
  onGenerateCase: (seed: number, difficulty: Difficulty) => void;
  onOpenManual: () => void;
}

const DIFFICULTY_OPTIONS: ReadonlyArray<{
  id: Difficulty;
  short: string;
  label: string;
  description: string;
}> = [
  {
    id: 'easy',
    short: 'E',
    label: 'Easy',
    description: 'Clear fault signatures with no deliberate red herrings.',
  },
  {
    id: 'medium',
    short: 'M',
    label: 'Med',
    description: 'Adds simulated background noise such as gusts and voltage sag.',
  },
  {
    id: 'hard',
    short: 'H',
    label: 'Hard',
    description: 'Misleading benign red herrings requiring cross-panel verification.',
  },
];

function shortDiffLabel(diff: Difficulty): string {
  return diff === 'easy' ? 'EASY' : diff === 'medium' ? 'MED' : 'HARD';
}

export function CaseDesk({
  cases,
  progressByCase,
  previewIndex,
  audioEnabled,
  onToggleAudio,
  onPreviewCase,
  onSelectCase,
  onGenerateCase,
  onOpenManual,
}: CaseDeskProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [seedInput, setSeedInput] = useState<string>('4821');
  const [proceduralExpanded, setProceduralExpanded] = useState(false);
  const lastHoveredRowRef = useRef<number>(-1);
  const seedFieldId = useId();

  const parsedSeed = Number(seedInput);
  const validSeed = Number.isInteger(parsedSeed) && parsedSeed >= MIN_SEED && parsedSeed <= MAX_SEED;
  const selectedDiffMeta =
    DIFFICULTY_OPTIONS.find((d) => d.id === difficulty) ?? DIFFICULTY_OPTIONS[1]!;

  const activePreviewCase =
    previewIndex < cases.length ? cases[previewIndex] : null;

  const handleRowHover = (targetCase: CaseData | null, idx: number) => {
    if (lastHoveredRowRef.current !== idx) {
      lastHoveredRowRef.current = idx;
      playHoverTick();
      onPreviewCase(targetCase, idx);
    }
  };

  const handleRandomizeSeed = () => {
    playSwitchClick();
    const nextSeed = Math.floor(Math.random() * MAX_SEED) + MIN_SEED;
    setSeedInput(String(nextSeed));
  };

  const handleGenerateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playSwitchClick();
    if (validSeed) onGenerateCase(parsedSeed, difficulty);
  };

  return (
    <main className="pointer-events-none relative z-20 flex min-h-screen flex-col justify-between px-5 pt-14 pb-5 sm:px-10 sm:pt-12 sm:pb-6">
      {/* Subtle Left-Edge Dark Gradient Scrim for Effortless Contrast Without Hiding Right 60% Cinema */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-0 -z-10 w-[min(600px,95vw)] bg-gradient-to-r from-[#0A0B0D]/88 via-[#0A0B0D]/48 to-transparent"
      />

      {/* Left-Third Minimalist Recon Game Menu */}
      <div className="pointer-events-auto my-auto w-full max-w-[440px] py-3">
        <header className="mb-6 space-y-1">
          <h1 className="font-display text-4xl font-bold tracking-tight text-[#F2F0EA] uppercase sm:text-5xl">
            CRASH COURT
          </h1>
          <p className="font-mono text-[11px] tracking-widest text-[#7A838E] uppercase">
            DRONE CRASH INVESTIGATION SIMULATOR
          </p>
          <p className="pt-3 text-sm leading-relaxed text-[#D5DBE2]">
            Investigate a fictional drone crash: compare flight telemetry, pin clues,
            and choose a cause to receive a scored case debrief.
          </p>
          <p className="pt-2 text-xs leading-relaxed text-[#A6B0BC]">
            No uploads, account, or real flight logs needed. Choose Ghost Drift to start
            with guidance, or generate a sample case using a seed and difficulty.
          </p>
          <h2 className="pt-3 font-mono text-xs font-semibold text-[#E2B753]">CHOOSE A SYNTHETIC CASE</h2>
        </header>

        {/* Clean Hairline-Separated Case List */}
        <nav aria-label="Crash investigation scenarios" className="divide-y divide-[#242930]/85 border-y border-[#242930]/85 bg-[#0D0F12]/55 backdrop-blur-xs">
          {cases.map((c, index) => {
            const progress = progressByCase[c.id];
            const isActive = previewIndex === index && !proceduralExpanded;
            const num = String(index + 1).padStart(2, '0');
            const displayTitle = c.title.replace(/^Case\s*\d+\s*:\s*/i, '').toUpperCase();

            return (
              <button
                key={c.id}
                type="button"
                onMouseEnter={() => handleRowHover(c, index)}
                onFocus={() => handleRowHover(c, index)}
                onClick={() => {
                  playSwitchClick();
                  onSelectCase(c.id);
                }}
                className={`group relative flex w-full items-center justify-between gap-3 py-3 pr-3 pl-4 text-left transition-colors ${
                  isActive ? 'bg-[#14171C]/75' : 'hover:bg-[#14171C]/65'
                }`}
              >
                {/* Sliding International Hardware Orange Accent Bar */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-[3px] transition-all duration-150 ${
                    isActive
                      ? 'bg-[#FF4D1A] opacity-100'
                      : 'bg-[#FF4D1A] opacity-0 group-hover:opacity-100'
                  }`}
                />

                <span className="flex min-w-0 items-baseline gap-2.5 font-mono">
                  <span className="text-xs font-semibold tabular-nums text-[#7A838E]">
                    {num}
                  </span>
                  <span className="truncate font-display text-sm font-semibold tracking-wide text-[#F2F0EA] group-hover:text-white">
                    {displayTitle}
                  </span>
                  <span className="text-[10px] font-medium text-[#7A838E]">
                    · {shortDiffLabel(c.difficulty)}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-2 font-mono text-[10px]">
                  {progress?.solved ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#3FB950]">
                      <Check className="h-3 w-3" />
                      SOLVED · {progress.bestRank}
                    </span>
                  ) : c.code === 'CC-01' ? (
                    <span className="font-semibold tracking-wider text-[#FF4D1A]">
                      START HERE
                    </span>
                  ) : progress ? (
                    <span className="tabular-nums text-[#E2B753]">
                      {progress.bestScore}%
                    </span>
                  ) : null}
                  <ChevronRight className="h-3.5 w-3.5 text-[#7A838E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF4D1A]" />
                </span>
              </button>
            );
          })}

          {/* 05 Procedural Case Generator Toggle Row */}
          <div>
            <button
              type="button"
              aria-expanded={proceduralExpanded}
              onMouseEnter={() => handleRowHover(null, 4)}
              onFocus={() => handleRowHover(null, 4)}
              onClick={() => {
                playSwitchClick();
                setProceduralExpanded((prev) => !prev);
                onPreviewCase(null, 4);
              }}
              className={`group relative flex w-full items-center justify-between gap-3 py-3 pr-3 pl-4 text-left transition-colors ${
                proceduralExpanded || previewIndex === 4
                  ? 'bg-[#14171C]/75'
                  : 'hover:bg-[#14171C]/65'
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 w-[3px] transition-all duration-150 ${
                  proceduralExpanded || previewIndex === 4
                    ? 'bg-[#E2B753] opacity-100'
                    : 'bg-[#E2B753] opacity-0 group-hover:opacity-100'
                }`}
              />

              <span className="flex items-baseline gap-2.5 font-mono">
                <span className="text-xs font-semibold tabular-nums text-[#7A838E]">05</span>
                <span className="font-display text-sm font-semibold tracking-wide text-[#F2F0EA]">
                  GENERATE SAMPLE CASE
                </span>
                <span className="text-[10px] font-medium text-[#E2B753]">· SEEDED</span>
              </span>

              <ChevronRight
                className={`h-3.5 w-3.5 text-[#7A838E] transition-transform ${
                  proceduralExpanded ? 'rotate-90 text-[#E2B753]' : 'group-hover:text-[#E2B753]'
                }`}
              />
            </button>

            {/* Compact Inline Hardware Strip when 05 is Expanded */}
            {proceduralExpanded && (
              <form
                onSubmit={handleGenerateSubmit}
                className="space-y-3 border-t border-[#242930] bg-[#0D0F12]/90 p-3.5 font-mono backdrop-blur-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div role="group" aria-label="Procedural case difficulty" className="flex gap-1">
                    {DIFFICULTY_OPTIONS.map((opt) => {
                      const active = difficulty === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playSwitchClick();
                            setDifficulty(opt.id);
                          }}
                          aria-pressed={active}
                          className={`border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'border-[#FF4D1A] bg-[#FF4D1A]/20 text-[#FF4D1A]'
                              : 'border-[#242930] bg-[#0A0B0D] text-[#7A838E] hover:text-[#F2F0EA]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label htmlFor={seedFieldId} className="text-[10px] text-[#A6B0BC]">
                      Seed
                    </label>
                    <input
                      id={seedFieldId}
                      type="number"
                      required
                      min={MIN_SEED}
                      max={MAX_SEED}
                      value={seedInput}
                      onChange={(e) => setSeedInput(e.target.value)}
                      aria-invalid={!validSeed}
                      className="w-24 border border-[#242930] bg-[#0A0B0D] px-2 py-1 text-xs tabular-nums text-[#F2F0EA] focus:border-[#E2B753] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleRandomizeSeed}
                      title="Randomize seed"
                      className="inline-flex items-center gap-1 border border-[#242930] bg-[#0A0B0D] px-2 py-1 text-[11px] text-[#7A838E] hover:border-[#E2B753] hover:text-[#E2B753]"
                    >
                      <Dices className="h-3 w-3" />
                      RANDOM
                    </button>
                  </div>
                </div>

                <p className="font-sans text-[11px] text-[#7A838E]">
                  {selectedDiffMeta.description} Seed: {MIN_SEED}–{MAX_SEED}; reuse it with the same difficulty to repeat a case.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  {validSeed ? <CopyCaseLinkButton
                    seed={parsedSeed}
                    difficulty={difficulty}
                    label="COPY CASE LINK"
                    compact
                  /> : <span role="alert" className="text-xs text-[#ff926b]">Enter a whole number from 1 to 999999.</span>}
                  <button
                    type="submit" disabled={!validSeed}
                    className="disabled:opacity-50 inline-flex items-center gap-1.5 border border-[#FF4D1A] bg-[#FF4D1A] px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-[#0A0B0D] transition-colors hover:bg-[#ff6538]"
                  >
                    OPEN SAMPLE BRIEF
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </nav>

        {/* Sleek 2-Line Minimal Preview Below List */}
        {!proceduralExpanded && activePreviewCase && (
          <div className="mt-4 space-y-1 pl-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-wider text-[#E2B753] uppercase">
              <span>{activePreviewCase.location}</span>
              <span className="text-[#7A838E]">//</span>
              <span className="tabular-nums">
                {activePreviewCase.flightDurationSec.toFixed(1)}S BLACK-BOX LOG
              </span>
            </div>
            <p className="line-clamp-2 font-sans text-xs leading-relaxed text-[#7A838E]">
              {activePreviewCase.missionSummary}
            </p>
          </div>
        )}
      </div>

      {/* Minimal Bottom Bar: Signal Scope + Manual / Audio / Simulation Footer */}
      <footer className="pointer-events-auto flex flex-wrap items-end justify-between gap-3">
        <SignalScopeCanvas active={false} />

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#7A838E]">
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onOpenManual();
            }}
            className="hw-glass inline-flex items-center gap-1.5 border px-2.5 py-1 font-semibold text-[#F2F0EA] transition-colors hover:border-[#FF4D1A] hover:text-[#FF4D1A]"
          >
            <BookOpen className="h-3 w-3 text-[#FF4D1A]" />
            <span>FIELD MANUAL [H]</span>
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            className={`hw-glass inline-flex items-center gap-1 border px-2.5 py-1 font-semibold transition-colors ${
              audioEnabled
                ? 'border-[#E2B753]/60 text-[#E2B753]'
                : 'text-[#7A838E] hover:text-[#F2F0EA]'
            }`}
          >
            {audioEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            <span>AUDIO:{audioEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <span className="hw-glass border px-2.5 py-1 tracking-widest uppercase">
            SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
          </span>
        </div>
      </footer>
    </main>
  );
}
