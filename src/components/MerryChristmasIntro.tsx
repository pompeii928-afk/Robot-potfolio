import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '../context/ThemeContext';

interface MerryChristmasIntroProps {
  onDone: () => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const SPARK_COLORS = ['#ffffff', '#f4f2ee', '#e6e3dd', '#d6d2ca', '#faf8f5'];

/**
 * Full-screen opening cursive handwriting reveal ("Merry Christmas") with a
 * moving golden sparkle nib trail and self-drawing calligraphic flourish underline.
 * Auto-dismisses gracefully after ~4.5s or immediately on click / Escape.
 */
export const MerryChristmasIntro: React.FC<MerryChristmasIntroProps> = ({ onDone }) => {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneCalledRef = useRef(false);

  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = () => {
    if (doneCalledRef.current) return;
    doneCalledRef.current = true;
    setVisible(false);
    dismissTimerRef.current = setTimeout(onDone, 550);
  };

  useEffect(() => {
    const autoTimer = setTimeout(dismiss, 4550);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(autoTimer);
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Gentle golden pen-tip sparkles gliding along both lines as the cursive ink writes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const sparks: Spark[] = [];
    const start = performance.now();
    let rafId = 0;
    let last = start;

    const spawn = (x: number, y: number, count = 2) => {
      for (let i = 0; i < count; i++) {
        sparks.push({
          x,
          y,
          vx: -25 + Math.random() * 50,
          vy: -30 + Math.random() * 48,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.55,
          size: 1.4 + Math.random() * 2.6,
          color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
        });
      }
    };

    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, w, h);

      const isMobile = w < 640;
      const cx = w / 2;
      const cy = h / 2;

      // Track pen tip across line 1 ("Merry") 0.25s → 1.55s
      if (t >= 0.25 && t <= 1.55) {
        const u = (t - 0.25) / 1.3;
        const span = Math.min(w * 0.62, isMobile ? 250 : 380);
        const px = cx - span / 2 + span * u;
        const py = cy - (isMobile ? 48 : 66) + Math.sin(u * Math.PI * 5) * (isMobile ? 12 : 18);
        spawn(px, py, 2);

        const g = ctx.createRadialGradient(px, py, 0, px, py, 20);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        g.addColorStop(0.45, 'rgba(226, 224, 218, 0.3)');
        g.addColorStop(1, 'rgba(226, 224, 218, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Track pen tip across line 2 ("Christmas") 1.55s → 3.1s
      if (t >= 1.55 && t <= 3.1) {
        const u = (t - 1.55) / 1.55;
        const span = Math.min(w * 0.84, isMobile ? 320 : 620);
        const px = cx - span / 2 + span * u;
        const py = cy + (isMobile ? 26 : 38) + Math.sin(u * Math.PI * 7) * (isMobile ? 14 : 20);
        spawn(px, py, 3);

        const g = ctx.createRadialGradient(px, py, 0, px, py, 22);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
        g.addColorStop(0.45, 'rgba(226, 224, 218, 0.34)');
        g.addColorStop(1, 'rgba(226, 224, 218, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 28 * dt;
        const alpha = 1 - s.life / s.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (t < 4.9) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          id="merry-christmas-intro-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          onClick={dismiss}
          className="fixed inset-0 z-[145] flex flex-col items-center justify-center bg-zinc-950/82 backdrop-blur-sm cursor-pointer select-none overflow-hidden"
          role="dialog"
          aria-label="Merry Christmas"
        >
          {/* Quiet Frosted-Pearl Radial Ambient Glow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1.05 }}
            transition={{ duration: 2.2, ease: 'easeOut' }}
            className="absolute w-[680px] h-[360px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(244,242,238,0.14) 0%, rgba(160,166,178,0.06) 44%, rgba(0,0,0,0) 75%)',
            }}
          />

          {/* Pearl-Frost Pen-Tip Sparkles Canvas */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          />

          {/* Cursive Handwriting Block */}
          <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
            {/* Line 1: Merry */}
            <motion.div
              initial={{ clipPath: 'inset(-35% 100% -35% -15%)', opacity: 0.85 }}
              animate={{ clipPath: 'inset(-35% -15% -35% -15%)', opacity: 1 }}
              transition={{ duration: 1.32, delay: 0.25, ease: [0.37, 0, 0.63, 1] }}
              className="leading-none"
            >
              <span
                className="block text-transparent bg-clip-text"
                style={{
                  fontFamily: "'Great Vibes', cursive",
                  fontSize: 'clamp(4.1rem, 13.5vw, 9.2rem)',
                  lineHeight: 1.08,
                  paddingInline: '0.18em',
                  backgroundImage:
                    'linear-gradient(125deg, #ffffff 0%, #eae7e1 38%, #c9c5bc 70%, #ffffff 100%)',
                  filter: 'drop-shadow(0 0 22px rgba(255, 255, 255, 0.24))',
                }}
              >
                Merry
              </span>
            </motion.div>

            {/* Line 2: Christmas */}
            <motion.div
              initial={{ clipPath: 'inset(-35% 100% -35% -15%)', opacity: 0.85 }}
              animate={{ clipPath: 'inset(-35% -15% -35% -15%)', opacity: 1 }}
              transition={{ duration: 1.55, delay: 1.52, ease: [0.37, 0, 0.63, 1] }}
              className="-mt-3 sm:-mt-6 leading-none"
            >
              <span
                className="block text-transparent bg-clip-text"
                style={{
                  fontFamily: "'Great Vibes', cursive",
                  fontSize: 'clamp(4.2rem, 14.5vw, 9.8rem)',
                  lineHeight: 1.12,
                  paddingInline: '0.18em',
                  backgroundImage:
                    'linear-gradient(125deg, #ffffff 0%, #f0ede7 36%, #c8c4bc 72%, #f8f6f2 100%)',
                  filter: 'drop-shadow(0 0 24px rgba(255, 255, 255, 0.26))',
                }}
              >
                Christmas
              </span>
            </motion.div>

            {/* Self-Drawing Platinum Calligraphic Flourish Underline */}
            <svg
              className="w-[min(82vw,520px)] h-10 -mt-1 sm:-mt-2 overflow-visible"
              viewBox="0 0 520 44"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="mc-flourish-grad" x1="0" y1="0" x2="520" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#e5e2dc" stopOpacity="0.1" />
                  <stop offset="35%" stopColor="#f5f3ef" stopOpacity="0.9" />
                  <stop offset="75%" stopColor="#d4d0c8" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#e5e2dc" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <motion.path
                d="M28,22 C110,4 195,38 295,18 C365,4 425,30 492,16"
                stroke="url(#mc-flourish-grad)"
                strokeWidth="2.1"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.95, delay: 2.85, ease: [0.22, 1, 0.36, 1] }}
              />
              {/* Tiny centered frost diamond star */}
              <motion.path
                d="M260,31 L262.4,35.6 L267,38 L262.4,40.4 L260,45 L257.6,40.4 L253,38 L257.6,35.6 Z"
                fill="#f5f3ef"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 0.92 }}
                transition={{ duration: 0.45, delay: 3.45, ease: 'backOut' }}
                style={{ transformOrigin: '260px 38px' }}
              />
            </svg>
          </div>

          {/* Subtle Click-to-Skip Hint */}
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ delay: 1.0, duration: 0.6 }}
            className="absolute bottom-7 text-[11px] font-mono tracking-[0.2em] uppercase text-zinc-300"
          >
            {t('christmas.clickToSkip', 'Click to skip')}
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
