import type { ComponentId } from './types';

export interface CameraFocusPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export const OVERVIEW_CAMERA_PRESET: CameraFocusPreset = {
  position: [1.64, 1.38, 1.84],
  target: [0, 0.2, 0],
};

export const SUBSYSTEM_CAMERA_PRESETS: Record<ComponentId, CameraFocusPreset> = {
  propellers: {
    position: [1.0, 0.91, 1.06],
    target: [0.34, 0.24, 0.34],
  },
  gps_module: {
    position: [0.95, 1.15, 1.05],
    target: [0, 0.44, -0.04],
  },
  flight_controller: {
    position: [0.88, 1.02, 0.96],
    target: [0, 0.24, 0],
  },
  telemetry_radio: {
    position: [-1.15, 0.88, 0.88],
    target: [-0.22, 0.27, 0.04],
  },
  battery: {
    position: [1.0, 0.72, 1.15],
    target: [0, 0.14, 0],
  },
};

export function getSubsystemCameraPreset(id: ComponentId): CameraFocusPreset {
  return SUBSYSTEM_CAMERA_PRESETS[id];
}
