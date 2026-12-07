import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, Check, RotateCcw, X } from 'lucide-react';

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
    body: 'Orbit the 3D drone and click any glowing orange part (or use the bottom-left hardware buttons / keys 1–5).',
  },
  {
    step: 2,
    title: "Read the Sheet & Spot What's Wrong",
    body: 'Every paper sheet asks a simple question and shows what normal vs suspicious data looks like.',
  },
  {
    step: 3,
    title: 'Pin 2–4 Clues as Proof',
    body: "Click Pin Evidence on anything abnormal. Don't pin normal/benign noise—precision affects your score!",
  },
  {
    step: 4,
    title: 'File Your Official Verdict',
    body: 'Click the red FILE VERDICT stamp, choose the matching cause, and review the unlocked 3D flight replay.',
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
      'Fake satellite signals pull the reported GPS position and altitude away from where the drone is truly flying.',
    whereToLook: 'GPS Module → GPS / IMU Check (2) & Flight Path (1)',
    telltaleSign:
      'GPS-vs-IMU gap jumps past 10 m and GPS altitude splits from barometer',
  },
  {
    id: 'command_injection',
    title: 'Command Injection',
    badge: 'RADIO / MAVLINK',
    whatHappens:
      'Unauthorized flight commands arrive over the 915 MHz telemetry radio mid-flight, hijacking mode or steering.',
    whereToLook: 'Telemetry Radio → MAVLink Log (3) & Timeline (5)',
    telltaleSign:
      'Unsigned, invalid-signature, or duplicate sequence commands appear in the MAVLink Radio Log',
  },
  {
    id: 'mechanical_fault',
    title: 'Mechanical Fault',
    badge: 'ROTOR / PROPULSION',
    whatHappens:
      'A damaged propeller blade, bent shaft, or motor/ESC failure creates heavy shaking and starves one corner of lift.',
    whereToLook: 'Propellers & Motors → Vibration / PWM (4)',
    telltaleSign:
      'Tall vibration spike at 115–180 Hz + one motor pinned near 100% PWM',
  },
  {
    id: 'sensor_attack',
    title: 'Sensor Attack / Gyro Aliasing',
    badge: 'MEMS GYRO / IMU',
    whatHappens:
      'High-frequency interference folds into the control band, tricking the gyro into sensing tilt on a level drone.',
    whereToLook: 'Flight Controller / IMU → GPS / IMU Check (2) & Vibration / PWM (4)',
    telltaleSign:
      'Low-frequency spike at 8–28 Hz + Gyro vs Accel diverges past 18° while motors counter-steer in opposing pairs',
  },
];

const KEYBOARD_SHORTCUTS: ReadonlyArray<{ keys: string; label: string }> = [
  { keys: '1–5', label: 'Panels' },
  { keys: 'X', label: 'X-Ray' },
  { keys: 'Space', label: 'Play / Pause' },
  { keys: 'R', label: 'Reset Camera' },
  { keys: 'H', label: 'Field Manual' },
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
    onResetWalkthrough();
    setWalkthroughResetAck(true);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={headingId}
      onClose={onClose}
      className="paper-surface m-auto max-h-[calc(100vh-32px)] w-[min(48rem,calc(100vw-24px))] overflow-hidden rounded-[2px] border-2 border-[#B5842A] p-0 text-[#2B2118] shadow-2xl"
    >
      <div className="flex max-h-[calc(100vh-36px)] flex-col">
        {/* Pocket Manual Brass-Bound Header */}
        <header className="flex items-start justify-between gap-4 border-b border-[#C9B99B] bg-[#DFD1B4] px-5 py-4 sm:px-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#9F6F1B] bg-[#D9A441] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#2B2118] uppercase">
                <BookOpen className="h-3 w-3" />
                POCKET REFERENCE
              </span>
              <span className="font-mono text-[10px] font-semibold tracking-wider text-[#6B5B4A] uppercase">
                FORENSIC FIELD HANDBOOK · NO SPOILERS
              </span>
            </div>
            <h1 id={headingId} className="font-stamp text-xl tracking-wide text-[#2B2118] sm:text-2xl">
              FIELD INVESTIGATOR&apos;S MANUAL
            </h1>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Field Manual"
            className="shrink-0 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-1.5 text-[#6B5B4A] hover:border-[#B3261E] hover:text-[#B3261E]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Manual Page Tabs */}
        <div
          role="tablist"
          aria-label="Field Manual Sections"
          className="flex border-b border-[#C9B99B] bg-[#E3D5B6] px-5 pt-2 sm:px-6"
        >
          <button
            type="button"
            role="tab"
            id="manual-tab-steps"
            aria-selected={activeTab === 'steps'}
            onClick={() => setActiveTab('steps')}
            className={`rounded-t-[2px] border border-b-0 px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
              activeTab === 'steps'
                ? 'border-[#C9B99B] bg-[#E8DCC2] text-[#2B2118]'
                : 'border-transparent text-[#6B5B4A] hover:text-[#2B2118]'
            }`}
          >
            How to Play (4 Steps)
          </button>
          <button
            type="button"
            role="tab"
            id="manual-tab-causes"
            aria-selected={activeTab === 'causes'}
            onClick={() => setActiveTab('causes')}
            className={`rounded-t-[2px] border border-b-0 px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
              activeTab === 'causes'
                ? 'border-[#C9B99B] bg-[#E8DCC2] text-[#2B2118]'
                : 'border-transparent text-[#6B5B4A] hover:text-[#2B2118]'
            }`}
          >
            4 Crash Causes (Cheat Sheet)
          </button>
        </div>

        {/* Scrollable Manual Pages */}
        <div
          role="tabpanel"
          aria-labelledby={activeTab === 'steps' ? 'manual-tab-steps' : 'manual-tab-causes'}
          className="paper-scroll flex-1 overflow-y-auto bg-[#E8DCC2] p-5 sm:p-6"
        >
          {activeTab === 'steps' ? (
            <div className="space-y-5">
              <p className="text-xs leading-relaxed text-[#4A3C2E] sm:text-sm">
                Every Crash Court dossier simulates a realistic drone incident using 2 Hz black-box
                telemetry. Follow these four steps on any case:
              </p>

              <ol className="grid gap-3 sm:grid-cols-2">
                {HOW_TO_STEPS.map((item) => (
                  <li
                    key={item.step}
                    className="flex flex-col justify-between rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border border-[#9F6F1B] bg-[#D9A441] font-mono text-xs font-bold text-[#2B2118]">
                          {item.step}
                        </span>
                        <h2 className="font-stamp text-sm font-bold text-[#2B2118]">
                          {item.title}
                        </h2>
                      </div>
                      <p className="text-xs leading-relaxed text-[#4A3C2E]">{item.body}</p>
                    </div>
                  </li>
                ))}
              </ol>

              {/* Keyboard Shortcuts Strip */}
              <section
                aria-label="Keyboard Shortcuts"
                className="rounded-[2px] border border-[#C9B99B] bg-[#EFE5CE] p-3.5"
              >
                <div className="mb-2 font-mono text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
                  Field Workbench Shortcuts
                </div>
                <div className="flex flex-wrap gap-2">
                  {KEYBOARD_SHORTCUTS.map((sc) => (
                    <span
                      key={sc.keys}
                      className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-2 py-1 font-mono text-[11px] text-[#2B2118]"
                    >
                      <kbd className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1 font-semibold text-[#2B2118]">
                        {sc.keys}
                      </kbd>
                      <span className="text-[#4A3C2E]">{sc.label}</span>
                    </span>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-[#4A3C2E] sm:text-sm">
                Compare telemetry anomalies against these four forensic signatures before stamping
                your verdict:
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {CAUSE_CHEAT_SHEET.map((cause) => (
                  <article
                    key={cause.id}
                    className="flex flex-col justify-between rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8CBB0] pb-2">
                        <h2 className="font-stamp text-sm font-bold text-[#2B2118]">
                          {cause.title}
                        </h2>
                        <span className="rounded-[2px] border border-[#B5842A] bg-[#F3DFAD] px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#2B2118]">
                          {cause.badge}
                        </span>
                      </div>

                      <dl className="space-y-2 text-xs">
                        <div>
                          <dt className="font-mono text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
                            What happens
                          </dt>
                          <dd className="mt-0.5 leading-relaxed text-[#4A3C2E]">
                            {cause.whatHappens}
                          </dd>
                        </div>

                        <div>
                          <dt className="font-mono text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
                            Where to look
                          </dt>
                          <dd className="mt-0.5 font-mono text-[11px] font-semibold text-[#2B2118]">
                            {cause.whereToLook}
                          </dd>
                        </div>

                        <div className="rounded-[2px] border-l-2 border-l-[#E4572E] bg-[#EFE5CE] px-2.5 py-1.5">
                          <dt className="font-mono text-[10px] font-bold tracking-wider text-[#B63C19] uppercase">
                            Telltale sign
                          </dt>
                          <dd className="mt-0.5 font-sans text-xs font-medium leading-snug text-[#2B2118]">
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

        {/* Manual Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C9B99B] bg-[#DFD1B4] px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetWalkthroughClick}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#B7A37C] bg-[#EFE5CE] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#4A3C2E] hover:border-[#2B2118] hover:text-[#2B2118]"
            >
              <RotateCcw className="h-3 w-3" />
              Replay Guided Walkthrough
            </button>
            {walkthroughResetAck && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#3B5937]">
                <Check className="h-3 w-3" />
                Guide active on CC-01
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-[2px] border border-[#9E3516] bg-[#E4572E] px-5 py-2 font-stamp text-xs font-bold tracking-wider text-[#F2E9D5] uppercase transition-colors hover:bg-[#CF4820]"
          >
            Start Investigating
          </button>
        </footer>
      </div>
    </dialog>
  );
}
