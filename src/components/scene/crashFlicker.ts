/**
 * Deterministic irregular flicker envelope shared between the broken FC LED,
 * electrical spark bursts, and the localized crash <pointLight>.
 */
export function computeCrashFlickerIntensity(elapsedSec: number): number {
  const windowPhase = elapsedSec % 3.4;
  if (windowPhase < 0.1) {
    return 1.0;
  }
  if (windowPhase > 0.18 && windowPhase < 0.27) {
    return 0.85;
  }
  if (windowPhase > 0.62 && windowPhase < 0.72) {
    return 0.65;
  }
  if (windowPhase > 1.82 && windowPhase < 2.02) {
    return 0.95;
  }
  if (windowPhase > 2.05 && windowPhase < 2.15) {
    return 0.45;
  }
  // Subtle ambient ember smolder floor
  return 0.08 + 0.05 * Math.sin(elapsedSec * 5.2);
}
