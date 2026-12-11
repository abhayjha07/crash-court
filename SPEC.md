# Crash Court — Technical Specification

> **Safety & Simulation Notice:** All telemetry, flight logs, MAVLink records, and crash scenarios in Crash Court are **100% synthetic** and created strictly for **defensive forensic education**. No real exploit tools, offensive payloads, or live RF/drone hardware interactions exist anywhere in this codebase.

---

## 1. Product Overview

**Crash Court** is a pure client-side, zero-backend 3D drone crash investigation game styled as an NTSB / avionics forensic workbench. Players examine multi-sensor flight telemetry, inspect drone hardware subsystems, correlate anomalies across five synchronized evidence panels, pin primary evidence to a case board, and file a root-cause verdict.

### Core Constraints
- **Zero Backend:** 100% static client-side SPA deployable to GitHub Pages or Netlify. No database, accounts, or multiplayer. Google Fonts supplies optional web fonts; case generation and scoring run locally.
- **No Physics Engine:** Flight paths, attitudes, vibration spectra, and faults are generated deterministically by pure mathematical builders (`src/domain/telemetryBuilder.ts`).
- **Strict Decoupling:** All domain types, telemetry generators, verification helpers, and scoring logic live in `src/domain/` with zero React or DOM dependencies.
- **Strict TypeScript:** `"strict": true`, `"noUncheckedIndexedAccess": true`, zero `any` types.
- **UI Copy & Chrome:** Crisp, plain technical English; permanent `"SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION"` badge in the application chrome; `font-mono tabular-nums` on every numeric readout.

---

## 2. Unified Domain Schema (`src/domain/types.ts`)

Core data types:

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

## 4. Implemented UI, Audio & Onboarding Layer (Live Black-Box Recon Terminal)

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
