import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Box, Image as ImageIcon, RotateCcw, Loader2 } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LDrawLoader } from 'three/examples/jsm/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/examples/jsm/materials/LDrawConditionalLineMaterial.js';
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

const LDRAW_PARTS_CDN =
  'https://cdn.jsdelivr.net/gh/gkjohnson/ldraw-parts-library@master/complete/ldraw/';

// Shared session cache so repeated parts load instantaneously without extra CDN requests
const ldrawPartTextCache = new Map<string, string | null>();
const ldrawInflightCache = new Map<string, Promise<string>>();

function normalizeLdrText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => {
      if (line.startsWith('0 FILE ')) {
        return `0 FILE ${line.slice(7).trim()}`;
      }
      return line;
    })
    .join('\n');
}

/**
 * Fetches an LDraw part or primitive from jsDelivr with caching and graceful 404 skipping.
 * Always resolves to a string (empty string if missing) so a single unofficial BrickLink
 * Studio 2.0 part never aborts the entire 3D robot assembly.
 */
async function fetchLdrawAsset(
  rawFileName: string,
  missingSet: Set<string>
): Promise<string> {
  const cleaned = rawFileName.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  const lower = cleaned.toLowerCase();
  const cacheKey = lower;

  if (ldrawPartTextCache.has(cacheKey)) {
    const cached = ldrawPartTextCache.get(cacheKey);
    if (cached === null) {
      missingSet.add(cleaned);
      return '';
    }
    return cached ?? '';
  }

  const inflight = ldrawInflightCache.get(cacheKey);
  if (inflight) {
    const text = await inflight;
    if (!text) missingSet.add(cleaned);
    return text;
  }

  const task = (async (): Promise<string> => {
    const candidates: string[] = [];
    const pushUnique = (path: string) => {
      if (!candidates.includes(path)) candidates.push(path);
    };

    if (lower.startsWith('parts/') || lower.startsWith('p/') || lower.startsWith('models/')) {
      pushUnique(lower);
      if (cleaned !== lower) pushUnique(cleaned);
    } else if (lower.startsWith('s/')) {
      pushUnique(`parts/${lower}`);
    } else if (lower.startsWith('48/') || lower.startsWith('8/')) {
      pushUnique(`p/${lower}`);
    } else {
      pushUnique(`parts/${lower}`);
      pushUnique(`p/${lower}`);
      pushUnique(`models/${lower}`);
      if (cleaned !== lower) {
        pushUnique(`parts/${cleaned}`);
        pushUnique(`p/${cleaned}`);
      }
    }

    for (const relPath of candidates) {
      try {
        const res = await fetch(`${LDRAW_PARTS_CDN}${relPath}`);
        if (res.ok) {
          const text = await res.text();
          const normalized = normalizeLdrText(text);
          ldrawPartTextCache.set(cacheKey, normalized);
          return normalized;
        }
      } catch {
        // Try next candidate
      }
    }

    ldrawPartTextCache.set(cacheKey, null);
    missingSet.add(cleaned);
    return '';
  })();

  ldrawInflightCache.set(cacheKey, task);
  try {
    return await task;
  } finally {
    ldrawInflightCache.delete(cacheKey);
  }
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function applyColorMode(root: THREE.Object3D, monochrome: boolean) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of materials) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.color) continue;
      if (std.userData.__origHex === undefined) {
        std.userData.__origHex = std.color.getHex();
      }
      if (monochrome) {
        const orig = new THREE.Color(std.userData.__origHex as number);
        const lum = 0.2126 * orig.r + 0.7152 * orig.g + 0.0722 * orig.b;
        const shade = Math.min(0.92, Math.max(0.08, lum * 0.92 + 0.04));
        std.color.setRGB(shade, shade, shade);
      } else {
        std.color.setHex(std.userData.__origHex as number);
      }
      std.needsUpdate = true;
    }
  });
}

export const StudioViewerModal: React.FC<StudioViewerModalProps> = ({ file, onClose }) => {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'preview' | '3d'>('preview');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [ldrText, setLdrText] = useState<string | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  const [missingPartsCount, setMissingPartsCount] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [monochrome, setMonochrome] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [parsedCount, setParsedCount] = useState<number>(0);

  const canvasHostRef = useRef<HTMLDivElement>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const monochromeRef = useRef(monochrome);

  useEffect(() => {
    monochromeRef.current = monochrome;
    if (modelRootRef.current) {
      applyColorMode(modelRootRef.current, monochrome);
      requestRenderRef.current?.();
    }
  }, [monochrome]);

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
    setRenderError(null);
    setMissingPartsCount(0);
    setLoadingStatus('');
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
    setLoadingStatus('설계 데이터를 불러오는 중...');
    setRenderError(null);

    fetchStudioLdrText(file)
      .then((text) => {
        if (!active) return;
        setLdrText(text);
        setParsedCount(parseLdrParts(text).length || file.partCount || 0);
        if (!text) setLoading3d(false);
      })
      .catch(() => {
        if (active) {
          setLdrText('');
          setLoading3d(false);
        }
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
    const isSoftwareGl = detectSoftwareGl();

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let transitioningCamera = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f4f5);
    scene.fog = new THREE.Fog(0xf4f4f5, 900, 3200);

    const camera = new THREE.PerspectiveCamera(38, width / height, 1, 10000);
    const initialCamPos = new THREE.Vector3(260, 190, 290);
    const initialTarget = new THREE.Vector3(0, 40, 0);
    camera.position.copy(initialCamPos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Procedural studio reflection environment for crisp ABS plastic highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Balanced warm/cool 3-point studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xeef2ff, 0xd4d4d8, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
    keyLight.position.set(320, 520, 360);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    rimLight.position.set(-340, 240, -280);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.target.copy(initialTarget);
    controls.update();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        if (transitioningCamera) {
          camera.position.lerp(initialCamPos, 0.14);
          controls.target.lerp(initialTarget, 0.14);
          if (
            camera.position.distanceTo(initialCamPos) < 1 &&
            controls.target.distanceTo(initialTarget) < 1
          ) {
            camera.position.copy(initialCamPos);
            controls.target.copy(initialTarget);
            transitioningCamera = false;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    resetCameraFnRef.current = () => {
      transitioningCamera = true;
      requestRender();
    };

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      transitioningCamera = false;
    });

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    // Load actual LEGO part geometry using Three.js LDrawLoader
    const loadLdrawModel = async () => {
      const missingParts = new Set<string>();
      const loader = new LDrawLoader();
      loader.smoothNormals = true;
      loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
      loader.setPartsLibraryPath(LDRAW_PARTS_CDN);

      // Patch partsCache.fetchData with our cached, fault-tolerant jsDelivr fetcher
      const partsCache = (loader as unknown as {
        partsCache: { fetchData: (name: string) => Promise<string> };
      }).partsCache;

      let fetchedCount = 0;
      partsCache.fetchData = async (partName: string) => {
        fetchedCount += 1;
        if (!disposed && fetchedCount % 5 === 1) {
          setLoadingStatus(`부품 형상 불러오는 중... (${fetchedCount})`);
        }
        return fetchLdrawAsset(partName, missingParts);
      };

      try {
        setLoadingStatus('재질 정보를 불러오는 중...');
        await loader.preloadMaterials(`${LDRAW_PARTS_CDN}LDConfig.ldr`);
      } catch {
        loader.addDefaultMaterials();
      }

      if (disposed) return;
      setLoadingStatus('모델 구조를 조립하는 중...');

      const normalized = normalizeLdrText(ldrText);

      await new Promise<void>((resolve, reject) => {
        loader.parse(
          normalized,
          (loadedGroup) => {
            if (disposed) {
              resolve();
              return;
            }

            // Flip LDraw coordinates (+Y down) right-side up for Three.js (+Y up)
            loadedGroup.rotation.x = Math.PI;
            loadedGroup.updateMatrixWorld(true);

            // Enable crisp shadows & subtle plastic sheen
            loadedGroup.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (!mesh.isMesh) return;
              mesh.castShadow = !isSoftwareGl;
              mesh.receiveShadow = !isSoftwareGl;
            });

            if (monochromeRef.current) {
              applyColorMode(loadedGroup, true);
            }

            const wrapper = new THREE.Group();
            wrapper.add(loadedGroup);
            wrapper.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(wrapper);
            if (!box.isEmpty()) {
              const center = new THREE.Vector3();
              const size = new THREE.Vector3();
              box.getCenter(center);
              box.getSize(size);

              // Center horizontally and sit flush on ground plane y = 0
              loadedGroup.position.x -= center.x;
              loadedGroup.position.z -= center.z;
              loadedGroup.position.y -= box.min.y;
              wrapper.updateMatrixWorld(true);

              const maxDim = Math.max(size.x, size.y, size.z, 80);

              // Tight directional shadow bounds around the robot
              const shadowBound = maxDim * 1.1;
              keyLight.shadow.camera.left = -shadowBound;
              keyLight.shadow.camera.right = shadowBound;
              keyLight.shadow.camera.top = shadowBound;
              keyLight.shadow.camera.bottom = -shadowBound;
              keyLight.shadow.camera.near = 10;
              keyLight.shadow.camera.far = maxDim * 8;
              keyLight.shadow.camera.updateProjectionMatrix();

              // Ground grid & soft receiving plane offset below y=0 to avoid Z-fighting
              const gridSize = Math.ceil(maxDim * 2.6);
              const grid = new THREE.GridHelper(gridSize, 24, 0xd4d4d8, 0xe4e4e7);
              grid.position.y = -0.4;
              scene.add(grid);

              const floorGeo = new THREE.PlaneGeometry(gridSize * 2, gridSize * 2);
              const floorMat = new THREE.ShadowMaterial({ opacity: 0.14 });
              const floorMesh = new THREE.Mesh(floorGeo, floorMat);
              floorMesh.rotation.x = -Math.PI / 2;
              floorMesh.position.y = -0.5;
              floorMesh.receiveShadow = !isSoftwareGl;
              scene.add(floorMesh);

              scene.fog = new THREE.Fog(0xf4f4f5, maxDim * 2.6, maxDim * 7.5);

              initialTarget.set(0, size.y * 0.42, 0);
              const dist = maxDim * 1.65;
              initialCamPos.set(
                initialTarget.x + dist * 0.78,
                initialTarget.y + dist * 0.52,
                initialTarget.z + dist * 0.88
              );
              camera.position.copy(initialCamPos);
              controls.target.copy(initialTarget);
              controls.minDistance = Math.max(20, maxDim * 0.35);
              controls.maxDistance = maxDim * 6;
              controls.update();
            } else {
              setRenderError('표시할 수 있는 3D 부품 형상을 찾지 못했습니다.');
            }

            scene.add(wrapper);
            modelRootRef.current = wrapper;
            setMissingPartsCount(missingParts.size);
            setLoading3d(false);
            setLoadingStatus('');
            requestRender();
            resolve();
          },
          (err) => reject(err)
        );
      });
    };

    loadLdrawModel().catch((err) => {
      console.error('[StudioViewer] LDraw load error:', err);
      if (!disposed) {
        setRenderError('3D 구조를 불러오지 못했습니다. 미리보기 탭이나 다운로드를 이용해주세요.');
        setLoading3d(false);
        setLoadingStatus('');
      }
    });

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      modelRootRef.current = null;
      requestRenderRef.current = null;
      resetCameraFnRef.current = null;
      envTexture.dispose();
      scene.traverse((obj) => {
        const anyObj = obj as THREE.Mesh;
        if (anyObj.geometry) anyObj.geometry.dispose();
        if (anyObj.material) {
          const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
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
    resetCameraFnRef.current?.();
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
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/75"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-white border border-zinc-300 overflow-hidden flex flex-col text-zinc-950"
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
              className="px-3 py-1.5 bg-black hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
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
              className="p-1.5 text-zinc-600 hover:text-black hover:bg-zinc-100 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 border-b border-zinc-200 bg-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-5">
            {previewUrl && (
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`py-2.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                  viewMode === 'preview'
                    ? 'border-black text-black font-semibold'
                    : 'border-transparent text-zinc-500 hover:text-black'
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
                className={`py-2.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                  viewMode === '3d'
                    ? 'border-black text-black font-semibold'
                    : 'border-transparent text-zinc-500 hover:text-black'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>{t('studio.view3d', '3D 구조 보기')}</span>
              </button>
            )}
          </div>

          {viewMode === '3d' && file.ldrUrl && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMonochrome((v) => !v)}
                className="px-2 py-1 text-xs text-zinc-600 hover:text-black hover:bg-zinc-100 cursor-pointer"
              >
                {monochrome ? '컬러 보기' : '흑백 보기'}
              </button>
              <button
                type="button"
                onClick={handleResetCamera}
                className="px-2 py-1 text-xs text-zinc-600 hover:text-black hover:bg-zinc-100 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">{t('studio.resetCamera', '시점 초기화')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Viewer Body */}
        <div className="flex-1 bg-zinc-100 relative min-h-[380px] sm:min-h-[480px] flex items-center justify-center overflow-hidden">
          {viewMode === 'preview' && previewUrl ? (
            <>
              <img
                src={previewUrl}
                alt={file.name}
                className="max-w-full max-h-[65vh] object-contain p-4"
              />
              {loadingPreview && (
                <div className="absolute top-3 right-3 px-2 py-1 bg-white border border-zinc-200 text-[11px] font-mono text-zinc-600">
                  {t('common.loading', '불러오는 중...')}
                </div>
              )}
            </>
          ) : viewMode === '3d' && file.ldrUrl ? (
            <>
              <div ref={canvasHostRef} className="w-full h-[62vh] min-h-[380px]" />
              {loading3d && (
                <div className="absolute inset-0 bg-zinc-100/95 flex flex-col items-center justify-center gap-2 text-xs text-zinc-700">
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span className="font-mono">
                    {loadingStatus || t('common.loading', '불러오는 중...')}
                  </span>
                </div>
              )}
              {!loading3d && renderError && (
                <div className="absolute inset-0 bg-zinc-100 flex items-center justify-center p-6 text-center text-xs text-zinc-600">
                  {renderError}
                </div>
              )}
              {!loading3d && !renderError && ldrText === '' && (
                <div className="absolute inset-0 bg-zinc-100 flex items-center justify-center text-xs text-zinc-600">
                  {t('studio.no3dData', '이 파일에서 3D 구조 데이터를 추출할 수 없습니다.')}
                </div>
              )}
              {!loading3d && !renderError && missingPartsCount > 0 && (
                <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-white border border-zinc-300 text-[11px] text-zinc-600">
                  비공식/커스텀 부품 {missingPartsCount}개 제외됨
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
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-black text-white text-xs font-medium hover:bg-zinc-800 cursor-pointer"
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
