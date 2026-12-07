import { useCallback, useEffect, useRef, useState } from 'react';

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

  const rafIdRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);

  const seek = useCallback(
    (t: number) => {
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
    if (currentTimeSec >= durationSec - 0.02) {
      setCurrentTimeSec(0);
    }
    setIsPlaying(true);
  }, [isPlaying, currentTimeSec, durationSec]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      lastTimestampRef.current = null;
      return;
    }

    const tick = (nowMs: number) => {
      const prevMs = lastTimestampRef.current;
      lastTimestampRef.current = nowMs;

      if (prevMs !== null) {
        const dtSec = Math.min((nowMs - prevMs) / 1000, 0.1);
        setCurrentTimeSec((prevTime) => {
          const nextTime = prevTime + dtSec * speed;
          if (nextTime >= durationSec) {
            setIsPlaying(false);
            return durationSec;
          }
          return nextTime;
        });
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      lastTimestampRef.current = null;
    };
  }, [isPlaying, speed, durationSec]);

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
      togglePlay();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableSpaceShortcut, togglePlay]);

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
