# Crash Court

**Crash Court** is an interactive, browser-based drone crash investigation game built as an NTSB / avionics forensic workbench.

> **SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION**
> All flight logs, GPS/IMU coordinates, vibration spectra, MAVLink message streams, and incident briefings in Crash Court are **100% synthetic** and created strictly for **defensive forensic education**. No real exploit tools, offensive payloads, or live flight hardware connections exist in this application.

## Current Status — Step 1

- **Pure client-side static architecture:** Zero backend, zero database, no accounts.
- **Unified Domain Schema (`src/domain/types.ts`):** Pre-designed for 3D crash scene inspection, flight replay, and seeded procedural generation.
- **3 Hand-Crafted Forensic Cases (`src/data/handcraftedCases.ts`):**
  - `CC-01: Ghost Drift` (`gps_spoofing`)
  - `CC-02: Rogue Override` (`command_injection`)
  - `CC-03: Blade Shear` (`mechanical_fault`)
- **2D Forensic Investigation Workbench:**
  - Case Desk & Incident Brief
  - 5 synchronized evidence panels (`Flight Path & Altitude`, `GPS vs Motion (IMU)`, `MAVLink Message Log`, `Vibration & Motor PWM`, `Event Timeline`) with keyboard shortcuts `1`–`5`
  - Interactive Drone Subsystems inspector and Evidence Pinboard
  - Synchronized Flight Time Scrubber (`0.0s` to `impactSec`) with Play/Pause

## Development

```bash
npm install
npm run dev
npm run typecheck
npm run test
npm run build
```
