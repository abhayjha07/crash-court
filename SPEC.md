# Crash Court — Technical Specification

> **Safety & Simulation Notice:** All telemetry, flight logs, MAVLink records, and crash scenarios in Crash Court are **100% synthetic** and created strictly for **defensive forensic education**. No real exploit tools, offensive payloads, or live RF/drone hardware interactions exist anywhere in this codebase.

---

## 1. Product Overview

**Crash Court** is a pure client-side, zero-backend 3D drone crash investigation game styled as an NTSB / avionics forensic workbench. Players examine multi-sensor flight telemetry, inspect drone hardware subsystems, correlate anomalies across five synchronized evidence panels, pin primary evidence to a case board, and file a root-cause verdict.

### Core Constraints
- **Zero Backend:** 100% static client-side SPA deployable to GitHub Pages or Netlify. No database, no accounts, no multiplayer, no network calls at runtime.
- **No Physics Engine:** Flight paths, attitudes, vibration spectra, and faults are generated deterministically by pure mathematical builders (`src/domain/telemetryBuilder.ts`).
- **Strict Decoupling:** All domain types, telemetry generators, verification helpers, and scoring logic live in `src/domain/` with zero React or DOM dependencies.
- **Strict TypeScript:** `"strict": true`, `"noUncheckedIndexedAccess": true`, zero `any` types.
- **UI Copy & Chrome:** Crisp, plain technical English; permanent `"SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION"` badge in the application chrome; `font-mono tabular-nums` on every numeric readout.

---

## 2. Unified Domain Schema (`src/domain/types.ts`)

The domain model is pre-designed so Steps 2–6 require zero schema rewrites:

- `CauseId`: `'gps_spoofing' | 'command_injection' | 'mechanical_fault' | 'sensor_attack'`
- `ComponentId`: `'propellers' | 'gps_module' | 'flight_controller' | 'telemetry_radio' | 'battery'`
- `EvidencePanelId`: `'flight_path' | 'gps_imu' | 'message_log' | 'vibration' | 'timeline'`
- `Difficulty`: `'easy' | 'medium' | 'hard'`
- `TelemetryFrame`: 2 Hz (`0.5s`) state snapshot containing:
  - `t`: elapsed seconds
  - `truePos`: `[x, y, z]` ground-truth ENU coordinates in meters (`z` = altitude AGL)
  - `gpsPos`: `[x, y, z]` GPS-reported ENU coordinates in meters
  - `attitudeDeg`: `[roll, pitch, yaw]` degrees
  - `baroAltM`: barometric altitude in meters
  - `gpsAltM`: GPS-reported altitude in meters
  - `gpsImuResidualM`: Euclidean divergence between IMU dead-reckoning and GPS position in meters
  - `imuVelMs`: IMU-integrated horizontal speed (m/s)
  - `gpsVelMs`: GPS-reported horizontal speed (m/s)
  - `motorPwm`: `[m1, m2, m3, m4]` motor command percentages (`0–100`)
  - `vibrationRmsG`: broadband frame vibration RMS (g)
  - `gyroAccelDeltaDeg`: attitude disagreement between gyro integration and accelerometer reference (deg)
  - `batteryV`: pack voltage (V)
- `VibrationBin`: `{ freqHz: number; magnitudeG: number }`
- `MavlinkMessage`: `{ id: string; t: number; seq: number; source: string; msgType: string; command: string; signed: boolean; signatureValid: boolean; duplicateSeq: boolean; notes?: string }`
- `TimelineEvent`: `{ id: string; t: number; severity: 'info' | 'warn' | 'critical'; subsystem: ComponentId; title: string; detail: string }`
- `ClueDefinition`: `{ id: string; panel: EvidencePanelId; subsystem: ComponentId; timestamp?: number; label: string; summary: string; isPrimaryEvidence: boolean; isRedHerring: boolean; explanation: string }`
- `CaseData`: complete self-contained investigation record including metadata (`id`, `code`, `title`, `difficulty`, `seed`, `location`, `incidentDate`, `ownerStatement`, `flightDurationSec`), `trueCause`, `faultOnsetSec`, `impactSec`, `crashSitePose`, `frames`, `vibrationSpectrum`, `messages`, `events`, `clues`, and `mitigations`.

---

## 3. Forensic Signatures by Cause

| Cause ID | Flight Path / GPS-IMU | MAVLink Log | Vibration & Motors |
| :--- | :--- | :--- | :--- |
| `gps_spoofing` | Smooth `gpsPos` / `gpsAltM` drift from `truePos` / `baroAltM`; `gpsImuResidualM > 10 m` | Cleanly signed, monotonic `seq` | Nominal spectrum (`< 0.25 g`), balanced PWM (`55–65%`) |
| `command_injection` | Tight GPS-IMU lock (`residual < 1 m`) until sudden uncommanded maneuver | Duplicate `seq`, unsigned or invalid-signature `SET_MODE` / `SET_ATTITUDE_TARGET` from rogue `sysid` | Nominal until physical ground impact |
| `mechanical_fault` | Tight GPS-IMU lock (`residual < 2 m`), steep roll toward damaged arm | Cleanly signed, monotonic `seq` | Sharp 1x/2x RPM harmonic peaks (`115–180 Hz`), damaged motor PWM saturates (`>= 97%`) |
| `sensor_attack` | Tight GPS-IMU lock (`residual <= 2.2 m`); `gyroAccelDeltaDeg >= 18°` | Cleanly signed, monotonic `seq` | Aliased control-band spike (`8–28 Hz` `>= 0.75 g`), clean RPM band; opposing motor pairs drive asymmetrically |

---

## 4. 6-Step Implementation Roadmap — v1.0 Complete

1. **Step 1 (Complete) — Core Architecture, Schema, Handcrafted Cases & 2D Forensic Workbench**
   - Vite + React + TypeScript + Tailwind CSS + Recharts + Lucide React + Vitest.
   - `SPEC.md` and `AGENT_RULES.md`.
   - `src/domain/types.ts` and deterministic `src/domain/telemetryBuilder.ts` (2 Hz, `0.5s` step).
   - Handcrafted dossiers (`CC-01: Ghost Drift`, `CC-02: Rogue Override`, `CC-03: Blade Shear`) in `src/data/handcraftedCases.ts`.
   - Case Desk, Case Brief, and 3-column Investigation Workspace (Subsystem selector, 5 Evidence Panels with `1–5` shortcuts, Flight Time Scrubber, Evidence Pinboard).
2. **Step 2 (Complete) — Verdict Submission, Scoring & Mitigation Guide**
   - Accessible `<dialog>` Verdict modal + anti-gaming 100-point rubric (`src/domain/scoring.ts`).
   - NTSB-style post-verdict forensic report, defensive mitigations, and safe `localStorage` persistence (`src/lib/progressStorage.ts`).
3. **Step 3 (Complete) — 3D Crash Scene Diorama (`@react-three/fiber` + `@react-three/drei`)**
   - Procedural low-poly 3D crash site diorama and clickable quadcopter subsystems synced to 2D panels, X-Ray frame cutaway (`X`), smooth camera rig (`R`), lazy chunking, and 2D WebGL fallback.
4. **Step 4 (Complete) — 3D "Reconstruct Flight" Replay Mode**
   - Dual 3D flight paths (`truePos` IMU vs `gpsPos` reported), 60 fps `requestAnimationFrame` attitude playback synced to 2D charts, Follow camera, and post-verdict 3D markers strictly gated behind verdict submission.
5. **Step 5 (Complete) — Seeded PRNG Procedural Case Generator**
   - Deterministic Mulberry32 generator (`src/domain/caseGenerator.ts`) with `?seed=...&diff=...` shareable URLs, `Easy`/`Medium`/`Hard` red herrings, and mathematical non-ambiguity thresholds (`src/domain/forensicThresholds.ts`).
6. **Step 6 (Complete) — 4th Cause (`sensor_attack`), Documentation & Static Deployment**
   - Added `sensor_attack` (MEMS gyro aliasing) across `CC-04: Phantom Roll`, procedural generator, 2D panels, and 3D replay markers.
   - Added relative Vite base (`base: './'`), `netlify.toml`, GitHub Pages CI/CD workflow (`.github/workflows/deploy.yml`), and production `README.md`.

---

## 5. Finalized UI, Audio & Onboarding Layer (Live Black-Box Recon Terminal)

- **3D Scene Architecture & Lazy Loading (`src/components/scene/`, `vite.config.ts`)**:
  - `CrashSceneCanvas.tsx` is strictly loaded via `React.lazy()` so `dist/index.html` contains **zero** `vendor-3d` `<link rel="modulepreload">` tags and paints immediately over `AnimatedTopoRadar2D.tsx` while the Three.js bundle streams asynchronously.
  - Rolldown manual chunks isolate `vendor-react`, `vendor-charts`, and `vendor-3d` cleanly without circular chunk imports.
  - Obsidian reconnaissance aesthetic: topographic contour terrain mesh with custom GLSL lidar ring shader (`CrashDiorama.tsx`), `'attract'` mode live smoking wreckage with embers, sparks, and flicker modulation (`CrashEffects.tsx`, `crashFlicker.ts`), `CameraRig.tsx`, `ProceduralDrone.tsx`, and `FlightReplayLayer.tsx`.
- **Optical Recon HUD & Signal Scope (`ReconHudOverlay.tsx`, `SignalScopeCanvas.tsx`, `Workspace.tsx`)**:
  - Live azimuth compass tape synced to orbital camera rotation, `REC` timer, `AUDIO` mute/unmute toggle, and `FX` atmospheric toggle.
  - Real-time `180×42` `SignalScopeCanvas` waveform synchronized to playhead acceleration / carrier signature.
  - Full-bleed viewport Workspace with collapsible evidence drawer (`[1]`–`[5]`), hardware subsystem bar, clue pinning (`ClueStrip.tsx`, `EvidencePinboard.tsx`), and strict post-verdict marker gating in `ResultScreen.tsx`.
- **Procedural Web Audio Synth (`src/lib/soundFx.ts`)**:
  - Zero-dependency Web Audio synthesizer for subtle UI detents, pin clicks, drawer transitions, verdict chimes, and ambient recon feedback (toggled via `AUDIO` control, safely handling autoplay policies).
- **First-Timer Onboarding & Pocket Field Manual (`FieldManualModal.tsx`, `GuidedCoachNote.tsx`, `PanelQuestionBanner.tsx`, `src/lib/onboardingStorage.ts`)**:
  - Accessible via `H` (or `FIELD MANUAL [H]`), with `crash_court_onboarding_v1` `localStorage` persistence so returning investigators are never blocked.
  - `GuidedCoachNote.tsx` provides non-spoiling step-by-step guidance (`GUIDE 1/4`–`4/4`) on `CC-01: Ghost Drift`.
  - Every evidence panel displays a concise Recon Query plus a **Normal vs. Suspicious** baseline threshold before reading charts (`PanelQuestionBanner.tsx`).
