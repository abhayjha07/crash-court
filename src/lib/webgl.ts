export function isWebGLAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return false;
    }
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') {
      return false;
    }
    const gl2 = canvas.getContext('webgl2');
    if (gl2) {
      return true;
    }
    const gl1 = canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl');
    return Boolean(gl1);
  } catch {
    return false;
  }
}
