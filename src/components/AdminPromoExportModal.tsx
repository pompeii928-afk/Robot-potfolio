import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, X, Square, Loader2, CheckCircle2, AlertCircle, Music } from 'lucide-react';
import { CompetitionReviewItem, ProjectItem } from '../types';
import { fetchStudioPreview } from '../utils/studioStorage';
import { loadPromoThreeModel } from '../utils/promoThreeRenderer';
import { PROMO_TRANSLATIONS } from '../utils/promoTranslations';
import {
  PROMO_AUDIO_CREDIT,
  PROMO_DURATION_SEC,
  PromoAssets,
  PromoAudioHandle,
  PromoCardAsset,
  preloadPromoAudio,
  renderPromoFrame,
  startPromoAudio,
} from '../utils/promoVideoRenderer';
import {
  collectWro2026Cards,
  getWro2026StudioOptions,
  loadPromoImage,
} from './PromoVideoModal';

interface AdminPromoExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectItem[];
  reviews: CompetitionReviewItem[];
}

function pickSupportedMime(): { mimeType: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm' };
  }
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

export const AdminPromoExportModal: React.FC<AdminPromoExportModalProps> = ({
  isOpen,
  onClose,
  projects,
  reviews,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<PromoAssets>({
    logoImg: null,
    cards: [],
    studioPreviewImg: null,
    threeModel: null,
    studioFileName: '',
    studioLoadingLabel: undefined,
  });
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<PromoAudioHandle | null>(null);
  const rafRef = useRef<number>(0);
  const cancelledRef = useRef<boolean>(false);

  const [resolution, setResolution] = useState<'1080p' | '720p'>('1080p');
  const [selectedStudioId, setSelectedStudioId] = useState<string>('');
  const [modelStatus, setModelStatus] = useState<string>('');
  const [modelReady, setModelReady] = useState<boolean>(false);
  const [recording, setRecording] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [savedFileName, setSavedFileName] = useState<string>('');
  const [customAudioFile, setCustomAudioFile] = useState<File | null>(null);
  const customAudioRef = useRef<{ stop: () => void } | null>(null);

  const width = resolution === '1080p' ? 1920 : 1280;
  const height = resolution === '1080p' ? 1080 : 720;

  const studioOptions = useMemo(() => getWro2026StudioOptions(projects), [projects]);

  useEffect(() => {
    if (studioOptions.length === 0) {
      setSelectedStudioId('');
      return;
    }
    if (!studioOptions.some((o) => o.file.id === selectedStudioId)) {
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
    () => collectWro2026Cards(projects, reviews, PROMO_TRANSLATIONS.en.scene5.defaultLabels),
    [projects, reviews]
  );

  const drawPreviewFrame = (tSec: number) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    renderPromoFrame(ctx, width, height, tSec, assetsRef.current, 'en');
  };

  // Load logo + WRO 2026 photos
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
      drawPreviewFrame(11.0);
    });

    return () => {
      active = false;
    };
  }, [isOpen, cardSpecs, width, height]);

  // Load WRO 2026 Studio 2.0 3D model
  useEffect(() => {
    if (!isOpen) {
      assetsRef.current.threeModel?.dispose();
      assetsRef.current.threeModel = null;
      assetsRef.current.studioPreviewImg = null;
      setModelReady(false);
      setModelStatus('');
      return;
    }

    if (!activeStudioFile) {
      assetsRef.current.threeModel?.dispose();
      assetsRef.current.threeModel = null;
      assetsRef.current.studioPreviewImg = null;
      assetsRef.current.studioFileName = 'WRO_2026_ROBOT.io';
      setModelReady(true);
      setModelStatus('No WRO 2026 .io/.ldr file found (using fallback visual)');
      drawPreviewFrame(1.5);
      return;
    }

    let cancelled = false;
    setModelReady(false);
    setModelStatus('Loading WRO 2026 3D model...');
    assetsRef.current.threeModel?.dispose();
    assetsRef.current.threeModel = null;
    assetsRef.current.studioFileName = activeStudioFile.name;

    fetchStudioPreview(activeStudioFile).then(async (url) => {
      if (cancelled || !url) return;
      const img = await loadPromoImage(url);
      if (cancelled) return;
      assetsRef.current.studioPreviewImg = img;
      drawPreviewFrame(11.0);
    });

    loadPromoThreeModel(
      activeStudioFile,
      (label, pct) => {
        if (cancelled) return;
        setModelStatus(`${label} (${pct}%)`);
      },
      () => cancelled
    ).then((model) => {
      if (cancelled) {
        model?.dispose();
        return;
      }
      assetsRef.current.threeModel = model;
      assetsRef.current.studioLoadingLabel = undefined;
      setModelReady(true);
      if (model) {
        setModelStatus(`3D model ready (${model.meta.partCount} parts)`);
      } else {
        setModelStatus('3D parse unavailable (using WRO 2026 preview image)');
      }
      drawPreviewFrame(11.0);
    });

    return () => {
      cancelled = true;
      assetsRef.current.threeModel?.dispose();
      assetsRef.current.threeModel = null;
    };
  }, [isOpen, activeStudioFile]);

  const stopRecording = () => {
    cancelledRef.current = true;
    cancelAnimationFrame(rafRef.current);
    audioRef.current?.stop();
    audioRef.current = null;
    customAudioRef.current?.stop();
    customAudioRef.current = null;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore stop errors
      }
    }
    recorderRef.current = null;
    setRecording(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('modal-open');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      stopRecording();
      document.body.classList.remove('modal-open');
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const handleStartExport = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setErrorMessage('This browser does not support canvas video recording.');
      return;
    }

    setErrorMessage('');
    setSavedFileName('');
    setProgress(0);
    setStatusMessage('Recording English 16:9 YouTube video...');
    cancelledRef.current = false;

    const { mimeType, ext } = pickSupportedMime();
    const videoStream = canvas.captureStream(30);

    audioRef.current?.stop();
    audioRef.current = null;
    customAudioRef.current?.stop();
    customAudioRef.current = null;

    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (customAudioFile) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => undefined);
        }
        const arrayBuf = await customAudioFile.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(arrayBuf);
        const src = audioCtx.createBufferSource();
        src.buffer = decoded;
        const gain = audioCtx.createGain();
        const startAt = audioCtx.currentTime + 0.04;
        gain.gain.setValueAtTime(0.01, startAt);
        gain.gain.linearRampToValueAtTime(0.9, startAt + 0.25);
        gain.gain.setValueAtTime(0.9, startAt + Math.max(0.5, PROMO_DURATION_SEC - 1.2));
        gain.gain.linearRampToValueAtTime(0.001, startAt + PROMO_DURATION_SEC);
        const dest = audioCtx.createMediaStreamDestination();
        src.connect(gain);
        gain.connect(audioCtx.destination);
        gain.connect(dest);
        src.start(startAt);
        src.stop(startAt + PROMO_DURATION_SEC + 0.05);
        tracks.push(...dest.stream.getAudioTracks());
        customAudioRef.current = {
          stop: () => {
            try {
              src.stop();
            } catch {
              // ignore
            }
            void audioCtx.close().catch(() => undefined);
          },
        };
      } catch {
        setErrorMessage('Could not decode that audio file. Please try MP3/WAV/M4A.');
        return;
      }
    } else {
      await preloadPromoAudio();
      const audio = startPromoAudio(0, false);
      audioRef.current = audio;
      if (audio?.destination?.stream) {
        tracks.push(...audio.destination.stream.getAudioTracks());
      }
    }

    const combinedStream = new MediaStream(tracks);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combinedStream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: resolution === '1080p' ? 6_000_000 : 3_500_000,
      });
    } catch {
      audioRef.current?.stop();
      audioRef.current = null;
      customAudioRef.current?.stop();
      customAudioRef.current = null;
      setErrorMessage('Failed to initialize MediaRecorder in this browser.');
      return;
    }

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      audioRef.current?.stop();
      audioRef.current = null;
      customAudioRef.current?.stop();
      customAudioRef.current = null;
      cancelAnimationFrame(rafRef.current);
      setRecording(false);

      if (cancelledRef.current) {
        setStatusMessage('Recording cancelled.');
        setProgress(0);
        return;
      }

      if (chunks.length === 0) {
        setErrorMessage('No video data was captured.');
        return;
      }

      const blob = new Blob(chunks, { type: mimeType || `video/${ext}` });
      const fileName = `kfc-code-chaser-wro2026-en-${resolution}.${ext}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);

      setSavedFileName(fileName);
      setProgress(100);
      setStatusMessage(`Saved ${fileName} (ready for YouTube upload).`);
    };

    recorderRef.current = recorder;
    setRecording(true);

    // Draw initial frame before starting recording
    renderPromoFrame(ctx, width, height, 0, assetsRef.current, 'en');
    recorder.start(250);

    const startPerf = performance.now();
    const tick = () => {
      if (cancelledRef.current) return;
      const elapsed = (performance.now() - startPerf) / 1000;
      const clamped = Math.min(PROMO_DURATION_SEC, elapsed);

      renderPromoFrame(ctx, width, height, clamped, assetsRef.current, 'en');
      setProgress(Math.round((clamped / PROMO_DURATION_SEC) * 100));

      if (elapsed >= PROMO_DURATION_SEC) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[140] bg-black/80 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !recording) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden text-white">
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight">
              Admin YouTube Video Export (English · 16:9)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Records the 28.5s WRO 2026 English intro film with audio for YouTube upload. Only visible on /admin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (recording) stopRecording();
              onClose();
            }}
            className="p-1.5 rounded-md border border-zinc-700 text-zinc-300 hover:text-white hover:border-white cursor-pointer"
            aria-label="Close export modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview Canvas */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="relative w-full aspect-video bg-black border border-zinc-800 rounded-lg overflow-hidden">
            <canvas
              ref={canvasRef}
              width={width}
              height={height}
              className="block w-full h-full object-contain"
            />
            {!modelReady && (
              <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 text-xs text-zinc-200 font-mono">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{modelStatus || 'Preparing WRO 2026 assets...'}</span>
              </div>
            )}
            {recording && (
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-bold font-mono flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                REC {progress}%
              </div>
            )}
          </div>

          {/* Options */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <label className="flex items-center gap-1.5 text-zinc-300">
                <span className="font-mono text-[11px] text-zinc-400">Quality</span>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as '1080p' | '720p')}
                  disabled={recording}
                  className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100 font-mono text-xs cursor-pointer disabled:opacity-50"
                >
                  <option value="1080p">1080p (1920×1080)</option>
                  <option value="720p">720p (1280×720)</option>
                </select>
              </label>

              {studioOptions.length > 1 && (
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <span className="font-mono text-[11px] text-zinc-400">3D Model</span>
                  <select
                    value={selectedStudioId}
                    onChange={(e) => setSelectedStudioId(e.target.value)}
                    disabled={recording}
                    className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100 font-mono text-xs max-w-[200px] truncate cursor-pointer disabled:opacity-50"
                  >
                    {studioOptions.map((opt) => (
                      <option key={opt.file.id} value={opt.file.id}>
                        {opt.file.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded text-zinc-200 font-mono text-[11px] cursor-pointer">
                <Music className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="max-w-[140px] truncate">
                  {customAudioFile ? customAudioFile.name : 'Custom BGM (Optional)'}
                </span>
                <input
                  type="file"
                  accept="audio/*"
                  disabled={recording}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setCustomAudioFile(file);
                  }}
                />
              </label>
              {customAudioFile && !recording && (
                <button
                  type="button"
                  onClick={() => setCustomAudioFile(null)}
                  className="text-[11px] font-mono text-zinc-400 hover:text-white cursor-pointer"
                  title="Use built-in modern track"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {recording ? (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span>Stop ({progress}%)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartExport}
                  disabled={!modelReady}
                  id="admin-start-promo-export-btn"
                  className="px-4 py-2 rounded-md bg-white hover:bg-zinc-200 disabled:opacity-40 text-black text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Record &amp; Save EN Video</span>
                </button>
              )}
            </div>
          </div>

          {/* Progress & Status */}
          {(recording || progress > 0) && (
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-3 text-xs text-zinc-400 font-mono">
            <span className="truncate">{modelStatus}</span>
            {savedFileName && (
              <span className="flex items-center gap-1.5 text-emerald-400 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {savedFileName}
              </span>
            )}
          </div>

          {!customAudioFile && (
            <p className="text-[11px] font-mono text-zinc-500">
              YouTube description credit: {PROMO_AUDIO_CREDIT}
            </p>
          )}

          {statusMessage && !errorMessage && !savedFileName && (
            <p className="text-xs text-zinc-300">{statusMessage}</p>
          )}
          {errorMessage && (
            <p className="text-xs text-rose-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {errorMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
