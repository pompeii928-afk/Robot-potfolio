import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  Loader2,
} from 'lucide-react';
import { BUNDLED_ASSETS } from '../utils/assetHelper';
import {
  PROMO_DURATION_SEC,
  PROMO_SCENES,
  PromoAspect,
  PromoAssets,
  PromoAudioHandle,
  renderPromoFrame,
  startPromoAudio,
} from '../utils/promoVideoRenderer';

interface PromoVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const PromoVideoModal: React.FC<PromoVideoModalProps> = ({ isOpen, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<PromoAssets>({
    logoImg: null,
    heroImg: null,
    blueprintImg: null,
    deliveryImg: null,
  });
  const audioRef = useRef<PromoAudioHandle | null>(null);
  const playStartPerfRef = useRef<number>(0);
  const playStartOffsetRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(0);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const [aspect, setAspect] = useState<PromoAspect>('16:9');
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);

  const width = aspect === '16:9' ? 1280 : 720;
  const height = aspect === '16:9' ? 720 : 1280;

  // Load real site assets once
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.all([
      loadImage('/kfc_codechaser_logo.png'),
      loadImage(BUNDLED_ASSETS.heroRobotArm),
      loadImage(BUNDLED_ASSETS.robotBlueprint),
      loadImage(BUNDLED_ASSETS.deliveryBot),
    ]).then(([logoImg, heroImg, blueprintImg, deliveryImg]) => {
      if (!active) return;
      assetsRef.current = { logoImg, heroImg, blueprintImg, deliveryImg };
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        renderPromoFrame(ctx, width, height, currentTimeRef.current, assetsRef.current);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, width, height]);

  const stopAudio = () => {
    audioRef.current?.stop();
    audioRef.current = null;
  };

  // Reset playback cleanly whenever modal opens
  useEffect(() => {
    if (!isOpen) {
      stopAudio();
      recorderRef.current?.stop();
      recorderRef.current = null;
      setExporting(false);
      setExportProgress(0);
      setExportError(null);
      return;
    }
    currentTimeRef.current = 0;
    playStartOffsetRef.current = 0;
    playStartPerfRef.current = performance.now();
    setCurrentTime(0);
    setPlaying(true);
    setExportError(null);
  }, [isOpen]);

  // Animation loop
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;

    if (playing) {
      playStartOffsetRef.current = currentTimeRef.current;
      playStartPerfRef.current = performance.now();
      stopAudio();
      if (!exporting) {
        audioRef.current = startPromoAudio(currentTimeRef.current, muted);
      }
    } else {
      stopAudio();
      renderPromoFrame(ctx, width, height, currentTimeRef.current, assetsRef.current);
    }

    const tick = () => {
      if (cancelled) return;
      if (playing) {
        const elapsed = (performance.now() - playStartPerfRef.current) / 1000;
        let nextT = playStartOffsetRef.current + elapsed;
        if (nextT >= PROMO_DURATION_SEC) {
          if (exporting) {
            nextT = PROMO_DURATION_SEC;
          } else {
            // Smooth loop on preview
            nextT = 0;
            playStartOffsetRef.current = 0;
            playStartPerfRef.current = performance.now();
            stopAudio();
            audioRef.current = startPromoAudio(0, muted);
          }
        }
        currentTimeRef.current = nextT;
        renderPromoFrame(ctx, width, height, nextT, assetsRef.current);
        setCurrentTime(nextT);
        rafId = requestAnimationFrame(tick);
      }
    };

    if (playing) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (!exporting) stopAudio();
    };
  }, [isOpen, playing, muted, aspect, width, height, exporting]);

  // Keyboard shortcuts: Esc close, Space play/pause
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exporting) onClose();
      if (e.code === 'Space' && !exporting) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, exporting]);

  if (!isOpen) return null;

  const activeScene =
    PROMO_SCENES.find((s) => currentTime >= s.start && currentTime < s.end) ||
    PROMO_SCENES[PROMO_SCENES.length - 1];

  const handleSeek = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(PROMO_DURATION_SEC - 0.01, nextSec));
    currentTimeRef.current = clamped;
    playStartOffsetRef.current = clamped;
    playStartPerfRef.current = performance.now();
    setCurrentTime(clamped);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      renderPromoFrame(ctx, width, height, clamped, assetsRef.current);
    }
    if (playing && !exporting) {
      stopAudio();
      audioRef.current = startPromoAudio(clamped, muted);
    }
  };

  const handleRestart = () => {
    handleSeek(0);
    setPlaying(true);
  };

  const handleExportVideo = () => {
    if (exporting) return;
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setExportError('이 브라우저는 영상 내보내기를 지원하지 않습니다. Chrome 또는 Edge를 이용해주세요.');
      return;
    }

    const preferredTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = preferredTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    setExportError(null);
    setExporting(true);
    setExportProgress(0);
    stopAudio();

    const ctx = canvas.getContext('2d');
    if (ctx) renderPromoFrame(ctx, width, height, 0, assetsRef.current);

    const canvasStream = canvas.captureStream(30);
    const audioHandle = startPromoAudio(0, false);
    audioRef.current = audioHandle;
    const combinedTracks = [
      ...canvasStream.getVideoTracks(),
      ...(audioHandle ? audioHandle.destination.stream.getAudioTracks() : []),
    ];
    const combinedStream = new MediaStream(combinedTracks);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combinedStream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 6_000_000,
      });
    } catch {
      audioHandle?.stop();
      setExporting(false);
      setExportError('영상 인코더를 초기화하지 못했습니다.');
      return;
    }

    recorderRef.current = recorder;
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      audioHandle?.stop();
      audioRef.current = null;
      recorderRef.current = null;
      if (chunks.length > 0) {
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kfc-codechaser-3d-promo-${aspect === '16:9' ? '16x9' : '9x16'}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      setExporting(false);
      setExportProgress(0);
      setPlaying(false);
    };

    currentTimeRef.current = 0;
    const startMs = performance.now();
    recorder.start(250);

    const renderExportTick = () => {
      if (!recorderRef.current) return;
      const elapsed = (performance.now() - startMs) / 1000;
      const t = Math.min(PROMO_DURATION_SEC, elapsed);
      currentTimeRef.current = t;
      setCurrentTime(t);
      setExportProgress(Math.round((t / PROMO_DURATION_SEC) * 100));
      if (ctx) {
        renderPromoFrame(ctx, width, height, t, assetsRef.current);
      }
      if (elapsed < PROMO_DURATION_SEC) {
        requestAnimationFrame(renderExportTick);
      } else {
        setTimeout(() => {
          if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            recorderRef.current.stop();
          }
        }, 120);
      }
    };

    requestAnimationFrame(renderExportTick);
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-6 bg-black/85"
      onClick={() => !exporting && onClose()}
    >
      <div
        className="w-full max-w-5xl bg-zinc-950 border border-zinc-800 text-white overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-tight text-white">
              K.F.C. Code Chaser — 홍보 영상
            </h3>
            <p className="text-[11px] font-mono text-zinc-400">
              {activeScene.label} · {formatTime(currentTime)} / {formatTime(PROMO_DURATION_SEC)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Aspect Switcher (16:9 YouTube / 9:16 Shorts) */}
            <div className="flex border border-zinc-700 overflow-hidden">
              {(['16:9', '9:16'] as PromoAspect[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  disabled={exporting}
                  onClick={() => setAspect(ratio)}
                  className={`px-2.5 py-1 text-[11px] font-mono cursor-pointer transition-colors disabled:opacity-50 ${
                    aspect === ratio
                      ? 'bg-white text-black font-bold'
                      : 'bg-transparent text-zinc-400 hover:text-white'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportVideo}
              disabled={exporting}
              className="px-3 py-1.5 bg-white hover:bg-zinc-200 disabled:opacity-60 text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {exporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{exportProgress}%</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">영상 다운로드 (.webm)</span>
                  <span className="sm:hidden">저장</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={exporting}
              className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-40 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Canvas Viewport */}
        <div className="flex-1 bg-black flex items-center justify-center p-2 sm:p-4 overflow-hidden min-h-[260px]">
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            onClick={() => !exporting && setPlaying((p) => !p)}
            className={`cursor-pointer border border-zinc-800 ${
              aspect === '16:9'
                ? 'w-full max-h-[68vh] aspect-video'
                : 'h-[66vh] max-w-full aspect-[9/16]'
            }`}
          />
        </div>

        {/* Error notice */}
        {exportError && (
          <div className="px-4 py-2 bg-zinc-900 border-t border-zinc-800 text-xs text-zinc-200">
            {exportError}
          </div>
        )}

        {/* Controls Bar */}
        <div className="px-4 sm:px-5 py-3 border-t border-zinc-800 bg-zinc-950 space-y-2.5 shrink-0">
          {/* Timeline Scrubber */}
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={PROMO_DURATION_SEC}
              step={0.05}
              value={currentTime}
              disabled={exporting}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="flex-1 accent-white cursor-pointer disabled:opacity-40"
              aria-label="Video timeline"
            />
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => setPlaying((p) => !p)}
                className="px-3 py-1.5 bg-white text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-zinc-200 disabled:opacity-50"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? '일시정지' : '재생'}</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleRestart}
                className="p-1.5 border border-zinc-700 text-zinc-300 hover:text-white hover:border-white cursor-pointer disabled:opacity-50"
                title="처음부터"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => setMuted((m) => !m)}
                className="p-1.5 border border-zinc-700 text-zinc-300 hover:text-white hover:border-white cursor-pointer disabled:opacity-50"
                title={muted ? '소리 켜기' : '음소거'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Scene Quick-Jump Buttons */}
            <div className="flex items-center gap-1 overflow-x-auto">
              {PROMO_SCENES.map((s) => (
                <button
                  key={s.index}
                  type="button"
                  disabled={exporting}
                  onClick={() => handleSeek(s.start)}
                  className={`px-2 py-1 text-[10px] font-mono border cursor-pointer whitespace-nowrap transition-colors disabled:opacity-40 ${
                    activeScene.index === s.index
                      ? 'bg-white text-black border-white font-bold'
                      : 'border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
