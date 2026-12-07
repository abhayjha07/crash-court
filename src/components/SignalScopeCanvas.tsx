import { useEffect, useRef } from 'react';

interface SignalScopeCanvasProps {
  vibrationRmsG?: number;
  residualM?: number;
  active?: boolean;
  className?: string;
}

export function SignalScopeCanvas({
  vibrationRmsG = 0.14,
  residualM = 0.4,
  active = false,
  className = '',
}: SignalScopeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const metricsRef = useRef({ vibrationRmsG, residualM, active });

  metricsRef.current.vibrationRmsG = vibrationRmsG;
  metricsRef.current.residualM = residualM;
  metricsRef.current.active = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const width = 180;
    const height = 42;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let phase = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const { vibrationRmsG: vib, residualM: res, active: isActive } = metricsRef.current;
      phase += dt * (isActive ? 4.2 + vib * 6 : 2.2);

      ctx.clearRect(0, 0, width, height);

      // Subtle center reference reticle
      ctx.strokeStyle = 'rgba(36, 41, 48, 0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width, height * 0.5);
      ctx.stroke();

      // Secondary carrier trace (Steel Blue — represents GNSS baseline)
      const resFactor = isActive ? Math.min(1.6, res / 8) : 0.18;
      ctx.strokeStyle = 'rgba(91, 143, 185, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 2) {
        const t = x / width;
        const y =
          height * 0.5 +
          Math.sin(t * 10 - phase * 0.65) * (2.5 + resFactor * 7.5) * Math.sin(t * Math.PI);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary trace (Amber-Brass normal / Hardware Orange when elevated)
      const vibAmp = isActive ? Math.min(15, 2.2 + vib * 13) : 3.2;
      const freq = isActive ? 14 + Math.min(24, vib * 26) : 12;
      const alertColor = isActive && (vib > 0.45 || res > 5) ? '#FF4D1A' : '#E2B753';

      ctx.strokeStyle = alertColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 2) {
        const t = x / width;
        const envelope = 0.35 + 0.65 * Math.sin(t * Math.PI);
        const harmonic =
          Math.sin(t * freq + phase) * 0.65 +
          Math.sin(t * freq * 2.3 - phase * 1.4) * (isActive && vib > 0.35 ? 0.45 : 0.12);
        const y = height * 0.5 + harmonic * vibAmp * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className={`hw-glass inline-flex flex-col border px-2 py-1 ${className}`}>
      <div className="mb-0.5 flex items-center justify-between gap-2 font-mono text-[9px] tracking-wider text-[#7A838E] uppercase">
        <span>SIG // BLACK-BOX</span>
        <span className="tabular-nums text-[#E2B753]">
          {active ? `${vibrationRmsG.toFixed(2)}g` : 'CARRIER'}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={180}
        height={42}
        className="block h-[42px] w-[180px]"
        aria-label="Live telemetry signal oscilloscope"
      />
    </div>
  );
}
