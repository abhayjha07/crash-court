import { useCallback, useEffect, useEffectEvent, useState } from 'react';

export type PlaybackSpeed = 0.5 | 1 | 2;

export const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [0.5, 1, 2];

interface UseFlightPlaybackOptions {
  durationSec: number;
  initialTimeSec?: number;
  enableSpaceShortcut?: boolean;
}

export function useFlightPlayback({
  durationSec,
  initialTimeSec = 0,
  enableSpaceShortcut = true,
}: UseFlightPlaybackOptions) {
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(() =>
    Math.min(durationSec, Math.max(0, initialTimeSec)),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  const seek = useCallback(
    (t: number) => {
      if (!Number.isFinite(t)) return;
      setIsPlaying(false);
      setCurrentTimeSec(Math.min(durationSec, Math.max(0, t)));
    },
    [durationSec],
  );

  const reset = useCallback(() => {
    setIsPlaying(false);
    setCurrentTimeSec(0);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentTimeSec >= durationSec) {
      setCurrentTimeSec(0);
    }
    setIsPlaying(true);
  }, [isPlaying, currentTimeSec, durationSec]);

  const readTime = useEffectEvent(() => currentTimeSec);
  useEffect(() => {
    if (!isPlaying) return;
    const startTime = readTime();
    const startedAt = performance.now();
    let request: number;
    const tick = (timestamp: number) => {
      const elapsed = Math.max(0, timestamp - startedAt) / 1000;
      const next = Math.min(durationSec, startTime + elapsed * speed);
      setCurrentTimeSec(next);
      if (next >= durationSec) setIsPlaying(false);
      else request = window.requestAnimationFrame(tick);
    };
    const pauseWhenHidden = () => {
      if (document.hidden) setIsPlaying(false);
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    request = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(request);
      document.removeEventListener('visibilitychange', pauseWhenHidden);
    };
  }, [isPlaying, speed, durationSec]);

  const toggleFromKeyboard = useEffectEvent(togglePlay);
  useEffect(() => {
    if (!enableSpaceShortcut) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.key !== ' ') {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
        return;
      }
      if (document.querySelector('dialog[open]') !== null) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        const role = target.getAttribute('role');
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          tag === 'BUTTON' ||
          tag === 'A' ||
          role === 'button' ||
          role === 'tab' ||
          target.isContentEditable
        ) {
          return;
        }
      }

      event.preventDefault();
      toggleFromKeyboard();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableSpaceShortcut]);

  return {
    currentTimeSec,
    setCurrentTimeSec,
    isPlaying,
    setIsPlaying,
    speed,
    setSpeed,
    seek,
    reset,
    togglePlay,
  };
}
