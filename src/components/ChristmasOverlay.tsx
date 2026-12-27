import React, { useEffect, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';
import { useLanguage } from '../context/ThemeContext';
import { MerryChristmasIntro } from './MerryChristmasIntro';
import {
  WIRE_HEIGHT_PX,
  WIRE_PATH_D,
  WIRE_VIEWBOX_W,
  getWireYSvg,
} from '../utils/christmasWire';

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

interface ChristmasOverlayProps {
  showIntro?: boolean;
}

const STORAGE_KEY = 'kfc_christmas_enabled';

const LIGHT_COLORS = ['#ffffff', '#faf6f0', '#f1eee8', '#fffaf2', '#eae6de', '#f7f3ec'];
const BULB_COUNT = 16;

export const ChristmasOverlay: React.FC<ChristmasOverlayProps> = ({ showIntro = true }) => {
  const { t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? true : saved === '1';
  });
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
      window.dispatchEvent(new CustomEvent('kfc-christmas-toggle', { detail: { enabled } }));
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
      {/* Large Opening Cursive "Merry Christmas" Handwriting Intro */}
      {showIntro && enabled && !introDone && (
        <MerryChristmasIntro onDone={() => setIntroDone(true)} />
      )}

      {enabled && (
        <>
          {/* Continuous Visible Scalloped Fairy-Light Cord */}
          <div
            className="fixed top-0 inset-x-0 pointer-events-none z-[55]"
            style={{ height: `${WIRE_HEIGHT_PX}px` }}
            aria-hidden="true"
          >
            <svg
              className="absolute top-0 left-0 w-full h-full text-[#2b2926]/30"
              viewBox={`0 0 ${WIRE_VIEWBOX_W} ${WIRE_HEIGHT_PX}`}
              preserveAspectRatio="none"
            >
              <path
                d={WIRE_PATH_D}
                fill="none"
                stroke="currentColor"
                strokeWidth="0.95"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {Array.from({ length: BULB_COUNT }).map((_, idx) => {
              const frac = (idx + 0.5) / BULB_COUNT;
              const wireY = getWireYSvg(frac * WIRE_VIEWBOX_W, WIRE_VIEWBOX_W);
              const color = LIGHT_COLORS[idx % LIGHT_COLORS.length];
              return (
                <div
                  key={idx}
                  className="absolute -translate-x-1/2 flex flex-col items-center"
                  style={{
                    left: `${frac * 100}%`,
                    top: `${wireY - 1}px`,
                  }}
                >
                  <span className="w-[2.5px] h-[3px] bg-[#2b2926]/55 rounded-t-[1px]" />
                  <span
                    className="w-[5px] h-[5px] rounded-full animate-pulse"
                    style={{
                      backgroundColor: color,
                      boxShadow: `0 0 6px ${color}cc, 0 0 12px rgba(255,252,246,0.45)`,
                      animationDuration: `${2.8 + (idx % 4) * 0.65}s`,
                      animationDelay: `${(idx % 5) * 0.35}s`,
                    }}
                  />
                </div>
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

      {/* Subtle Floating Holiday Toggle Chip */}
      <button
        type="button"
        onClick={() => setEnabled((v) => !v)}
        id="christmas-snow-toggle-btn"
        title={enabled ? t('christmas.hide', 'Hide Christmas theme') : t('christmas.show', 'Show Christmas theme')}
        aria-label={enabled ? t('christmas.hide', 'Hide Christmas theme') : t('christmas.show', 'Show Christmas theme')}
        aria-pressed={enabled}
        className={`fixed bottom-5 right-5 z-[65] w-9 h-9 rounded-full border flex items-center justify-center transition-all duration-300 cursor-pointer shadow-[0_10px_28px_-10px_rgba(20,18,16,0.28)] ${
          enabled
            ? 'bg-[#141312]/94 text-[#f5f3ef] border-[#141312]/30 hover:bg-[#2a2826]'
            : 'bg-[#faf9f6]/92 text-[#6d6a65] border-[#141312]/15 hover:text-[#141312] hover:border-[#141312]/40'
        }`}
      >
        <Snowflake
          className={`w-3.5 h-3.5 ${enabled ? 'animate-spin' : ''}`}
          style={enabled ? { animationDuration: '16s' } : undefined}
        />
      </button>
    </>
  );
};
