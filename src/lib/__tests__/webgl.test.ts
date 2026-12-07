import { afterEach, describe, expect, it, vi } from 'vitest';
import { isWebGLAvailable } from '../webgl';

describe('isWebGLAvailable', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns false without throwing in Node / non-browser environments', () => {
    expect(isWebGLAvailable()).toBe(false);
  });

  it('returns false safely when document.createElement or getContext throws or returns null', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: () => null,
      }),
    });
    expect(isWebGLAvailable()).toBe(false);

    vi.stubGlobal('document', {
      createElement: () => {
        throw new Error('Canvas disabled');
      },
    });
    expect(isWebGLAvailable()).toBe(false);
  });

  it('returns true when webgl2 or webgl context is returned', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: (kind: string) => (kind === 'webgl2' ? {} : null),
      }),
    });
    expect(isWebGLAvailable()).toBe(true);
  });
});
