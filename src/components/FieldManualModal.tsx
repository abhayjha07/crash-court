import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, Check, RotateCcw, X } from 'lucide-react';
import { playSwitchClick } from '../lib/soundFx';

interface FieldManualModalProps {
  isOpen: boolean;
  initialTab?: 'steps' | 'causes';
  onClose: () => void;
  onResetWalkthrough: () => void;
}

type ManualTab = 'steps' | 'causes';

const HOW_TO_STEPS: ReadonlyArray<{
  step: number;
  title: string;
  body: string;
}> = [
  {
    step: 1,
    title: 'Inspect the Wreckage',
    body: 'Orbit the 3D drone and click any glowing orange part (or use bottom-left hardware buttons / keys 1–5).',
  },
  {
    step: 2,
    title: "Read the Sheet & Spot What's Wrong",
    body: 'Every telemetry drawer displays a question and a 1-line Normal vs Suspicious baseline.',
  },
  {
    step: 3,
    title: 'Pin 2–4 Clues as Proof',
    body: "Click Pin Evidence on anything abnormal. Don't pin routine/benign noise—precision affects your score.",
  },
  {
    step: 4,
    title: 'File Your Official Verdict',
    body: 'Click FILE VERDICT, lock the matching root cause, and examine the unlocked 3D flight replay.',
  },
];

const CAUSE_CHEAT_SHEET: ReadonlyArray<{
  id: string;
  title: string;
  badge: string;
  whatHappens: string;
  whereToLook: string;
  telltaleSign: string;
}> = [
  {
    id: 'gps_spoofing',
    title: 'GPS Spoofing',
    badge: 'GNSS / POSITION',
    whatHappens:
      'Counterfeit satellite signals pull reported GPS coordinates and altitude away from true inertial flight.',
    whereToLook: 'GPS Module → GPS / IMU Check (2) & Flight Path (1)',
    telltaleSign:
      'GPS-vs-IMU gap jumps past 10 m and GPS altitude splits from barometer',
  },
  {
    id: 'command_injection',
    title: 'Command Injection',
    badge: 'RADIO / MAVLINK',
    whatHappens:
      'Unauthorized flight commands arrive over the 915 MHz telemetry radio mid-flight, hijacking mode or attitude targets.',
    whereToLook: 'Telemetry Radio → MAVLink Log (3) & Timeline (5)',
    telltaleSign:
      'Unsigned, invalid-signature, or duplicate sequence commands appear in the MAVLink Radio Log',
  },
  {
    id: 'mechanical_fault',
    title: 'Mechanical Fault',
    badge: 'ROTOR / PROPULSION',
    whatHappens:
      'A damaged propeller, bent shaft, or motor/ESC fault creates severe harmonic shaking and starves one corner of lift.',
    whereToLook: 'Propellers & Motors → Vibration / PWM (4)',
    telltaleSign:
      'Tall vibration spike at 115–180 Hz + one motor pinned near 100% PWM',
  },
  {
    id: 'sensor_attack',
    title: 'Sensor Attack / Gyro Aliasing',
    badge: 'MEMS GYRO / IMU',
    whatHappens:
      'High-frequency interference aliases down into the control band, tricking the gyro into sensing tilt on a level craft.',
    whereToLook: 'Flight Controller / IMU → GPS / IMU Check (2) & Vibration / PWM (4)',
    telltaleSign:
      'Low-frequency spike at 8–28 Hz + Gyro vs Accel diverges past 18° while motors counter-steer in opposing pairs',
  },
];

const KEYBOARD_SHORTCUTS: ReadonlyArray<{ keys: string; label: string }> = [
  { keys: '1–5', label: 'Panels' },
  { keys: 'X', label: 'X-Ray' },
  { keys: 'Space', label: 'Play / Pause' },
  { keys: 'R', label: 'Reset Cam' },
  { keys: 'H', label: 'Manual' },
  { keys: 'Esc', label: 'Close' },
];

export function FieldManualModal({
  isOpen,
  initialTab = 'steps',
  onClose,
  onResetWalkthrough,
}: FieldManualModalProps) {
  const [activeTab, setActiveTab] = useState<ManualTab>(initialTab);
  const [walkthroughResetAck, setWalkthroughResetAck] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setWalkthroughResetAck(false);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleResetWalkthroughClick = () => {
    playSwitchClick();
    onResetWalkthrough();
    setWalkthroughResetAck(true);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={headingId}
      onClose={onClose}
      className="m-auto max-h-[calc(100vh-32px)] w-[min(48rem,calc(100vw-24px))] overflow-hidden border border-[#242930] bg-[#0D0F12]/95 p-0 text-[#F2F0EA] shadow-2xl backdrop-blur-md"
    >
      <div className="flex max-h-[calc(100vh-36px)] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-[#242930] bg-[#0D0F12] px-5 py-4 sm:px-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 border border-[#FF4D1A]/60 bg-[#FF4D1A]/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#FF4D1A] uppercase">
                <BookOpen className="h-3 w-3" />
                POCKET MANUAL
              </span>
              <span className="font-mono text-[10px] tracking-widest text-[#7A838E] uppercase">
                FORENSIC FIELD REFERENCE · ZERO SPOILERS
              </span>
            </div>
            <h1
              id={headingId}
              className="font-display text-xl font-bold tracking-tight text-[#F2F0EA] uppercase sm:text-2xl"
            >
              BLACK-BOX RECON MANUAL
            </h1>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Field Manual"
            className="shrink-0 border border-[#242930] bg-[#0A0B0D] p-1.5 text-[#7A838E] hover:border-[#F2F0EA] hover:text-[#F2F0EA]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Manual Tabs */}
        <div
          role="tablist"
          aria-label="Field Manual Sections"
          className="flex border-b border-[#242930] bg-[#0A0B0D] px-5 pt-2 sm:px-6"
        >
          <button
            type="button"
            role="tab"
            id="manual-tab-steps"
            aria-selected={activeTab === 'steps'}
            onClick={() => {
              playSwitchClick();
              setActiveTab('steps');
            }}
            className={`border border-b-0 px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
              activeTab === 'steps'
                ? 'border-[#242930] bg-[#0D0F12] text-[#FF4D1A]'
                : 'border-transparent text-[#7A838E] hover:text-[#F2F0EA]'
            }`}
          >
            How to Play (4 Steps)
          </button>
          <button
            type="button"
            role="tab"
            id="manual-tab-causes"
            aria-selected={activeTab === 'causes'}
            onClick={() => {
              playSwitchClick();
              setActiveTab('causes');
            }}
            className={`border border-b-0 px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
              activeTab === 'causes'
                ? 'border-[#242930] bg-[#0D0F12] text-[#FF4D1A]'
                : 'border-transparent text-[#7A838E] hover:text-[#F2F0EA]'
            }`}
          >
            4 Crash Causes (Cheat Sheet)
          </button>
        </div>

        <div
          role="tabpanel"
          aria-labelledby={activeTab === 'steps' ? 'manual-tab-steps' : 'manual-tab-causes'}
          className="hw-scroll flex-1 overflow-y-auto p-5 sm:p-6"
        >
          {activeTab === 'steps' ? (
            <div className="space-y-5">
              <p className="text-xs leading-relaxed text-[#7A838E] sm:text-sm">
                Each Crash Court simulation logs 2 Hz telemetry across 5 onboard subsystems. Follow
                these four steps to isolate root cause:
              </p>

              <ol className="grid gap-3 sm:grid-cols-2">
                {HOW_TO_STEPS.map((item) => (
                  <li
                    key={item.step}
                    className="border border-[#242930] bg-[#0A0B0D]/90 p-4"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-[#FF4D1A]/60 bg-[#FF4D1A]/15 font-mono text-xs font-bold text-[#FF4D1A]">
                        0{item.step}
                      </span>
                      <h2 className="font-display text-sm font-bold text-[#F2F0EA] uppercase">
                        {item.title}
                      </h2>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#7A838E]">{item.body}</p>
                  </li>
                ))}
              </ol>

              <section
                aria-label="Keyboard Shortcuts"
                className="border border-[#242930] bg-[#0A0B0D]/90 p-3.5"
              >
                <div className="mb-2 font-mono text-[10px] font-bold tracking-widest text-[#7A838E] uppercase">
                  WORKBENCH HOTKEYS
                </div>
                <div className="flex flex-wrap gap-2">
                  {KEYBOARD_SHORTCUTS.map((sc) => (
                    <span
                      key={sc.keys}
                      className="inline-flex items-center gap-1.5 border border-[#242930] bg-[#14171C] px-2 py-1 font-mono text-[11px]"
                    >
                      <kbd className="font-semibold text-[#E2B753]">{sc.keys}</kbd>
                      <span className="text-[#7A838E]">{sc.label}</span>
                    </span>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-[#7A838E] sm:text-sm">
                Cross-reference telemetry anomalies against these four forensic signatures before
                locking your verdict:
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {CAUSE_CHEAT_SHEET.map((cause) => (
                  <article
                    key={cause.id}
                    className="flex flex-col justify-between border border-[#242930] bg-[#0A0B0D]/90 p-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242930] pb-2">
                        <h2 className="font-display text-sm font-bold text-[#F2F0EA] uppercase">
                          {cause.title}
                        </h2>
                        <span className="border border-[#E2B753]/50 bg-[#E2B753]/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#E2B753]">
                          {cause.badge}
                        </span>
                      </div>

                      <dl className="space-y-2 text-xs">
                        <div>
                          <dt className="font-mono text-[10px] tracking-wider text-[#7A838E] uppercase">
                            What happens
                          </dt>
                          <dd className="mt-0.5 leading-relaxed text-[#F2F0EA]/85">
                            {cause.whatHappens}
                          </dd>
                        </div>

                        <div>
                          <dt className="font-mono text-[10px] tracking-wider text-[#7A838E] uppercase">
                            Where to look
                          </dt>
                          <dd className="mt-0.5 font-mono text-[11px] font-semibold text-[#5B8FB9]">
                            {cause.whereToLook}
                          </dd>
                        </div>

                        <div className="border-l-2 border-l-[#FF4D1A] bg-[#0D0F12] px-2.5 py-1.5">
                          <dt className="font-mono text-[10px] font-bold tracking-wider text-[#FF4D1A] uppercase">
                            Telltale sign
                          </dt>
                          <dd className="mt-0.5 font-sans text-xs font-medium leading-snug text-[#F2F0EA]">
                            {cause.telltaleSign}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#242930] bg-[#0D0F12] px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetWalkthroughClick}
              className="inline-flex items-center gap-1.5 border border-[#242930] bg-[#0A0B0D] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#7A838E] hover:border-[#F2F0EA] hover:text-[#F2F0EA]"
            >
              <RotateCcw className="h-3 w-3" />
              Replay Guided Walkthrough
            </button>
            {walkthroughResetAck && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#3FB950]">
                <Check className="h-3 w-3" />
                Active on CC-01
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onClose();
            }}
            className="inline-flex items-center justify-center border border-[#FF4D1A] bg-[#FF4D1A] px-5 py-2 font-mono text-xs font-bold tracking-wider text-[#0A0B0D] uppercase transition-colors hover:bg-[#ff6538]"
          >
            Start Investigating
          </button>
        </footer>
      </div>
    </dialog>
  );
}
