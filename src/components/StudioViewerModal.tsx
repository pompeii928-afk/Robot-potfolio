import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Box, Image as ImageIcon, RotateCcw, Loader2 } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ProjectStudioFile } from '../types';
import { useLanguage } from '../context/ThemeContext';
import { parseLdrParts } from '../utils/studioHelper';
import { formatFileSize } from '../utils/codeFileHelper';
import {
  downloadStudioFile,
  fetchStudioLdrText,
  fetchStudioPreview,
} from '../utils/studioStorage';

interface StudioViewerModalProps {
  file: ProjectStudioFile | null;
  onClose: () => void;
}

/** Map LDraw color codes to muted monochrome tones so the 3D preview matches the B&W theme */
function getMonoShade(colorCode: number): number {
  if (colorCode === 0 || colorCode === 256) return 0x18181b;
  if (colorCode === 15 || colorCode === 151) return 0xf4f4f5;
  if (colorCode === 71 || colorCode === 7) return 0xa1a1aa;
  if (colorCode === 72 || colorCode === 8) return 0x52525b;
  const bucket = Math.abs(colorCode * 37) % 5;
  const shades = [0xd4d4d8, 0xb4b4bb, 0x8d8d96, 0x676770, 0x3f3f46];
  return shades[bucket];
}

export const StudioViewerModal: React.FC<StudioViewerModalProps> = ({ file, onClose }) => {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'preview' | '3d'>('preview');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [ldrText, setLdrText] = useState<string | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [parsedCount, setParsedCount] = useState<number>(0);

  const canvasHostRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const initialCameraPosRef = useRef<THREE.Vector3>(new THREE.Vector3(240, 180, 240));

  useEffect(() => {
    if (!file) return;
    if (file.thumbnailUrl) {
      setViewMode('preview');
      setPreviewUrl(file.thumbnailUrl);
    } else if (file.ldrUrl) {
      setViewMode('3d');
      setPreviewUrl(null);
    } else {
      setViewMode('preview');
      setPreviewUrl(null);
    }
    setLdrText(null);
    setParsedCount(file.partCount || 0);

    let active = true;
    if (file.thumbnailUrl) {
      setLoadingPreview(true);
      fetchStudioPreview(file)
        .then((fullUrl) => {
          if (active && fullUrl) setPreviewUrl(fullUrl);
        })
        .finally(() => {
          if (active) setLoadingPreview(false);
        });
    }
    return () => {
      active = false;
    };
  }, [file]);

  useEffect(() => {
    if (!file || viewMode !== '3d' || !file.ldrUrl || ldrText !== null) return;
    let active = true;
    setLoading3d(true);
    fetchStudioLdrText(file)
      .then((text) => {
        if (!active) return;
        setLdrText(text);
        setParsedCount(parseLdrParts(text).length || file.partCount || 0);
      })
      .catch(() => {
        if (active) setLdrText('');
      })
      .finally(() => {
        if (active) setLoading3d(false);
      });
    return () => {
      active = false;
    };
  }, [file, viewMode, ldrText]);

  useEffect(() => {
    if (!file || viewMode !== '3d' || !ldrText || !canvasHostRef.current) return;
    const container = canvasHostRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f4f5);

    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 10000);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
    keyLight.position.set(300, 400, 250);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.35);
    fillLight.position.set(-250, -150, -200);
    scene.add(fillLight);

    const parts = parseLdrParts(ldrText);
    const group = new THREE.Group();
    const boxGeom = new THREE.BoxGeometry(20, 14, 20);
    const edgeGeom = new THREE.EdgesGeometry(boxGeom);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x09090b, transparent: true, opacity: 0.25 });

    const materialCache = new Map<number, THREE.MeshStandardMaterial>();
    const slice = parts.slice(0, 2500);

    for (const part of slice) {
      let mat = materialCache.get(part.colorCode);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: getMonoShade(part.colorCode),
          roughness: 0.55,
          metalness: 0.08,
        });
        materialCache.set(part.colorCode, mat);
      }

      const mesh = new THREE.Mesh(boxGeom, mat);
      const m = part.matrix;
      const mat4 = new THREE.Matrix4().set(
        m[0], -m[1], m[2], part.x,
        -m[3], m[4], -m[5], -part.y,
        m[6], -m[7], m[8], part.z,
        0, 0, 0, 1
      );
      mesh.applyMatrix4(mat4);

      const lower = part.partId.toLowerCase();
      if (lower.includes('wheel') || lower.includes('tyre') || lower.includes('gear')) {
        mesh.scale.set(1.4, 1.4, 1.4);
      } else if (lower.includes('beam') || lower.includes('axle') || lower.includes('liftarm')) {
        mesh.scale.set(0.95, 0.7, 0.95);
      }

      mesh.add(new THREE.LineSegments(edgeGeom, edgeMat));
      group.add(mesh);
    }

    scene.add(group);

    const bbox = new THREE.Box3().setFromObject(group);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    bbox.getCenter(center);
    bbox.getSize(size);
    group.position.sub(center);

    const maxDim = Math.max(size.x, size.y, size.z, 120);
    const grid = new THREE.GridHelper(Math.ceil(maxDim * 2.2), 20, 0xd4d4d8, 0xe4e4e7);
    grid.position.y = -size.y / 2 - 4;
    scene.add(grid);

    const dist = maxDim * 1.9;
    initialCameraPosRef.current.set(dist * 0.85, dist * 0.65, dist * 0.95);
    camera.position.copy(initialCameraPosRef.current);
    camera.lookAt(0, 0, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 40;
    controls.maxDistance = maxDim * 6;
    controlsRef.current = controls;

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
      boxGeom.dispose();
      edgeGeom.dispose();
      edgeMat.dispose();
      materialCache.forEach((m) => m.dispose());
    };
  }, [file, viewMode, ldrText]);

  useEffect(() => {
    if (!file) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [file, onClose]);

  if (!file) return null;

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.copy(initialCameraPosRef.current);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadStudioFile(file);
    } catch (err) {
      console.error('[StudioViewer] Download failed:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-white border border-zinc-300 rounded-xl overflow-hidden flex flex-col text-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 bg-white">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-black truncate font-mono">
              {file.name}
            </h3>
            <p className="text-xs text-zinc-600 font-mono mt-0.5">
              {parsedCount > 0 ? `${parsedCount} ${t('studio.parts', '개 부품')} · ` : ''}
              {formatFileSize(file.size)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="px-3 py-1.5 rounded-md bg-black hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{t('studio.download', '다운로드')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-zinc-600 hover:text-black hover:bg-zinc-100 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 py-2.5 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-4">
            {previewUrl && (
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`pb-1 text-xs font-medium flex items-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                  viewMode === 'preview'
                    ? 'border-black text-black font-semibold'
                    : 'border-transparent text-zinc-600 hover:text-black'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{t('studio.viewPreview', '미리보기')}</span>
              </button>
            )}
            {file.ldrUrl && (
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`pb-1 text-xs font-medium flex items-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                  viewMode === '3d'
                    ? 'border-black text-black font-semibold'
                    : 'border-transparent text-zinc-600 hover:text-black'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>{t('studio.view3d', '3D 구조 보기')}</span>
              </button>
            )}
          </div>

          {viewMode === '3d' && file.ldrUrl && (
            <button
              type="button"
              onClick={handleResetCamera}
              className="px-2.5 py-1 rounded text-xs text-zinc-700 hover:text-black hover:bg-zinc-200 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('studio.resetCamera', '시점 초기화')}</span>
            </button>
          )}
        </div>

        {/* Viewer Body */}
        <div className="flex-1 bg-zinc-100 relative min-h-[380px] sm:min-h-[460px] flex items-center justify-center overflow-hidden">
          {viewMode === 'preview' && previewUrl ? (
            <>
              <img
                src={previewUrl}
                alt={file.name}
                className="max-w-full max-h-[65vh] object-contain p-4"
              />
              {loadingPreview && (
                <div className="absolute top-3 right-3 px-2 py-1 rounded bg-white/90 border border-zinc-200 text-[11px] font-mono text-zinc-600">
                  {t('common.loading', '불러오는 중...')}
                </div>
              )}
            </>
          ) : viewMode === '3d' && file.ldrUrl ? (
            <>
              <div ref={canvasHostRef} className="w-full h-[60vh] min-h-[380px]" />
              {loading3d && (
                <div className="absolute inset-0 bg-zinc-100/90 flex items-center justify-center text-xs font-mono text-zinc-700">
                  {t('common.loading', '불러오는 중...')}
                </div>
              )}
              {!loading3d && ldrText === '' && (
                <div className="absolute inset-0 bg-zinc-100 flex items-center justify-center text-xs text-zinc-600">
                  {t('studio.no3dData', '이 파일에서 3D 구조 데이터를 추출할 수 없습니다.')}
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center space-y-3">
              <Box className="w-10 h-10 text-zinc-400 mx-auto" />
              <p className="text-sm text-zinc-700 font-medium">{file.name}</p>
              <p className="text-xs text-zinc-500">
                {t('studio.no3dData', '미리보기가 없는 파일입니다. 다운로드하여 Studio 2.0에서 열어주세요.')}
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-black text-white text-xs font-medium hover:bg-zinc-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('studio.download', '다운로드')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
