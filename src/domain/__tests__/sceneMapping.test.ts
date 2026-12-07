import { describe, expect, it } from 'vitest';
import { OVERVIEW_CAMERA_PRESET, getSubsystemCameraPreset } from '../scenePresets';
import { EVIDENCE_PANELS, SUBSYSTEMS } from '../subsystems';
import type { EvidencePanelId } from '../types';

const VALID_PANELS = new Set<EvidencePanelId>(EVIDENCE_PANELS.map((p) => p.id));

describe('3D Scene Mapping & Camera Presets', () => {
  it('provides a valid above-ground overview camera preset', () => {
    expect(OVERVIEW_CAMERA_PRESET.position).toHaveLength(3);
    expect(OVERVIEW_CAMERA_PRESET.target).toHaveLength(3);
    expect(OVERVIEW_CAMERA_PRESET.position[1]).toBeGreaterThan(0.5);
    for (const v of [...OVERVIEW_CAMERA_PRESET.position, ...OVERVIEW_CAMERA_PRESET.target]) {
      expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('maps every ComponentId to a valid camera focus preset and valid EvidencePanelId', () => {
    expect(SUBSYSTEMS.length).toBe(5);

    for (const sub of SUBSYSTEMS) {
      expect(VALID_PANELS.has(sub.defaultPanel)).toBe(true);

      const preset = getSubsystemCameraPreset(sub.id);
      expect(preset.position).toHaveLength(3);
      expect(preset.target).toHaveLength(3);
      expect(preset.position[1]).toBeGreaterThan(0.2);

      const dx = preset.position[0] - preset.target[0];
      const dy = preset.position[1] - preset.target[1];
      const dz = preset.position[2] - preset.target[2];
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

      expect(distance).toBeGreaterThan(0.5);
      expect(distance).toBeLessThan(8.0);
    }
  });
});
