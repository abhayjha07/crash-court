import { useEffect, useRef } from 'react';

interface AnimatedTopoRadar2DProps {
  className?: string;
}

export function AnimatedTopoRadar2D({ className = '' }: AnimatedTopoRadar2DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    let rafId = 0;
    const startMs = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.max(1, Math.floor(w * dpr));
        canvas.height = Math.max(1, Math.floor(h * dpr));
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    const draw = (now: number) => {
      const { w, h } = resize();
      const t = (now - startMs) / 1000;
      const cx = w * 0.58;
      const cy = h * 0.52;
      const maxR = Math.hypot(w, h) * 0.55;

      ctx.fillStyle = '#0A0B0D';
      ctx.fillRect(0, 0, w, h);

      // Subtle rectangular recon grid
      ctx.strokeStyle = 'rgba(36, 41, 48, 0.36)';
      ctx.lineWidth = 1;
      const step = 48;
      for (let x = cx % step; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = cy % step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Deterministic undulating topographic contour rings
      for (let ring = 1; ring <= 6; ring += 1) {
        const baseR = ring * (maxR / 6.2);
        ctx.strokeStyle =
          ring % 2 === 0 ? 'rgba(42, 50, 59, 0.55)' : 'rgba(91, 143, 185, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const segs = 72;
        for (let i = 0; i <= segs; i += 1) {
          const theta = (i / segs) * Math.PI * 2;
          const wobble =
            Math.sin(theta * 3 + ring * 0.7) * 10 +
            Math.cos(theta * 5 - ring * 0.4 + t * 0.08) * 5;
          const r = baseR + wobble;
          const px = cx + Math.cos(theta) * r;
          const py = cy + Math.sin(theta) * r * 0.76;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Expanding lidar pulse every 5s
      const lidarPhase = (t % 5) / 5;
      const lidarR = 20 + lidarPhase * maxR * 0.9;
      ctx.strokeStyle = `rgba(226, 183, 83, ${(1 - lidarPhase) * 0.35})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, lidarR, lidarR * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Sweeping radar radial line
      const angle = t * 0.7;
      ctx.strokeStyle = 'rgba(255, 77, 26, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR * 0.76);
      ctx.stroke();

      // Center impact ping
      ctx.fillStyle = '#FF4D1A';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
