import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Globe,
} from 'lucide-react';
import { AboutConfig, CompetitionReviewItem, ProjectItem, ProjectStudioFile } from '../types';
import { Language, useLanguage } from '../context/ThemeContext';
import { BUNDLED_ASSETS, resolveAssetUrl } from '../utils/assetHelper';
import { fetchStudioPreview } from '../utils/studioStorage';
import { loadPromoThreeModel } from '../utils/promoThreeRenderer';
import { PROMO_LANG_OPTIONS, PROMO_TRANSLATIONS } from '../utils/promoTranslations';
import {
  PROMO_DURATION_SEC,
  PROMO_SCENES,
  PromoAssets,
  PromoAudioHandle,
  PromoCardAsset,
  preloadPromoAudio,
  renderPromoFrame,
  startPromoAudio,
  unlockPromoAudio,
} from '../utils/promoVideoRenderer';

interface PromoVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects?: ProjectItem[];
  aboutData?: AboutConfig;
  reviews?: CompetitionReviewItem[];
}

export interface StudioOption {
  projectTitle: string;
  file: ProjectStudioFile;
}

const BUNDLED_STOCK_URLS = new Set<string>(Object.values(BUNDLED_ASSETS));

function isStockPlaceholderUrl(url: string): boolean {
  const resolved = resolveAssetUrl(url, '');
  if (!resolved) return true;
  if (BUNDLED_STOCK_URLS.has(resolved)) return true;
  if (resolved.includes('/src/assets/images/')) return true;
  return false;
}

function isWro2026Text(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('wro2026') || lower.includes('wro_2026') || lower.includes('wro_26')) {
    return true;
  }
  return lower.includes('wro') && (lower.includes('2026') || /\b26\b/.test(lower));
}

function isWro2026Project(p: ProjectItem): boolean {
  const hay = `${p.projectId || ''} ${p.title || ''} ${p.summary || ''} ${(p.tags || []).join(' ')}`;
  return isWro2026Text(hay);
}

function isWro2026Review(r: CompetitionReviewItem): boolean {
  const hay = `${r.title || ''} ${r.competition || ''} ${r.period || ''}`;
  return isWro2026Text(hay);
}

export function loadPromoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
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

function computeCanvasSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 720 };
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const maxDim = 1600;
  const rawW = vw * dpr;
  const rawH = vh * dpr;
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
  return {
    width: Math.max(360, Math.round(rawW * scale)),
    height: Math.max(360, Math.round(rawH * scale)),
  };
}

/**
 * Strictly collects WRO 2026 images only (project cover, Studio 2.0 thumbnail,
 * WRO 2026 competition photos, and the official WRO 2026 image).
 */
export function getWro2026StudioOptions(projects: ProjectItem[]): StudioOption[] {
  const wroProjects = projects.filter(isWro2026Project);
  const list: StudioOption[] = [];
  for (const p of wroProjects) {
    for (const sf of p.studioFiles || []) {
      list.push({ projectTitle: p.title || p.projectId, file: sf });
    }
  }
  if (list.length === 0) {
    for (const p of projects) {
      for (const sf of p.studioFiles || []) {
        if (isWro2026Text(sf.name)) {
          list.push({ projectTitle: p.title || p.projectId, file: sf });
        }
      }
    }
  }
  return list;
}

export function collectWro2026Cards(
  projects: ProjectItem[],
  reviews: CompetitionReviewItem[],
  defaultLabels: [string, string, string]
): Array<{ src: string; label: string }> {
  const wroProjects = projects.filter(isWro2026Project);
  const wroReviews = reviews.filter(isWro2026Review);

  const realCandidates: Array<{ src: string; label: string }> = [];
  const seen = new Set<string>();

  const pushUnique = (rawSrc: string | undefined, label: string) => {
    const src = resolveAssetUrl(rawSrc, '');
    if (!src || seen.has(src)) return;
    if (isStockPlaceholderUrl(src)) return;
    if (src.includes('kfc_codechaser_logo') || src.includes('favicon')) return;
    seen.add(src);
    realCandidates.push({ src, label });
  };

  // 1. WRO 2026 project cover photos
  for (const p of wroProjects) {
    pushUnique(p.image, p.title || defaultLabels[0]);
  }

  // 2. WRO 2026 Studio 2.0 embedded renders
  for (const p of wroProjects) {
    for (const sf of p.studioFiles || []) {
      if (sf.thumbnailUrl) {
        pushUnique(sf.thumbnailUrl, sf.name.replace(/\.[^.]+$/, '') || defaultLabels[1]);
      }
    }
  }

  // 3. WRO 2026 competition review cover & mission photos
  for (const r of wroReviews) {
    pushUnique(r.coverImage, r.title || r.competition || defaultLabels[2]);
    for (const img of r.day2?.surpriseMission?.images || []) {
      pushUnique(img.src, img.name || r.title || defaultLabels[2]);
    }
    for (const img of r.day3?.challengeMission?.images || []) {
      pushUnique(img.src, img.name || r.title || defaultLabels[2]);
    }
  }

  // 4. Shipped WRO 2026 image
  pushUnique('/wro-oc-regular-apac-india-2026.webp', 'WRO 2026');

  return realCandidates.slice(0, 3);
}

export const PromoVideoModal: React.FC<PromoVideoModalProps> = ({
  isOpen,
  onClose,
  projects = [],
  reviews = [],
}) => {
  const { lang: siteLang } = useLanguage();
  const [videoLang, setVideoLang] = useState<Language>(siteLang);

  // Sync video language with site language each time the modal opens
  useEffect(() => {
    if (isOpen) {
      setVideoLang(siteLang);
    }
  }, [isOpen, siteLang]);

  const copy = PROMO_TRANSLATIONS[videoLang] || PROMO_TRANSLATIONS.en;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<PromoAssets>({
    logoImg: null,
    cards: [],
    studioPreviewImg: null,
    threeModel: null,
    studioFileName: '',
    studioLoadingLabel: undefined,
  });
  const audioRef = useRef<PromoAudioHandle | null>(null);
  const playStartPerfRef = useRef<number>(0);
  const playStartOffsetRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(0);
  const langRef = useRef<Language>(videoLang);
  langRef.current = videoLang;

  // Automatically adapt canvas resolution to the user's device viewport
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>(computeCanvasSize);
  const sizeRef = useRef(canvasSize);
  sizeRef.current = canvasSize;

  useEffect(() => {
    if (!isOpen) return;
    const handleResize = () => {
      const next = computeCanvasSize();
      setCanvasSize(next);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [isOpen]);

  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [modelStatus, setModelStatus] = useState<string>('');
  const [modelProgress, setModelProgress] = useState<number>(0);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const audioBlockedRef = useRef(audioBlocked);
  audioBlockedRef.current = audioBlocked;
  const muteBtnRef = useRef<HTMLButtonElement>(null);
  const soundPromptBtnRef = useRef<HTMLButtonElement>(null);

  // Strictly select Studio 2.0 3D files belonging to WRO 2026
  const studioOptions = useMemo<StudioOption[]>(
    () => getWro2026StudioOptions(projects),
    [projects]
  );

  const [selectedStudioId, setSelectedStudioId] = useState<string>('');

  useEffect(() => {
    if (studioOptions.length === 0) {
      setSelectedStudioId('');
      return;
    }
    const exists = studioOptions.some((o) => o.file.id === selectedStudioId);
    if (!exists) {
      const preferred =
        studioOptions.find((o) => o.file.ldrUrl && (o.file.partCount || 0) > 0) ||
        studioOptions.find((o) => o.file.ldrUrl) ||
        studioOptions[0];
      setSelectedStudioId(preferred.file.id);
    }
  }, [studioOptions, selectedStudioId]);

  const activeStudioFile = useMemo(
    () => studioOptions.find((o) => o.file.id === selectedStudioId)?.file || null,
    [studioOptions, selectedStudioId]
  );

  const cardSpecs = useMemo(
    () => collectWro2026Cards(projects, reviews, copy.scene5.defaultLabels),
    [projects, reviews, copy.scene5.defaultLabels]
  );

  // Load real site logo + WRO 2026 project photos
  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    Promise.all([
      loadPromoImage('/kfc_codechaser_logo.png'),
      Promise.all(
        cardSpecs.map(async (c): Promise<PromoCardAsset> => ({
          img: await loadPromoImage(c.src),
          label: c.label,
        }))
      ),
    ]).then(([logoImg, loadedCards]) => {
      if (!active) return;
      assetsRef.current.logoImg = logoImg;
      assetsRef.current.cards = loadedCards;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        renderPromoFrame(
          ctx,
          sizeRef.current.width,
          sizeRef.current.height,
          currentTimeRef.current,
          assetsRef.current,
          langRef.current
        );
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen, cardSpecs]);

  // Load real WRO 2026 Studio 2.0 3D model
  useEffect(() => {
    if (!isOpen) {
      assetsRef.current.threeModel?.dispose();
      assetsRef.current.threeModel = null;
      assetsRef.current.studioPreviewImg = null;
      assetsRef.current.studioLoadingLabel = undefined;
      setModelStatus('');
      setModelProgress(0);
      return;
    }

    if (!activeStudioFile) {
      assetsRef.current.threeModel?.dispose();
      assetsRef.current.threeModel = null;
      assetsRef.current.studioPreviewImg = null;
      assetsRef.current.studioFileName = 'WRO_2026_ROBOT.io';
      assetsRef.current.studioLoadingLabel = undefined;
      setModelStatus('');
      setModelProgress(0);
      return;
    }

    let cancelled = false;
    assetsRef.current.threeModel?.dispose();
    assetsRef.current.threeModel = null;
    assetsRef.current.studioFileName = activeStudioFile.name;
    assetsRef.current.studioLoadingLabel = PROMO_TRANSLATIONS[langRef.current].scene3.loadingBadge;
    setModelStatus(PROMO_TRANSLATIONS[langRef.current].ui.modelLoading);
    setModelProgress(8);

    fetchStudioPreview(activeStudioFile).then(async (previewUrl) => {
      if (cancelled || !previewUrl) return;
      const img = await loadPromoImage(previewUrl);
      if (cancelled) return;
      assetsRef.current.studioPreviewImg = img;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        renderPromoFrame(
          ctx,
          sizeRef.current.width,
          sizeRef.current.height,
          currentTimeRef.current,
          assetsRef.current,
          langRef.current
        );
      }
    });

    loadPromoThreeModel(
      activeStudioFile,
      (label, progress) => {
        if (cancelled) return;
        setModelStatus(label);
        setModelProgress(progress);
        assetsRef.current.studioLoadingLabel = progress < 100 ? label : undefined;
      },
      () => cancelled
    ).then((model) => {
      if (cancelled) {
        model?.dispose();
        return;
      }
      assetsRef.current.threeModel = model;
      assetsRef.current.studioLoadingLabel = undefined;
      if (model) {
        setModelStatus(PROMO_TRANSLATIONS[langRef.current].ui.modelReady(model.meta.partCount));
        setModelProgress(100);
      } else {
        setModelStatus(PROMO_TRANSLATIONS[langRef.current].ui.modelPreviewFallback);
        setModelProgress(0);
      }
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        renderPromoFrame(
          ctx,
          sizeRef.current.width,
          sizeRef.current.height,
          currentTimeRef.current,
          assetsRef.current,
          langRef.current
        );
      }
    });

    return () => {
      cancelled = true;
      assetsRef.current.threeModel?.dispose();
      assetsRef.current.threeModel = null;
    };
  }, [isOpen, activeStudioFile]);

  // Immediately re-render current frame when language changes while paused
  useEffect(() => {
    if (!isOpen) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      renderPromoFrame(
        ctx,
        canvasSize.width,
        canvasSize.height,
        currentTimeRef.current,
        assetsRef.current,
        videoLang
      );
    }
  }, [isOpen, videoLang, canvasSize.width, canvasSize.height]);

  const stopAudio = () => {
    audioRef.current?.stop();
    audioRef.current = null;
  };

  const startAudioAt = (offsetSec: number) => {
    stopAudio();
    audioRef.current = startPromoAudio(offsetSec, mutedRef.current, {
      getCurrentOffset: () => currentTimeRef.current,
      onStateChange: (state) => {
        setAudioBlocked(state === 'blocked');
      },
    });
  };

  // Sync mute state cleanly via gain node without restarting the soundtrack
  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  // Reset playback and lock body scroll when modal opens
  useEffect(() => {
    if (!isOpen) {
      stopAudio();
      setAudioBlocked(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    void preloadPromoAudio();
    currentTimeRef.current = 0;
    playStartOffsetRef.current = 0;
    playStartPerfRef.current = performance.now();
    setCurrentTime(0);
    setPlaying(true);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove('modal-open');
    };
  }, [isOpen]);

  // Unlock browser autoplay-blocked audio on the very first user gesture anywhere in the modal
  useEffect(() => {
    if (!isOpen || !playing || muted || !audioBlocked) return;
    const handleFirstGesture = (e: Event) => {
      const target = e.target as Node | null;
      if (target && muteBtnRef.current?.contains(target)) {
        return; // Let the mute button handle its own unlock/toggle cleanly
      }
      void unlockPromoAudio().then((state) => {
        if (state === 'running') {
          setAudioBlocked(false);
          if (!audioRef.current) {
            startAudioAt(currentTimeRef.current);
          } else {
            audioRef.current.setMuted(mutedRef.current);
          }
        }
      });
    };
    window.addEventListener('pointerdown', handleFirstGesture, { capture: true });
    window.addEventListener('touchstart', handleFirstGesture, { capture: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture, { capture: true });
      window.removeEventListener('touchstart', handleFirstGesture, { capture: true });
      window.removeEventListener('keydown', handleFirstGesture, { capture: true });
    };
  }, [isOpen, playing, muted, audioBlocked]);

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
      startAudioAt(currentTimeRef.current);
    } else {
      stopAudio();
      renderPromoFrame(
        ctx,
        canvasSize.width,
        canvasSize.height,
        currentTimeRef.current,
        assetsRef.current,
        langRef.current
      );
    }

    const tick = () => {
      if (cancelled) return;
      if (playing) {
        const elapsed = (performance.now() - playStartPerfRef.current) / 1000;
        let nextT = playStartOffsetRef.current + elapsed;
        if (nextT >= PROMO_DURATION_SEC) {
          nextT = 0;
          playStartOffsetRef.current = 0;
          playStartPerfRef.current = performance.now();
          startAudioAt(0);
        }
        currentTimeRef.current = nextT;
        renderPromoFrame(
          ctx,
          sizeRef.current.width,
          sizeRef.current.height,
          nextT,
          assetsRef.current,
          langRef.current
        );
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
      stopAudio();
    };
  }, [isOpen, playing, canvasSize.width, canvasSize.height]);

  // Keyboard shortcuts: Esc close, Space play/pause
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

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
      renderPromoFrame(
        ctx,
        canvasSize.width,
        canvasSize.height,
        clamped,
        assetsRef.current,
        videoLang
      );
    }
    if (playing) {
      startAudioAt(clamped);
    }
  };

  const handleRestart = () => {
    void unlockPromoAudio();
    handleSeek(0);
    setPlaying(true);
  };

  const handleToggleSound = () => {
    if (audioBlockedRef.current || muted) {
      setMuted(false);
      void unlockPromoAudio().then((state) => {
        setAudioBlocked(state === 'blocked');
        if (playing) {
          if (!audioRef.current) {
            startAudioAt(currentTimeRef.current);
          } else {
            audioRef.current.setMuted(false);
          }
        }
      });
    } else {
      setMuted(true);
      audioRef.current?.setMuted(true);
    }
  };

  const soundOnLabel =
    videoLang === 'ko'
      ? '소리 켜기'
      : videoLang === 'ja'
      ? '音声をオン'
      : videoLang === 'zh'
      ? '开启声音'
      : videoLang === 'es'
      ? 'Activar sonido'
      : videoLang === 'de'
      ? 'Ton einschalten'
      : videoLang === 'fr'
      ? 'Activer le son'
      : 'Turn on sound';

  return (
    <div className="fixed inset-0 z-[130] w-screen h-screen bg-black overflow-hidden">
      {/* Full-viewport adaptive video canvas */}
      <canvas
        ref={canvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        onClick={() => setPlaying((p) => !p)}
        className="block w-full h-full cursor-pointer"
      />

      {/* Minimal Floating Top Bar */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-10 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 via-black/45 to-transparent">
        <div className="min-w-0 pointer-events-auto">
          <h3 className="text-xs sm:text-sm font-bold tracking-tight text-white truncate">
            {copy.ui.modalTitle}
          </h3>
          <p className="text-[10px] sm:text-[11px] font-mono text-zinc-300 truncate">
            {copy.sceneLabels[activeScene.index]} · {formatTime(currentTime)} / {formatTime(PROMO_DURATION_SEC)}
            {modelStatus ? ` · ${modelStatus}` : ''}
            {modelProgress > 0 && modelProgress < 100 ? ` (${modelProgress}%)` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pointer-events-auto">
          {studioOptions.length > 1 && (
            <select
              value={selectedStudioId}
              onChange={(e) => setSelectedStudioId(e.target.value)}
              className="bg-zinc-950/90 border border-zinc-700 text-zinc-200 text-[11px] font-mono px-2 py-1 max-w-[140px] sm:max-w-[180px] truncate cursor-pointer focus:outline-none focus:border-white"
              title={copy.ui.modelSelectTitle}
            >
              {studioOptions.map((opt) => (
                <option key={opt.file.id} value={opt.file.id}>
                  {opt.file.name}
                </option>
              ))}
            </select>
          )}

          {/* Language Selector (matches site languages) */}
          <div className="flex items-center gap-1 bg-zinc-950/90 border border-zinc-700 px-2 py-1">
            <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <select
              value={videoLang}
              onChange={(e) => setVideoLang(e.target.value as Language)}
              className="bg-transparent text-zinc-100 text-[11px] font-mono cursor-pointer focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
              aria-label="Video language"
            >
              {PROMO_LANG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-zinc-950 text-white">
                  {opt.short}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onClose}
            id="enter-site-from-intro-btn"
            className="group px-4 sm:px-5 py-2 sm:py-2.5 rounded-md bg-white text-black hover:bg-zinc-100 text-xs sm:text-sm font-extrabold tracking-wide flex items-center gap-2 cursor-pointer transition-all shadow-[0_0_24px_rgba(255,255,255,0.45)] ring-2 ring-white/50 hover:ring-white hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap"
            aria-label={copy.ui.enterSite}
            title={copy.ui.enterSite}
          >
            <span>{copy.ui.enterSite}</span>
            <ArrowRight className="w-4 h-4 stroke-[2.5] group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>

      {/* Minimal Floating Bottom Controls */}
      <div className="pointer-events-none fixed bottom-0 inset-x-0 z-10 px-4 sm:px-6 pt-8 pb-3 sm:pb-4 bg-gradient-to-t from-black/85 via-black/55 to-transparent">
        <div className="pointer-events-auto max-w-6xl mx-auto space-y-2">
          <input
            type="range"
            min={0}
            max={PROMO_DURATION_SEC}
            step={0.05}
            value={currentTime}
            onChange={(e) => handleSeek(Number(e.target.value))}
            className="w-full accent-white cursor-pointer"
            aria-label="Video timeline"
          />

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="px-3 py-1.5 bg-white text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-zinc-200"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? copy.ui.pause : copy.ui.play}</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="p-1.5 bg-zinc-950/80 border border-zinc-700 text-zinc-200 hover:text-white hover:border-white cursor-pointer"
                title={copy.ui.restart}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                ref={muteBtnRef}
                type="button"
                onClick={handleToggleSound}
                className="p-1.5 bg-zinc-950/80 border border-zinc-700 text-zinc-200 hover:text-white hover:border-white cursor-pointer transition-colors"
                title={muted || audioBlocked ? copy.ui.unmute : copy.ui.mute}
              >
                {muted || audioBlocked ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {audioBlocked && !muted && (
              <button
                ref={soundPromptBtnRef}
                type="button"
                onClick={handleToggleSound}
                className="px-3.5 py-1.5 bg-white text-black hover:bg-zinc-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{soundOnLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
