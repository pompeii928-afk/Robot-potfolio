import React, { useEffect, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftPhase: number;
  driftSpeed: number;
  opacity: number;
  isStar: boolean;
}

const STORAGE_KEY = 'kfc_christmas_enabled';

const LIGHT_COLORS = ['#fbbf24', '#ef4444', '#10b981', '#fef3c7', '#f87171', '#34d399'];

export const ChristmasOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? true : saved === '1';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = width < 640 ? 48 : 85;
    const flakes: Flake[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.6 + Math.random() * 3.4,
      vy: 26 + Math.random() * 52,
      vx: -8 + Math.random() * 16,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.7 + Math.random() * 1.1,
      opacity: 0.48 + Math.random() * 0.46,
      isStar: i % 9 === 0,
    }));

    let rafId = 0;
    let last = performance.now();

    const drawCrystal = (x: number, y: number, r: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = `rgba(148, 163, 184, ${(alpha * 0.75).toFixed(3)})`;
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-r * 1.35, 0);
        ctx.lineTo(r * 1.35, 0);
        ctx.stroke();
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const tSec = now / 1000;

      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(tSec * f.driftSpeed + f.driftPhase) * 18) * dt;

        if (f.y > height + 12) {
          f.y = -12;
          f.x = Math.random() * width;
        }
        if (f.x < -12) f.x = width + 12;
        if (f.x > width + 12) f.x = -12;

        if (f.isStar) {
          drawCrystal(f.x, f.y, f.r, f.opacity);
        } else {
          // Subtle slate-ice rim so flakes read clearly on BOTH light white & dark surfaces
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 0.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(148, 163, 184, ${(f.opacity * 0.34).toFixed(3)})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity.toFixed(3)})`;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled]);

  return (
    <>
      {enabled && (
        <>
          {/* Minimal Festive Top Fairy-Light Wire */}
          <div
            className="fixed top-0 inset-x-0 pointer-events-none z-[55] h-7 overflow-hidden flex items-start justify-around px-2"
            aria-hidden="true"
          >
            <svg
              className="absolute top-0 left-0 w-full h-7 text-zinc-400/50"
              viewBox="0 0 1200 28"
              preserveAspectRatio="none"
            >
              <path
                d="M0,4 Q150,22 300,4 T600,4 T900,4 T1200,4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </svg>
            {Array.from({ length: 16 }).map((_, idx) => {
              const color = LIGHT_COLORS[idx % LIGHT_COLORS.length];
              const yOffset = idx % 2 === 0 ? 'mt-2' : 'mt-3.5';
              return (
                <span
                  key={idx}
                  className={`${yOffset} relative w-1.5 h-1.5 rounded-full animate-pulse`}
                  style={{
                    backgroundColor: color,
                    boxShadow: `0 0 8px ${color}`,
                    animationDuration: `${1.8 + (idx % 4) * 0.45}s`,
                    animationDelay: `${(idx % 5) * 0.25}s`,
                  }}
                />
              );
            })}
          </div>

          {/* Crisp Falling Snowfall Canvas */}
          <canvas
            ref={canvasRef}
            className="fixed inset-0 w-full h-full pointer-events-none z-[60]"
            aria-hidden="true"
          />
        </>
      )}

      {/* Subtle Floating Snow Toggle Chip */}
      <button
        type="button"
        onClick={() => setEnabled((v) => !v)}
        id="christmas-snow-toggle-btn"
        title={enabled ? 'Hide snow' : 'Show snow'}
        aria-label={enabled ? 'Hide snow' : 'Show snow'}
        className={`fixed bottom-4 right-4 z-[65] w-9 h-9 rounded-full border flex items-center justify-center transition-all cursor-pointer shadow-sm ${
          enabled
            ? 'bg-zinc-950 text-white border-zinc-800 hover:bg-zinc-800'
            : 'bg-white/90 text-zinc-500 border-zinc-300 hover:text-black hover:border-zinc-500'
        }`}
      >
        <Snowflake className={`w-4 h-4 ${enabled ? 'animate-spin' : ''}`} style={enabled ? { animationDuration: '12s' } : undefined} />
      </button>
    </>
  );
};
