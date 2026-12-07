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
| `mechanical_fault` | Tight GPS-IMU lock (`residual < 2 m`), steep roll toward damaged arm | Cleanly signed, monotonic `seq` | Sharp 1x/2x RPM harmonic peaks (`145 Hz`, `290 Hz`), damaged motor PWM saturates (`>= 98%`) |
| `sensor_attack` *(Step 6)* | Tight GPS-IMU lock initially; false attitude integration causes erratic drift | Cleanly signed, monotonic `seq` | Acoustic-aliasing resonance spike near gyro natural frequency; motors oscillate asymmetrically |

---

## 4. 6-Step Implementation Roadmap

1. **Step 1 — Core Architecture, Schema, 3 Handcrafted Cases & 2D Forensic Workbench**
   - Vite + React + TypeScript + Tailwind CSS + Recharts + Lucide React + Vitest.
   - `SPEC.md` and `AGENT_RULES.md`.
   - `src/domain/types.ts` and deterministic `src/domain/telemetryBuilder.ts` (2 Hz, `0.5s` step).
   - 3 hand-crafted cases (`CC-01: Ghost Drift`, `CC-02: Rogue Override`, `CC-03: Blade Shear`) in `src/data/handcraftedCases.ts`.
   - Home / Case Desk screen, Case Brief view, and 3-column Investigation Workspace (Subsystem selector, 5 Evidence Panels with keyboard shortcuts `1–5`, synced Flight Time Scrubber, Evidence Pinboard).
   - Vitest invariant suite (`src/domain/__tests__/cases.test.ts`) + initial git commit.
2. **Step 2 — Verdict Submission, Scoring & Mitigation Guide**
   - Interactive Verdict modal/screen selecting root cause + reviewing pinned evidence.
   - Pure domain scoring rubric (`src/domain/scoring.ts`): cause accuracy + pinned evidence precision/recall + red-herring penalty.
   - Plain-English clue breakdown and defensive engineering mitigation guide (`mitigations[]`).
3. **Step 3 — 3D Crash Scene Diorama (`@react-three/fiber` + `@react-three/drei`)**
   - Procedural low-poly 3D crash site diorama (shed roof, delivery pad, tree line) and quadcopter model.
   - Orbit/focus camera controls, clickable drone subsystems synced directly to the Left Column and Evidence Panels, X-Ray frame toggle, and graceful WebGL/2D fallback.
4. **Step 4 — 3D "Reconstruct Flight" Replay Mode**
   - Dual 3D flight paths (`truePos` IMU track vs `gpsPos` reported track) and live drone attitude playback synced to the 2D scrubber `t`.
   - Post-verdict 3D anomaly markers (strictly hidden prior to verdict submission).
5. **Step 5 — Seeded PRNG Procedural Case Generator**
   - Deterministic Mulberry32/xorshift PRNG generator (`src/domain/caseGenerator.ts`) supporting `?seed=...&diff=...` shareable URLs.
   - Easy / Medium / Hard difficulty modes introducing strictly benign red herrings (e.g., normal battery sag, minor wind gust) without violating physical cause invariants.
   - Generator property & invariant test suite.
6. **Step 6 — 4th Cause (`sensor_attack`), Documentation & Deployment**
   - Add `sensor_attack` (gyro acoustic aliasing) to handcrafted/procedural catalog.
   - Production `README.md` with synthetic telemetry notice, architecture overview, and screenshot/GIF capture guide.
   - GitHub Pages & Netlify static deployment configuration.
