import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Download,
  Box,
  Image as ImageIcon,
  RotateCcw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  List,
  Maximize2,
  Minimize2,
  Play,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ProjectStudioFile } from '../types';
import { useLanguage } from '../context/ThemeContext';
import { parseLdrParts } from '../utils/studioHelper';
import { formatFileSize } from '../utils/codeFileHelper';
import {
  downloadStudioFile,
  fetchStudioCandidateLdrTexts,
  fetchStudioLdrText,
  fetchStudioPreview,
} from '../utils/studioStorage';
import {
  BomEntry,
  GLB_METRES_TO_SCENE,
  LdrawColorDef,
  createLdrawMaterial,
  fetchSinglePart,
  getPartThumbnailUrl,
  ldrawMatrixToSceneMatrix,
  loadLdrawCatalog,
  loadLdrawColors,
  loadPartAssetsBatch,
  parseLdrAssembly,
  resolveColorDef,
  resolvePartId,
} from '../utils/ldrawDb';
import {
  BuiltCableRig,
  buildRobotCables,
  classifyElectronicPart,
  computeFallbackHubPose,
} from '../utils/studioCables';
import {
  AnalyzedRobot,
  MM_TO_SCENE,
  analyzeRobotStructure,
} from '../utils/robotKinematics';
import {
  BatchStats,
  DriveInputs,
  SimConfig,
  SimState,
  computeBodyLocalTransforms,
  createDefaultSimConfig,
  createInitialSimState,
  isSimStateActive,
  runHeadlessBatch,
  stepSimulation,
} from '../utils/robotPhysics';
import {
  PYTHON_PRESETS,
  PythonCompileResult,
  buildBatchControllerFromCommands,
  compilePythonProgram,
  createPythonRunnerState,
  tickPythonRunner,
} from '../utils/robotPythonRunner';
import {
  DEFAULT_DEBUG_FLAGS,
  DebugOverlayFlags,
  StudioSimPanel,
} from './StudioSimPanel';

interface StudioViewerModalProps {
  file: ProjectStudioFile | null;
  initialMode?: 'preview' | '3d' | 'sim';
  onClose: () => void;
}

type CameraPreset = 'iso' | 'front' | 'top' | 'side';

interface SelectedPartInfo {
  partId: string;
  colorCode: number;
  name: string;
  colorName: string;
  colorHex: string;
  count: number;
  step: number;
  instanceKey?: string;
}

interface HighlightTarget {
  partId: string;
  colorCode: number;
  mesh?: THREE.InstancedMesh;
  instanceId?: number;
}

interface InstancedMeta {
  mesh: THREE.InstancedMesh;
  steps: Int32Array;
  baseMatrices: THREE.Matrix4[];
  explodeOffsets: THREE.Vector3[];
  partIds: string[];
  colorCodes: number[];
  bodyIds: string[];
}

interface EdgeLineRecord {
  line: THREE.LineSegments;
  step: number;
}

// Reusable scratch math objects (zero GC during explode/camera animation)
const _scratchMat = new THREE.Matrix4();
const _scratchPos = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchScale = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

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

function parseMaterialSpec(
  materialName: string,
  parentColorCode: number,
  colorsMap: Map<number, LdrawColorDef>
): { colorDef: LdrawColorDef; isEdge: boolean } {
  const lower = (materialName || '').toLowerCase();
  const isEdge = lower.endsWith(':edge');
  const base = isEdge ? lower.slice(0, -5) : lower;

  if (base === 'ldraw:16' || base === 'ldraw:24' || !base.startsWith('ldraw:')) {
    return {
      colorDef: resolveColorDef(parentColorCode, colorsMap),
      isEdge: isEdge || base === 'ldraw:24',
    };
  }

  const rawToken = base.slice(6);
  if (/^0x2[0-9a-f]{6}$/i.test(rawToken)) {
    return {
      colorDef: resolveColorDef(parseInt(rawToken, 16), colorsMap),
      isEdge,
    };
  }

  const code = Number(rawToken);
  if (!Number.isNaN(code)) {
    if (code === 16 || code === 24) {
      return {
        colorDef: resolveColorDef(parentColorCode, colorsMap),
        isEdge: isEdge || code === 24,
      };
    }
    return {
      colorDef: resolveColorDef(code, colorsMap),
      isEdge,
    };
  }

  return {
    colorDef: resolveColorDef(parentColorCode, colorsMap),
    isEdge,
  };
}

function applyMonochromeToMaterials(
  materials: Map<string, THREE.MeshStandardMaterial>,
  monochrome: boolean
) {
  materials.forEach((mat) => {
    const origHex = mat.userData.__origHex as number | undefined;
    if (origHex === undefined) return;
    const orig = new THREE.Color(origHex);
    if (monochrome) {
      const lum = 0.2126 * orig.r + 0.7152 * orig.g + 0.0722 * orig.b;
      const shade = Math.min(0.92, Math.max(0.08, lum * 0.92 + 0.04));
      mat.color.setRGB(shade, shade, shade);
    } else {
      mat.color.setHex(origHex);
    }
    mat.needsUpdate = true;
  });
}

function upperBound(arr: Int32Array, target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export const StudioViewerModal: React.FC<StudioViewerModalProps> = ({
  file,
  initialMode,
  onClose,
}) => {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'preview' | '3d' | 'sim'>(initialMode || 'preview');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [ldrText, setLdrText] = useState<string | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [missingPartsCount, setMissingPartsCount] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [monochrome, setMonochrome] = useState(false);
  const [showEdges, setShowEdges] = useState(true);
  const [showCables, setShowCables] = useState(true);
  const [cableCount, setCableCount] = useState(0);
  const [explode, setExplode] = useState(0);
  const [stepCount, setStepCount] = useState(1);
  const [currentStep, setCurrentStep] = useState(1);
  const [dockOpen, setDockOpen] = useState(true);
  const [bomOpen, setBomOpen] = useState(false);
  const [bomEntries, setBomEntries] = useState<BomEntry[]>([]);
  const [selectedPart, setSelectedPart] = useState<SelectedPartInfo | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [parsedCount, setParsedCount] = useState<number>(0);

  // Simulation state (shares the EXACT same loaded InstancedMeshes — zero reload!)
  const [simPanelOpen, setSimPanelOpen] = useState(true);
  const [analyzedRobot, setAnalyzedRobot] = useState<AnalyzedRobot | null>(null);
  const [simConfig, setSimConfig] = useState<SimConfig | null>(null);
  const [simSnapshot, setSimSnapshot] = useState<SimState | null>(null);
  const [simRunning, setSimRunning] = useState(false);
  const [armFTargetDeg, setArmFTargetDeg] = useState(0);
  const [armETargetDeg, setArmETargetDeg] = useState(0);
  const [linkArms, setLinkArms] = useState(true);
  const [pythonCode, setPythonCode] = useState(PYTHON_PRESETS.wro2026_mission.code);
  const [pythonCompile, setPythonCompile] = useState<PythonCompileResult | null>(null);
  const [pythonRunning, setPythonRunning] = useState(false);
  const [pythonActiveLine, setPythonActiveLine] = useState(0);
  const [pythonLogs, setPythonLogs] = useState<string[]>([]);
  const [batchStats, setBatchStats] = useState<BatchStats | null>(null);
  const [debugFlags, setDebugFlags] = useState<DebugOverlayFlags>(DEFAULT_DEBUG_FLAGS);
  const [simFps, setSimFps] = useState(0);

  const canvasHostRef = useRef<HTMLDivElement>(null);
  const modalBoxRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const applyPresetRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const applySceneStateRef = useRef<(() => void) | null>(null);
  const rebuildHighlightRef = useRef<(() => void) | null>(null);
  const selectedTargetRef = useRef<HighlightTarget | null>(null);
  const materialsRef = useRef<Map<string, THREE.MeshStandardMaterial>>(new Map());
  const cablesGroupRef = useRef<THREE.Group | null>(null);

  const monochromeRef = useRef(monochrome);
  const showEdgesRef = useRef(showEdges);
  const showCablesRef = useRef(showCables);
  const explodeTargetRef = useRef(explode);
  const explodeCurrentRef = useRef(explode);
  const currentStepRef = useRef(currentStep);

  // Live simulation mutable refs (zero React re-renders per 480 Hz physics substep!)
  const viewModeRef = useRef<'preview' | '3d' | 'sim'>(viewMode);
  const analyzedRobotRef = useRef<AnalyzedRobot | null>(null);
  const simConfigRef = useRef<SimConfig | null>(null);
  const simStateRef = useRef<SimState | null>(null);
  const simRunningRef = useRef(false);
  const debugFlagsRef = useRef<DebugOverlayFlags>(DEFAULT_DEBUG_FLAGS);
  const holdDriveRef = useRef({ throttle: 0, steer: 0 });
  const keyDriveRef = useRef<Set<string>>(new Set());
  const armTargetRef = useRef({ f: 0, e: 0 });
  const pythonRunnerRef = useRef(createPythonRunnerState());
  const pythonCommandsRef = useRef<ReturnType<typeof compilePythonProgram>['commands']>([]);
  const rebuildArenaRef = useRef<(() => void) | null>(null);
  const syncSimVisualsRef = useRef<(() => void) | null>(null);
  const resetSimRef = useRef<(() => void) | null>(null);
  const applyModeViewRef = useRef<((mode: 'preview' | '3d' | 'sim', instant?: boolean) => void) | null>(null);
  const is3dActive = viewMode === '3d' || viewMode === 'sim';

  useEffect(() => {
    viewModeRef.current = viewMode;
    if (viewMode === 'sim') {
      explodeTargetRef.current = 0;
      explodeCurrentRef.current = 0;
      setExplode(0);
      setBomOpen(false);
      setSelectedPart(null);
      selectedTargetRef.current = null;
      rebuildHighlightRef.current?.();
      applyModeViewRef.current?.('sim', false);
      syncSimVisualsRef.current?.();
    } else if (viewMode === '3d') {
      simRunningRef.current = false;
      setSimRunning(false);
      applyModeViewRef.current?.('3d', false);
      syncSimVisualsRef.current?.();
      applySceneStateRef.current?.();
    }
    requestRenderRef.current?.();
  }, [viewMode]);

  useEffect(() => {
    simRunningRef.current = simRunning;
    if (simRunning) requestRenderRef.current?.();
  }, [simRunning]);

  useEffect(() => {
    debugFlagsRef.current = debugFlags;
    syncSimVisualsRef.current?.();
    requestRenderRef.current?.();
  }, [debugFlags]);

  useEffect(() => {
    armTargetRef.current = { f: armFTargetDeg, e: armETargetDeg };
  }, [armFTargetDeg, armETargetDeg]);

  useEffect(() => {
    monochromeRef.current = monochrome;
    applyMonochromeToMaterials(materialsRef.current, monochrome);
    requestRenderRef.current?.();
  }, [monochrome]);

  useEffect(() => {
    showEdgesRef.current = showEdges;
    applySceneStateRef.current?.();
    requestRenderRef.current?.();
  }, [showEdges]);

  useEffect(() => {
    showCablesRef.current = showCables;
    applySceneStateRef.current?.();
    requestRenderRef.current?.();
  }, [showCables]);

  useEffect(() => {
    explodeTargetRef.current = explode;
    requestRenderRef.current?.();
  }, [explode]);

  useEffect(() => {
    currentStepRef.current = currentStep;
    applySceneStateRef.current?.();
    requestRenderRef.current?.();
  }, [currentStep]);

  useEffect(() => {
    if (!selectedPart) {
      selectedTargetRef.current = null;
      rebuildHighlightRef.current?.();
      requestRenderRef.current?.();
    }
  }, [selectedPart]);

  // Reset state when opening a new file
  useEffect(() => {
    if (!file) return;
    if ((initialMode === '3d' || initialMode === 'sim') && (file.ldrUrl || file.fileUrl)) {
      setViewMode(initialMode);
      setPreviewUrl(file.thumbnailUrl || null);
    } else if (file.thumbnailUrl) {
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
    setLoadingProgress(0);
    setExplode(0);
    explodeTargetRef.current = 0;
    explodeCurrentRef.current = 0;
    setStepCount(1);
    setCurrentStep(1);
    setBomEntries([]);
    setBomOpen(false);
    setSelectedPart(null);
    selectedTargetRef.current = null;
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

  // Fetch LDR text lazily when switching to 3D or Simulation tab
  useEffect(() => {
    if (!file || !is3dActive || !file.ldrUrl || ldrText !== null) return;
    let active = true;
    setLoading3d(true);
    setLoadingProgress(8);
    setLoadingStatus(t('studio.loadingDesign', '설계 데이터를 불러오는 중...'));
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
  }, [file, is3dActive, ldrText]);

  // Main Three.js + pre-compiled glTF InstancedMesh engine
  // Stays mounted identically when toggling between '3d' and 'sim' (zero reload!)
  useEffect(() => {
    if (!file || !is3dActive || !ldrText || !canvasHostRef.current) return;

    const container = canvasHostRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    const isSoftwareGl = detectSoftwareGl();

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let camTransitioning = false;
    let lastTime = performance.now();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f4f5);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 3200);
    const defaultTarget = new THREE.Vector3(0, 6, 0);
    let modelSize = new THREE.Vector3(24, 16, 24);
    let modelMaxDim = 24;
    let savedViewFog: THREE.Fog | null = null;
    let savedViewMaxDist = 200;
    camera.position.set(28, 22, 32);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmrem.dispose();

    // Balanced studio 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf4f7ff, 0xd4d4d8, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.3);
    keyLight.position.set(45, 75, 50);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdceaff, 0.5);
    rimLight.position.set(-45, 35, -40);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.09;
    controls.target.copy(defaultTarget);
    controls.update();

    const robotPoseGroup = new THREE.Group();
    scene.add(robotPoseGroup);
    const modelGroup = new THREE.Group();
    robotPoseGroup.add(modelGroup);
    const edgesGroup = new THREE.Group();
    modelGroup.add(edgesGroup);
    const highlightGroup = new THREE.Group();
    highlightGroup.renderOrder = 20;
    modelGroup.add(highlightGroup);

    // Simulation scene groups (visible only in 'sim' mode; zero impact on '3d' mode)
    const arenaGroup = new THREE.Group();
    arenaGroup.visible = false;
    scene.add(arenaGroup);
    const simBandGroup = new THREE.Group();
    simBandGroup.visible = false;
    modelGroup.add(simBandGroup);
    const simDebugGroup = new THREE.Group();
    simDebugGroup.visible = false;
    robotPoseGroup.add(simDebugGroup);
    const simTrailGroup = new THREE.Group();
    simTrailGroup.visible = false;
    scene.add(simTrailGroup);

    const simDisposableGeos: THREE.BufferGeometry[] = [];
    const simDisposableMats: THREE.Material[] = [];
    const arenaDisposableGeos: THREE.BufferGeometry[] = [];
    const arenaDisposableMats: THREE.Material[] = [];
    const debugDisposableGeos: THREE.BufferGeometry[] = [];
    const debugDisposableMats: THREE.Material[] = [];
    const arenaBlockMeshes = new Map<string, THREE.Mesh>();
    const bandTubeMeshes: THREE.Mesh[] = [];
    const bandPinMeshes: THREE.Mesh[] = [];
    let viewGridRef: THREE.GridHelper | null = null;
    let simTrailLine: THREE.Line | null = null;
    let simTrailGeo: THREE.BufferGeometry | null = null;
    let lastUiSyncTime = 0;
    let physAccum = 0;
    let smoothedFps = 0;
    let lastFpsSyncTime = 0;

    const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    const unitSphereGeo = new THREE.SphereGeometry(0.45, 12, 10);
    const unitConeGeo = new THREE.ConeGeometry(0.35, 0.9, 10);
    const bandMatTaut = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55, metalness: 0.05 });
    const bandMatSlack = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.75, metalness: 0.0 });
    const bandPinMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.3 });
    simDisposableGeos.push(unitCylGeo, unitSphereGeo, unitConeGeo);
    simDisposableMats.push(bandMatTaut, bandMatSlack, bandPinMat);

    const _bandUp = new THREE.Vector3(0, 1, 0);
    const _bandA = new THREE.Vector3();
    const _bandB = new THREE.Vector3();
    const _bandDir = new THREE.Vector3();
    const _bandDirNorm = new THREE.Vector3();
    const _bandMid = new THREE.Vector3();
    const _bandQuat = new THREE.Quaternion();
    const _bodyMatTmp = new THREE.Matrix4();
    const _simTintColor = new THREE.Color();
    const _tintWhite = new THREE.Color(1, 1, 1);
    const BODY_TINT_HEX: Record<string, number> = {
      chassis: 0x3f3f46,
      wheel_l: 0x2563eb,
      wheel_r: 0x0284c7,
      arm_f: 0xd97706,
      arm_e: 0xea580c,
      lift_crank_f: 0xb45309,
      lift_crank_e: 0xc2410c,
      lift_link_f: 0xf59e0b,
      lift_link_e: 0xfb923c,
      cap_f: 0x16a34a,
      cap_e: 0x059669,
      cap_shaft_f: 0x15803d,
      cap_shaft_e: 0x047857,
      cap_vshaft_f: 0x22c55e,
      cap_vshaft_e: 0x10b981,
      cap_rocker_f: 0x86efac,
      cap_rocker_e: 0x6ee7b7,
    };

    const disposeGroupChildren = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
      }
    };

    const disposeTracked = (geos: THREE.BufferGeometry[], mats: THREE.Material[]) => {
      for (const g of geos) g.dispose();
      geos.length = 0;
      for (const m of mats) m.dispose();
      mats.length = 0;
    };

    const rebuildArenaMeshes = () => {
      disposeGroupChildren(arenaGroup);
      disposeTracked(arenaDisposableGeos, arenaDisposableMats);
      arenaBlockMeshes.clear();
      const st = simStateRef.current;
      if (!st) return;

      const matW = st.arenaWidthMm * MM_TO_SCENE;
      const matD = st.arenaDepthMm * MM_TO_SCENE;
      const matGeo = new THREE.PlaneGeometry(matW, matD);
      const matMtl = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.85, metalness: 0.0 });
      const matMesh = new THREE.Mesh(matGeo, matMtl);
      matMesh.rotation.x = -Math.PI / 2;
      matMesh.position.y = -0.08;
      matMesh.receiveShadow = !isSoftwareGl;
      arenaGroup.add(matMesh);
      arenaDisposableGeos.push(matGeo);
      arenaDisposableMats.push(matMtl);

      // Zones
      for (const z of st.zones) {
        const zg = new THREE.PlaneGeometry(z.widthMm * MM_TO_SCENE, z.depthMm * MM_TO_SCENE);
        const zm = new THREE.MeshStandardMaterial({ color: new THREE.Color(z.colorHex), roughness: 0.8, transparent: true, opacity: 0.55 });
        const mesh = new THREE.Mesh(zg, zm);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(z.xMm * MM_TO_SCENE, -0.05, z.zMm * MM_TO_SCENE);
        arenaGroup.add(mesh);
        arenaDisposableGeos.push(zg);
        arenaDisposableMats.push(zm);
      }

      // Lines
      for (const line of st.lines) {
        for (let i = 0; i < line.points.length - 1; i++) {
          const [x1, z1] = line.points[i];
          const [x2, z2] = line.points[i + 1];
          const dx = (x2 - x1) * MM_TO_SCENE;
          const dz = (z2 - z1) * MM_TO_SCENE;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          const lg = new THREE.PlaneGeometry(line.widthMm * MM_TO_SCENE, len);
          const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(line.colorHex) });
          const lmsh = new THREE.Mesh(lg, lm);
          lmsh.rotation.x = -Math.PI / 2;
          lmsh.rotation.z = -Math.atan2(dx, dz);
          lmsh.position.set(((x1 + x2) * 0.5) * MM_TO_SCENE, -0.04, ((z1 + z2) * 0.5) * MM_TO_SCENE);
          arenaGroup.add(lmsh);
          arenaDisposableGeos.push(lg);
          arenaDisposableMats.push(lm);
        }
      }

      // Walls
      const wallMtl = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.7 });
      arenaDisposableMats.push(wallMtl);
      for (const w of st.walls) {
        const wg = new THREE.BoxGeometry(w.widthMm * MM_TO_SCENE, w.heightMm * MM_TO_SCENE, w.depthMm * MM_TO_SCENE);
        const wm = new THREE.Mesh(wg, wallMtl);
        wm.position.set(w.xMm * MM_TO_SCENE, (w.heightMm * 0.5) * MM_TO_SCENE, w.zMm * MM_TO_SCENE);
        wm.receiveShadow = !isSoftwareGl;
        arenaGroup.add(wm);
        arenaDisposableGeos.push(wg);
      }

      // Dynamic Blocks / Red Towers
      for (const blk of st.blocks) {
        const bg = new THREE.BoxGeometry(blk.widthMm * MM_TO_SCENE, blk.heightMm * MM_TO_SCENE, blk.depthMm * MM_TO_SCENE);
        const bm = new THREE.MeshStandardMaterial({ color: new THREE.Color(blk.colorHex), roughness: 0.35, metalness: 0.05 });
        const bmsh = new THREE.Mesh(bg, bm);
        bmsh.castShadow = !isSoftwareGl;
        bmsh.receiveShadow = !isSoftwareGl;
        bmsh.position.set(
          blk.xMm * MM_TO_SCENE,
          (blk.yMm + blk.heightMm * 0.5) * MM_TO_SCENE,
          blk.zMm * MM_TO_SCENE
        );
        arenaGroup.add(bmsh);
        arenaBlockMeshes.set(blk.id, bmsh);
        arenaDisposableGeos.push(bg);
        arenaDisposableMats.push(bm);
      }
    };
    rebuildArenaRef.current = rebuildArenaMeshes;

    const rebuildDebugHelpers = () => {
      disposeGroupChildren(simDebugGroup);
      disposeTracked(debugDisposableGeos, debugDisposableMats);
      const robot = analyzedRobotRef.current;
      const st = simStateRef.current;
      const flags = debugFlagsRef.current;
      if (!robot || viewModeRef.current !== 'sim') {
        simDebugGroup.visible = false;
        return;
      }
      simDebugGroup.visible =
        flags.colliders || flags.pivotAxes || flags.comMarker || flags.bandVectors || flags.sensorRays;
      if (!simDebugGroup.visible) return;
      const ox = modelGroup.position.x;
      const oy = modelGroup.position.y;
      const oz = modelGroup.position.z;

      if (flags.colliders) {
        const colW = (robot.boundsMax[0] - robot.boundsMin[0]);
        const colH = (robot.boundsMax[1] - robot.boundsMin[1]);
        const colD = (robot.boundsMax[2] - robot.boundsMin[2]);
        const bg = new THREE.BoxGeometry(Math.max(1, colW), Math.max(1, colH), Math.max(1, colD));
        const eg = new THREE.EdgesGeometry(bg);
        bg.dispose();
        const em = new THREE.LineBasicMaterial({ color: st?.wallColliding ? 0xdc2626 : 0x0284c7 });
        const boxLine = new THREE.LineSegments(eg, em);
        boxLine.position.set(
          (robot.boundsMin[0] + robot.boundsMax[0]) * 0.5 + ox,
          (robot.boundsMin[1] + robot.boundsMax[1]) * 0.5 + oy,
          (robot.boundsMin[2] + robot.boundsMax[2]) * 0.5 + oz
        );
        simDebugGroup.add(boxLine);
        debugDisposableGeos.push(eg);
        debugDisposableMats.push(em);

        if (st) {
          const blkLineMat = new THREE.LineBasicMaterial({ color: 0xea580c });
          debugDisposableMats.push(blkLineMat);
          for (const blk of st.blocks) {
            const bw = new THREE.BoxGeometry(
              blk.widthMm * MM_TO_SCENE,
              blk.heightMm * MM_TO_SCENE,
              blk.depthMm * MM_TO_SCENE
            );
            const beg = new THREE.EdgesGeometry(bw);
            bw.dispose();
            const bm = arenaBlockMeshes.get(blk.id);
            const bLine = new THREE.LineSegments(beg, blkLineMat);
            if (bm) {
              // Convert arena-space block pose into robotPoseGroup local space
              const relX = bm.position.x - robotPoseGroup.position.x;
              const relZ = bm.position.z - robotPoseGroup.position.z;
              const cosY = Math.cos(-robotPoseGroup.rotation.y);
              const sinY = Math.sin(-robotPoseGroup.rotation.y);
              bLine.position.set(relX * cosY - relZ * sinY, bm.position.y, relX * sinY + relZ * cosY);
              bLine.rotation.y = bm.rotation.y - robotPoseGroup.rotation.y;
            }
            simDebugGroup.add(bLine);
            debugDisposableGeos.push(beg);
          }
        }
      }

      if (flags.pivotAxes) {
        for (const body of robot.bodies) {
          if (body.role === 'chassis') continue;
          const piv = new THREE.Vector3(
            body.pivotLocal[0] + ox,
            body.pivotLocal[1] + oy,
            body.pivotLocal[2] + oz
          );
          const ax = new THREE.Vector3(body.axisLocal[0], body.axisLocal[1], body.axisLocal[2]).normalize();
          const pts = [piv.clone().addScaledVector(ax, -5), piv.clone().addScaledVector(ax, 5)];
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const colHex = BODY_TINT_HEX[body.id] || 0xdc2626;
          const mat = new THREE.LineBasicMaterial({ color: colHex });
          const dotMat = new THREE.MeshBasicMaterial({ color: colHex });
          simDebugGroup.add(new THREE.Line(geo, mat));
          const dot = new THREE.Mesh(unitSphereGeo, dotMat);
          dot.position.copy(piv);
          simDebugGroup.add(dot);
          debugDisposableGeos.push(geo);
          debugDisposableMats.push(mat, dotMat);
        }
      }
      if (flags.comMarker) {
        const ch = robot.bodyMap.get('chassis');
        if (ch) {
          const comMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, depthTest: false, transparent: true, opacity: 0.9 });
          const comGeo = new THREE.SphereGeometry(1.1, 14, 12);
          const comDot = new THREE.Mesh(comGeo, comMat);
          comDot.position.set(ch.comLocal[0] + ox, ch.comLocal[1] + oy, ch.comLocal[2] + oz);
          comDot.renderOrder = 30;
          simDebugGroup.add(comDot);
          debugDisposableGeos.push(comGeo);
          debugDisposableMats.push(comMat);
        }
      }
      if (flags.bandVectors && st) {
        const upAxis = new THREE.Vector3(0, 1, 0);
        for (const bs of st.bands) {
          if (!bs.enabled || bs.slack || bs.tensionN <= 0.001) continue;
          const pA = new THREE.Vector3(bs.pinAModel[0] + ox, bs.pinAModel[1] + oy, bs.pinAModel[2] + oz);
          const pB = new THREE.Vector3(bs.pinBModel[0] + ox, bs.pinBModel[1] + oy, bs.pinBModel[2] + oz);
          const span = pA.distanceTo(pB);
          if (span < 0.05) continue;
          const dirAB = new THREE.Vector3().subVectors(pB, pA).divideScalar(span);
          const dirBA = dirAB.clone().negate();
          const arrowLen = Math.min(8, Math.max(1.8, bs.tensionN * 4.5));
          const col = bs.overStretched ? 0xdc2626 : 0xea580c;
          const lineMat = new THREE.LineBasicMaterial({ color: col });
          const coneMat = new THREE.MeshBasicMaterial({ color: col });
          debugDisposableMats.push(lineMat, coneMat);

          for (const [origin, dir] of [
            [pA, dirAB],
            [pB, dirBA],
          ] as Array<[THREE.Vector3, THREE.Vector3]>) {
            const tip = origin.clone().addScaledVector(dir, arrowLen);
            const shaftGeo = new THREE.BufferGeometry().setFromPoints([origin, tip]);
            simDebugGroup.add(new THREE.Line(shaftGeo, lineMat));
            debugDisposableGeos.push(shaftGeo);

            const cone = new THREE.Mesh(unitConeGeo, coneMat);
            cone.position.copy(tip);
            cone.quaternion.setFromUnitVectors(upAxis, dir);
            simDebugGroup.add(cone);
          }
        }
      }
      if (flags.sensorRays) {
        for (const s of robot.sensors) {
          const start = new THREE.Vector3(s.originLocal[0] + ox, s.originLocal[1] + oy, s.originLocal[2] + oz);
          const dir = new THREE.Vector3(s.dirLocal[0], s.dirLocal[1], s.dirLocal[2]).normalize();
          const end = start.clone().addScaledVector(dir, s.role === 'color' ? 6 : 28);
          const rg = new THREE.BufferGeometry().setFromPoints([start, end]);
          const rm = new THREE.LineBasicMaterial({ color: s.role === 'color' ? 0x16a34a : 0x2563eb });
          simDebugGroup.add(new THREE.Line(rg, rm));
          debugDisposableGeos.push(rg);
          debugDisposableMats.push(rm);
        }
      }
    };

    const syncSimVisuals = () => {
      const inSim = viewModeRef.current === 'sim';
      const st = simStateRef.current;
      const robot = analyzedRobotRef.current;
      const flags = debugFlagsRef.current;

      arenaGroup.visible = inSim;
      simBandGroup.visible = inSim && !!st && st.bands.length > 0;
      if (viewGridRef) viewGridRef.visible = !inSim;
      simTrailGroup.visible = inSim && flags.trail;

      if (!inSim || !st || !robot) {
        robotPoseGroup.position.set(0, 0, 0);
        robotPoseGroup.rotation.set(0, 0, 0);
        simDebugGroup.visible = false;
        // Restore original instance colors if tint was previously on
        for (const rec of instancedRecords) {
          if (rec.mesh.instanceColor) {
            for (let i = 0; i < rec.mesh.count; i++) rec.mesh.setColorAt(i, _tintWhite);
            rec.mesh.instanceColor.needsUpdate = true;
          }
        }
        return;
      }

      // 1. Move & rotate whole robot pose from real physics state
      robotPoseGroup.position.set(st.xMm * MM_TO_SCENE, 0, st.zMm * MM_TO_SCENE);
      robotPoseGroup.rotation.set(0, (st.yawDeg * Math.PI) / 180, 0);

      // 2. Apply rigid-body transforms in-place onto existing InstancedMeshes (ZERO rebuild!)
      const bodyMats = computeBodyLocalTransforms(robot, st);
      for (const rec of instancedRecords) {
        const count = rec.baseMatrices.length;
        rec.mesh.count = count;
        for (let i = 0; i < count; i++) {
          const bid = rec.bodyIds[i] || 'chassis';
          const bm = bodyMats.get(bid);
          if (bm && bid !== 'chassis') {
            _bodyMatTmp.multiplyMatrices(bm, rec.baseMatrices[i]);
            rec.mesh.setMatrixAt(i, _bodyMatTmp);
          } else {
            rec.mesh.setMatrixAt(i, rec.baseMatrices[i]);
          }
          if (flags.bodyTint) {
            _simTintColor.setHex(BODY_TINT_HEX[bid] ?? 0x71717a);
            rec.mesh.setColorAt(i, _simTintColor);
          } else if (rec.mesh.instanceColor) {
            rec.mesh.setColorAt(i, _tintWhite);
          }
        }
        rec.mesh.instanceMatrix.needsUpdate = true;
        if (rec.mesh.instanceColor) rec.mesh.instanceColor.needsUpdate = true;
      }
      edgesGroup.visible = showEdgesRef.current && !flags.bodyTint;
      if (cablesGroupRef.current) cablesGroupRef.current.visible = showCablesRef.current;

      // 3. Deform live 3D rubber band tubes between moving pinA & pinB
      while (bandTubeMeshes.length < st.bands.length) {
        const tm = new THREE.Mesh(unitCylGeo, bandMatTaut);
        simBandGroup.add(tm);
        bandTubeMeshes.push(tm);
        const pa = new THREE.Mesh(unitSphereGeo, bandPinMat);
        const pb = new THREE.Mesh(unitSphereGeo, bandPinMat);
        simBandGroup.add(pa, pb);
        bandPinMeshes.push(pa, pb);
      }
      for (let i = 0; i < st.bands.length; i++) {
        const bs = st.bands[i];
        const tm = bandTubeMeshes[i];
        const pa = bandPinMeshes[i * 2];
        const pb = bandPinMeshes[i * 2 + 1];
        tm.visible = bs.enabled;
        pa.visible = flags.bandVectors || bs.enabled;
        pb.visible = flags.bandVectors || bs.enabled;
        _bandA.set(bs.pinAModel[0], bs.pinAModel[1], bs.pinAModel[2]);
        _bandB.set(bs.pinBModel[0], bs.pinBModel[1], bs.pinBModel[2]);
        pa.position.copy(_bandA);
        pb.position.copy(_bandB);
        _bandDir.subVectors(_bandB, _bandA);
        const len = Math.max(0.01, _bandDir.length());
        _bandMid.addVectors(_bandA, _bandB).multiplyScalar(0.5);
        tm.position.copy(_bandMid);
        _bandDirNorm.copy(_bandDir).divideScalar(len);
        _bandQuat.setFromUnitVectors(_bandUp, _bandDirNorm);
        tm.quaternion.copy(_bandQuat);
        const radius = bs.slack ? 0.24 : Math.max(0.11, 0.22 - bs.stretchMm * 0.003);
        tm.scale.set(radius, len, radius);
        tm.material = bs.slack ? bandMatSlack : bandMatTaut;
      }

      // 4. Sync arena dynamic blocks (red towers / mission blocks)
      for (const blk of st.blocks) {
        const bmsh = arenaBlockMeshes.get(blk.id);
        if (!bmsh) continue;
        bmsh.position.set(
          blk.xMm * MM_TO_SCENE,
          (blk.yMm + blk.heightMm * 0.5) * MM_TO_SCENE,
          blk.zMm * MM_TO_SCENE
        );
        bmsh.rotation.y = (blk.yawDeg * Math.PI) / 180;
      }

      // 5. Update optional trail line
      if (flags.trail && st.trail.length > 1) {
        const pts = st.trail.map(([x, z]) => new THREE.Vector3(x * MM_TO_SCENE, 0.25, z * MM_TO_SCENE));
        if (!simTrailGeo) {
          simTrailGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const tlMat = new THREE.LineBasicMaterial({ color: 0x18181b });
          simTrailLine = new THREE.Line(simTrailGeo, tlMat);
          simTrailGroup.add(simTrailLine);
          simDisposableMats.push(tlMat);
        } else {
          simTrailGeo.setFromPoints(pts);
        }
      }

      rebuildDebugHelpers();
    };
    syncSimVisualsRef.current = syncSimVisuals;

    // Shared luminous highlight materials for selected 3D parts
    const highlightShellMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.0,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const highlightHaloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const highlightEdgeMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.96,
      depthTest: true,
    });
    const highlightTempGeos: THREE.BufferGeometry[] = [];
    const edgesGeoCache = new Map<THREE.BufferGeometry, THREE.EdgesGeometry>();

    const clearHighlight = () => {
      while (highlightGroup.children.length > 0) {
        highlightGroup.remove(highlightGroup.children[0]);
      }
    };

    const rebuildHighlight = () => {
      clearHighlight();
      const target = selectedTargetRef.current;
      if (!target) return;

      const stepLimit = currentStepRef.current;
      const explodeVal = explodeCurrentRef.current;
      const _hlMat = new THREE.Matrix4();
      const _hlPos = new THREE.Vector3();
      const _hlQuat = new THREE.Quaternion();
      const _hlScale = new THREE.Vector3();
      const _hlBump = new THREE.Vector3();

      for (const rec of instancedRecords) {
        const visibleCount = upperBound(rec.steps, stepLimit);
        for (let i = 0; i < visibleCount; i++) {
          const matchesInstance =
            target.instanceId !== undefined && target.mesh
              ? rec.mesh === target.mesh && i === target.instanceId
              : false;
          const matchesBom =
            target.instanceId === undefined
              ? rec.partIds[i] === target.partId && rec.colorCodes[i] === target.colorCode
              : false;
          // When user clicks an instance in 3D, highlight all primitives of THAT exact physical brick
          let isMatch = matchesInstance || matchesBom;
          if (!isMatch && target.instanceId !== undefined && target.mesh) {
            const targetMeta = target.mesh.userData.__instancedMeta as InstancedMeta | undefined;
            if (
              targetMeta &&
              rec.partIds[i] === target.partId &&
              rec.colorCodes[i] === target.colorCode &&
              rec.steps[i] === targetMeta.steps[target.instanceId] &&
              rec.baseMatrices[i].equals(targetMeta.baseMatrices[target.instanceId])
            ) {
              isMatch = true;
            }
          }
          if (!isMatch) continue;

          rec.baseMatrices[i].decompose(_hlPos, _hlQuat, _hlScale);
          if (explodeVal > 0.0005) {
            _hlPos.addScaledVector(rec.explodeOffsets[i], explodeVal);
          }

          // 1. Luminous inner glowing shell
          _hlBump.copy(_hlScale).multiplyScalar(1.018);
          _hlMat.compose(_hlPos, _hlQuat, _hlBump);
          const shell = new THREE.Mesh(rec.mesh.geometry, highlightShellMat);
          shell.applyMatrix4(_hlMat);
          shell.renderOrder = 21;
          highlightGroup.add(shell);

          // 2. Soft additive outer halo aura
          _hlBump.copy(_hlScale).multiplyScalar(1.055);
          _hlMat.compose(_hlPos, _hlQuat, _hlBump);
          const halo = new THREE.Mesh(rec.mesh.geometry, highlightHaloMat);
          halo.applyMatrix4(_hlMat);
          halo.renderOrder = 22;
          highlightGroup.add(halo);

          // 3. Sharp cyan glowing wireframe edges (visible even on dark bricks)
          let edgeGeo = edgesGeoCache.get(rec.mesh.geometry);
          if (!edgeGeo) {
            edgeGeo = new THREE.EdgesGeometry(rec.mesh.geometry, 24);
            edgesGeoCache.set(rec.mesh.geometry, edgeGeo);
            highlightTempGeos.push(edgeGeo);
          }
          _hlBump.copy(_hlScale).multiplyScalar(1.02);
          _hlMat.compose(_hlPos, _hlQuat, _hlBump);
          const wire = new THREE.LineSegments(edgeGeo, highlightEdgeMat);
          wire.applyMatrix4(_hlMat);
          wire.renderOrder = 23;
          highlightGroup.add(wire);
        }
      }
    };
    rebuildHighlightRef.current = rebuildHighlight;

    const instancedRecords: InstancedMeta[] = [];
    const edgeRecords: EdgeLineRecord[] = [];
    const clickableMeshes: THREE.InstancedMesh[] = [];
    const partDescriptions = new Map<string, string>();
    const bomCountMap = new Map<string, number>();
    let colorsMapRef = new Map<number, LdrawColorDef>();
    const allocatedMaterials = new Map<string, THREE.MeshStandardMaterial>();
    materialsRef.current = allocatedMaterials;
    const allocatedLineMaterials: THREE.LineBasicMaterial[] = [];
    const allocatedEdgeGeometries: THREE.BufferGeometry[] = [];
    let builtCableRig: BuiltCableRig | null = null;
    const stepCountRef = { current: 1 };

    const setCameraPreset = (preset: CameraPreset, instant = false) => {
      if (viewModeRef.current === 'sim') {
        const st = simStateRef.current;
        const rx = st ? st.xMm * MM_TO_SCENE : 0;
        const rz = st ? st.zMm * MM_TO_SCENE : 0;
        const dist = Math.max(150, modelMaxDim * 2.5);
        _camGoalTarget.set(rx, Math.max(10, modelSize.y * 0.35), rz + 28);
        if (preset === 'front') {
          _camGoalPos.set(rx, 52, rz + dist * 1.18);
        } else if (preset === 'top') {
          _camGoalPos.set(rx, dist * 1.9, rz + 28.01);
        } else if (preset === 'side') {
          _camGoalPos.set(rx + dist * 1.15, 58, rz + 28);
        } else {
          _camGoalPos.set(rx + dist * 0.85, dist * 0.72, rz + dist * 0.96);
        }
      } else {
        const dist = modelMaxDim * 1.55;
        _camGoalTarget.set(0, modelSize.y * 0.42, 0);
        if (preset === 'front') {
          _camGoalPos.set(_camGoalTarget.x, _camGoalTarget.y + dist * 0.12, _camGoalTarget.z + dist);
        } else if (preset === 'top') {
          _camGoalPos.set(_camGoalTarget.x, _camGoalTarget.y + dist * 1.15, _camGoalTarget.z + 0.01);
        } else if (preset === 'side') {
          _camGoalPos.set(_camGoalTarget.x + dist, _camGoalTarget.y + dist * 0.12, _camGoalTarget.z);
        } else {
          _camGoalPos.set(
            _camGoalTarget.x + dist * 0.78,
            _camGoalTarget.y + dist * 0.54,
            _camGoalTarget.z + dist * 0.88
          );
        }
      }
      if (instant) {
        camera.position.copy(_camGoalPos);
        controls.target.copy(_camGoalTarget);
        controls.update();
        camTransitioning = false;
      } else {
        camTransitioning = true;
      }
      requestRender();
    };

    const applyModeView = (mode: 'preview' | '3d' | 'sim', instant = false) => {
      if (mode === 'sim') {
        // Clear View-mode fog & raise zoom limit so the full 2362x1143 mm arena stays crisp and visible
        scene.fog = null;
        controls.maxDistance = 1200;
        const st = simStateRef.current;
        const rx = st ? st.xMm * MM_TO_SCENE : 0;
        const rz = st ? st.zMm * MM_TO_SCENE : 0;
        const dist = Math.max(185, modelMaxDim * 2.8);
        // Frame robot + forward towers clearly (offset slightly left so side panel doesn't hide action)
        _camGoalTarget.set(rx, Math.max(8, modelSize.y * 0.3), rz + 32);
        _camGoalPos.set(rx + dist * 0.78, dist * 0.64, rz + dist * 0.88);
        if (instant) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          controls.update();
          camTransitioning = false;
        } else {
          camTransitioning = true;
        }
      } else {
        scene.fog = savedViewFog;
        controls.maxDistance = savedViewMaxDist;
        setCameraPreset('iso', instant);
      }
    };
    applyModeViewRef.current = applyModeView;

    const applySceneState = (explodeVal = explodeCurrentRef.current) => {
      const stepLimit = currentStepRef.current;
      const showEdgeNow = showEdgesRef.current && explodeVal < 0.015;

      for (const rec of instancedRecords) {
        const visibleCount = upperBound(rec.steps, stepLimit);
        rec.mesh.count = visibleCount;
        for (let i = 0; i < visibleCount; i++) {
          if (explodeVal > 0.0005) {
            rec.baseMatrices[i].decompose(_scratchPos, _scratchQuat, _scratchScale);
            _scratchPos.addScaledVector(rec.explodeOffsets[i], explodeVal);
            _scratchMat.compose(_scratchPos, _scratchQuat, _scratchScale);
            rec.mesh.setMatrixAt(i, _scratchMat);
          } else {
            rec.mesh.setMatrixAt(i, rec.baseMatrices[i]);
          }
        }
        rec.mesh.instanceMatrix.needsUpdate = true;
        // Hide unused instances when step slicing in older drivers
        if (visibleCount === 0) {
          rec.mesh.setMatrixAt(0, _zeroMatrix);
        }
      }

      edgesGroup.visible = showEdgeNow;
      if (showEdgeNow) {
        for (const e of edgeRecords) {
          e.line.visible = e.step <= stepLimit;
        }
      }

      if (cablesGroupRef.current) {
        cablesGroupRef.current.visible =
          showCablesRef.current && explodeVal < 0.08 && stepLimit >= Math.max(1, stepCountRef.current);
      }

      if (selectedTargetRef.current) {
        rebuildHighlight();
      }
    };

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
        if (disposed) {
          renderBusy = false;
          return;
        }
        renderDirty = false;
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        try {
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;

          const instFps = 1 / dt;
          smoothedFps = smoothedFps === 0 ? instFps : smoothedFps * 0.85 + instFps * 0.15;

          // Decoupled fixed-timestep physics accumulator (prevents 0.5x slow-mo and frame-rate drift)
          if (viewModeRef.current === 'sim' && simStateRef.current && analyzedRobotRef.current && simConfigRef.current) {
            const st = simStateRef.current;
            const robot = analyzedRobotRef.current;
            const cfg = simConfigRef.current;
            const keys = keyDriveRef.current;
            let throttle = holdDriveRef.current.throttle;
            let steer = holdDriveRef.current.steer;
            if (keys.has('w') || keys.has('arrowup')) throttle += 0.85;
            if (keys.has('s') || keys.has('arrowdown')) throttle -= 0.75;
            if (keys.has('a') || keys.has('arrowleft')) steer -= 0.65;
            if (keys.has('d') || keys.has('arrowright')) steer += 0.65;
            const manualActive = Math.abs(throttle) > 0.01 || Math.abs(steer) > 0.01;
            const pyRunner = pythonRunnerRef.current;
            const shouldStep = simRunningRef.current || manualActive || pyRunner.running || isSimStateActive(st);

            if (shouldStep) {
              physAccum = Math.min(physAccum + dt, cfg.dt * 6);
              let stepped = 0;
              while (physAccum >= cfg.dt && stepped < 6) {
                const subTick: DriveInputs = pyRunner.running
                  ? tickPythonRunner(pyRunner, pythonCommandsRef.current, st, cfg.dt)
                  : {
                      throttle: Math.max(-1, Math.min(1, throttle)),
                      steer: Math.max(-1, Math.min(1, steer)),
                      leftMotorPct: null,
                      rightMotorPct: null,
                      armFTargetDeg: armTargetRef.current.f,
                      armETargetDeg: armTargetRef.current.e,
                      armFSpeedPct: 0,
                      armESpeedPct: 0,
                    };
                stepSimulation(st, robot, cfg, subTick);
                physAccum -= cfg.dt;
                stepped++;
              }
              if (pyRunner.finished && pyRunner.logs.length > 0) {
                setPythonRunning(false);
                setPythonActiveLine(0);
                setPythonLogs([...pyRunner.logs]);
                pyRunner.finished = false;
              }
              if (stepped > 0) {
                syncSimVisuals();
              }
              if (now - lastUiSyncTime > 90) {
                lastUiSyncTime = now;
                setSimSnapshot({
                  ...st,
                  motors: {
                    leftDrive: { ...st.motors.leftDrive },
                    rightDrive: { ...st.motors.rightDrive },
                    armF: { ...st.motors.armF },
                    armE: { ...st.motors.armE },
                  },
                  bands: st.bands.map((b) => ({ ...b })),
                  blocks: st.blocks.map((b) => ({ ...b })),
                  sensors: st.sensors.map((s) => ({ ...s })),
                  errorLog: st.errorLog.slice(-8),
                });
                if (pyRunner.running) setPythonActiveLine(pyRunner.activeLine);
              }
              renderDirty = true;
            } else {
              physAccum = 0;
            }
            if (now - lastFpsSyncTime > 250) {
              lastFpsSyncTime = now;
              setSimFps(Math.round(smoothedFps));
            }
          }

          // Exponentially damped explode animation (View mode only)
          if (viewModeRef.current === '3d') {
            const expTarget = explodeTargetRef.current;
            if (Math.abs(explodeCurrentRef.current - expTarget) > 0.0015) {
              explodeCurrentRef.current = THREE.MathUtils.damp(
                explodeCurrentRef.current,
                expTarget,
                10,
                dt
              );
              applySceneState(explodeCurrentRef.current);
              renderDirty = true;
            } else if (explodeCurrentRef.current !== expTarget) {
              explodeCurrentRef.current = expTarget;
              applySceneState(expTarget);
            }
          }

          // Exponentially damped camera preset glide
          if (camTransitioning) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 9, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 9, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 9, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 9, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 9, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 9, dt);
            if (
              camera.position.distanceTo(_camGoalPos) < 0.08 &&
              controls.target.distanceTo(_camGoalTarget) < 0.08
            ) {
              camera.position.copy(_camGoalPos);
              controls.target.copy(_camGoalTarget);
              camTransitioning = false;
            } else {
              renderDirty = true;
            }
          }

          // Gentle breathing glow pulse on selected 3D part (hardware GPU only)
          if (selectedTargetRef.current && highlightGroup.children.length > 0 && viewModeRef.current === '3d') {
            const pulse = 0.5 + 0.5 * Math.sin(now * 0.0052);
            highlightShellMat.emissiveIntensity = 1.55 + pulse * 0.85;
            highlightShellMat.opacity = 0.42 + pulse * 0.22;
            highlightHaloMat.opacity = 0.22 + pulse * 0.22;
            if (!isSoftwareGl) {
              renderDirty = true;
            }
          }

          controls.update();
          renderer.render(scene, camera);
        } catch (err) {
          console.error('[StudioViewer] Render/Sim frame error:', err);
          if (simStateRef.current && simStateRef.current.errorLog.length < 20) {
            const msg = err instanceof Error ? err.message : String(err);
            simStateRef.current.errorLog.push(`[프레임 오류] ${msg}`);
          }
          renderDirty = false;
        }

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    applyPresetRef.current = (preset: CameraPreset) => setCameraPreset(preset, false);
    applySceneStateRef.current = () => applySceneState(explodeCurrentRef.current);

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      camTransitioning = false;
    });

    // Click-to-inspect raycast (only fires on crisp click, never drags)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
      if (clickableMeshes.length === 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length === 0) {
        selectedTargetRef.current = null;
        rebuildHighlight();
        setSelectedPart(null);
        requestRender();
        return;
      }
      const hit = hits[0];
      const rec = hit.object.userData.__instancedMeta as InstancedMeta | undefined;
      if (!rec || hit.instanceId === undefined) return;
      const pid = rec.partIds[hit.instanceId];
      const cCode = rec.colorCodes[hit.instanceId];
      const step = rec.steps[hit.instanceId];
      const cDef = resolveColorDef(cCode, colorsMapRef);
      selectedTargetRef.current = {
        partId: pid,
        colorCode: cCode,
        mesh: rec.mesh,
        instanceId: hit.instanceId,
      };
      rebuildHighlight();
      requestRender();
      setSelectedPart({
        partId: pid,
        colorCode: cCode,
        name: partDescriptions.get(pid) || pid,
        colorName: cDef.name,
        colorHex: cDef.value,
        count: bomCountMap.get(`${pid}:${cCode}`) || 1,
        step,
        instanceKey: `${hit.object.uuid}:${hit.instanceId}`,
      });
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver handles modal fullscreen toggles smoothly
    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Build scene from pre-compiled glTF .glb parts (ldrawjs-db)
    const buildAssembly = async () => {
      setLoadingProgress(12);
      setLoadingStatus(t('studio.loadingIndex', '부품 라이브러리 인덱스 확인 중...'));

      const [colorsMap, catalog] = await Promise.all([loadLdrawColors(), loadLdrawCatalog()]);
      if (disposed) return;
      colorsMapRef = colorsMap;
      catalog.descriptions.forEach((v, k) => partDescriptions.set(k, v));

      const resolveAssemblyFromText = (sourceText: string) => {
        const parsed = parseLdrAssembly(sourceText);
        const missing = new Set<string>();
        const sampleUnmatched: string[] = [];
        const resolved: Array<{
          resolvedId: string;
          rawPartName: string;
          colorCode: number;
          step: number;
          sceneMatrix: THREE.Matrix4;
          origin: THREE.Vector3;
        }> = [];
        const unique = new Set<string>();

        for (const p of parsed.placements) {
          let resolvedId = resolvePartId(p.rawPartName, catalog);
          if (!resolvedId) {
            // Rescue any hub part whose custom/unofficial filename missed the catalog index
            const inferredRole = classifyElectronicPart(p.partId, p.rawPartName);
            if (inferredRole === 'hub') {
              const lower = `${p.partId} ${p.rawPartName}`.toLowerCase();
              resolvedId =
                lower.includes('67718') || lower.includes('inventor')
                  ? '67718c01'
                  : lower.includes('67351') || lower.includes('45609') || lower.includes('small') || lower.includes('essential')
                  ? '67351c01'
                  : lower.includes('95646') || lower.includes('45500') || lower.includes('ev3')
                  ? '95646c01'
                  : lower.includes('22127') || lower.includes('88012') || lower.includes('bb0961') || lower.includes('bb0891')
                  ? '22127'
                  : '45601c01';
            } else {
              missing.add(p.partId);
              if (sampleUnmatched.length < 5 && !sampleUnmatched.includes(p.rawPartName)) {
                sampleUnmatched.push(p.rawPartName);
              }
              continue;
            }
          }
          const sceneMatrix = ldrawMatrixToSceneMatrix(p.matrix);
          const origin = new THREE.Vector3(
            sceneMatrix.elements[12],
            sceneMatrix.elements[13],
            sceneMatrix.elements[14]
          );
          unique.add(resolvedId);
          resolved.push({
            resolvedId,
            rawPartName: p.rawPartName,
            colorCode: p.colorCode,
            step: p.step,
            sceneMatrix,
            origin,
          });
        }
        const isFullHubPlacement = (id: string) =>
          /^(45601|bb1142|67718|67703|53444|67351|45609|22127|88012|95646|45500|53788|28738|19071)/.test(id.toLowerCase());
        const hasRealHub = resolved.some((rp) => isFullHubPlacement(rp.resolvedId));
        const hasSubHub = resolved.some(
          (rp) =>
            classifyElectronicPart(rp.resolvedId, rp.rawPartName, catalog.descriptions.get(rp.resolvedId) || '') ===
            'hub'
        );
        return { parsed, missing, sampleUnmatched, resolved, unique, hasRealHub: hasRealHub || hasSubHub };
      };

      let match = resolveAssemblyFromText(ldrText);

      // Scan standard model.ldr & all other .ldr/.mpd entries inside the original .io archive
      // whenever cached LDR yielded 0 parts OR missed the real hub placement (e.g. from legacy model2.ldr/modelv2.ldr).
      if ((!match.hasRealHub || match.unique.size === 0) && file.name.toLowerCase().endsWith('.io')) {
        setLoadingStatus(t('studio.checkingModelLdr', '원본 .io에서 표준 model.ldr 확인 중...'));
        const candidates = await fetchStudioCandidateLdrTexts(file);
        if (disposed) return;
        for (const cand of candidates) {
          const candMatch = resolveAssemblyFromText(cand.text);
          const betterHub = candMatch.hasRealHub && !match.hasRealHub;
          const betterParts = candMatch.hasRealHub === match.hasRealHub && candMatch.unique.size > match.unique.size;
          if (betterHub || betterParts || (match.unique.size === 0 && candMatch.unique.size > 0)) {
            match = candMatch;
            if (candMatch.hasRealHub && candMatch.unique.size > 0 && cand.entryName.toLowerCase() === 'model.ldr') {
              break;
            }
          }
        }
      }

      const assembly = match.parsed;
      const missingSet = match.missing;
      const resolvedPlacements = match.resolved;
      const uniqueList = Array.from(match.unique);

      if (uniqueList.length === 0) {
        console.warn('[StudioViewer] No parts resolved.', {
          placementCount: assembly.placements.length,
          catalogSize: catalog.partSet.size,
          samples: match.sampleUnmatched,
        });
        const sampleText =
          match.sampleUnmatched.length > 0
            ? ` (${t('studio.detectedParts', '감지된 부품')}: ${match.sampleUnmatched.slice(0, 3).join(', ')})`
            : '';
        setRenderError(
          `${t('studio.noStandardParts', '지원되는 표준 LEGO 부품을 찾지 못했습니다.')}${sampleText}`
        );
        setMissingPartsCount(missingSet.size);
        setLoading3d(false);
        return;
      }

      setLoadingProgress(20);
      setLoadingStatus(
        t('studio.loadingPartsTypes', '부품 {count}종 불러오는 중...').replace(
          '{count}',
          String(uniqueList.length)
        )
      );

      const assetsMap = await loadPartAssetsBatch(
        uniqueList,
        (done, total) => {
          if (disposed) return;
          const pct = Math.round(20 + (done / Math.max(1, total)) * 68);
          setLoadingProgress(pct);
          setLoadingStatus(
            t('studio.loadingPartsProgress', '부품 불러오는 중... ({done} / {total})')
              .replace('{done}', String(done))
              .replace('{total}', String(total))
          );
        },
        16,
        () => disposed
      );
      if (disposed) return;

      // Ensure a FULL, visible hub mesh is ALWAYS loaded whenever the file contains either a hub sub-part
      // OR any sensor/motor peripherals (never leave floating plugs plugged into thin air).
      const isFullHubId = (id: string) =>
        /^(45601|bb1142|67718|67703|53444|67351|45609|22127|88012|95646|45500|53788|28738|19071)/.test(id.toLowerCase());
      let hubMode: 'exact' | 'upgraded-subpart' | 'auto-fitted' | 'none' = 'none';
      let activeHubId: string | null = null;

      const existingFullHub = resolvedPlacements.find(
        (rp) => assetsMap.has(rp.resolvedId) && isFullHubId(rp.resolvedId)
      );

      if (existingFullHub) {
        hubMode = 'exact';
        activeHubId = existingFullHub.resolvedId;
      } else {
        // Check if any hub sub-part (battery, top/bottom shell, button, lid) exists at an exact Studio 2.0 matrix
        const subHubCandidates = resolvedPlacements.filter(
          (rp) =>
            classifyElectronicPart(rp.resolvedId, rp.rawPartName, partDescriptions.get(rp.resolvedId) || '') === 'hub'
        );
        const subHubRank = (id: string) => {
          const l = id.toLowerCase();
          if (/^(45601|bb1142|67718|67703|53444|67351|45609)/.test(l)) return 0;
          if (/^(u9393|u9402|u9538|u9539)/.test(l)) return 1;
          if (/^(45610|55422|67704|u9472|u9474|u9399)/.test(l)) return 2;
          return 3;
        };
        subHubCandidates.sort((a, b) => subHubRank(a.resolvedId) - subHubRank(b.resolvedId));
        const subHubEntry = subHubCandidates[0];

        if (subHubEntry) {
          const subLower = subHubEntry.resolvedId.toLowerCase();
          const targetHubId =
            /67704|67718|67703/.test(subLower)
              ? '67718c01'
              : /66757|u9538|u9539|u9556|u9557|u9558|67351|45609/.test(subLower)
              ? '67351c01'
              : '45601c01';

          const fetched = assetsMap.get(targetHubId) || (await fetchSinglePart(targetHubId));
          if (disposed) return;
          if (fetched) {
            assetsMap.set(targetHubId, fetched);

            // Apply exact verified GLB local-Y offset from sub-part origin to full hub bottom (y = 0)
            let localYOffset = 0;
            if (/^u9393/.test(subLower)) localYOffset = -7.0;
            else if (/^u9402/.test(subLower)) localYOffset = -3.0;
            else if (/^u9399/.test(subLower)) localYOffset = -5.2;
            else if (/^u9474/.test(subLower)) localYOffset = -3.7;
            else if (/^(u9394|u9395|u9396|u9397|u9398)/.test(subLower)) localYOffset = -8.0;

            const upgradedMat = subHubEntry.sceneMatrix.clone();
            if (localYOffset !== 0) {
              const upAxis = new THREE.Vector3();
              const _rx = new THREE.Vector3();
              const _fz = new THREE.Vector3();
              upgradedMat.extractBasis(_rx, upAxis, _fz);
              if (upAxis.lengthSq() > 1e-6) {
                upAxis.normalize();
                upgradedMat.elements[12] += upAxis.x * localYOffset;
                upgradedMat.elements[13] += upAxis.y * localYOffset;
                upgradedMat.elements[14] += upAxis.z * localYOffset;
              }
            }
            const upgradedOrigin = new THREE.Vector3(
              upgradedMat.elements[12],
              upgradedMat.elements[13],
              upgradedMat.elements[14]
            );

            resolvedPlacements.push({
              resolvedId: targetHubId,
              rawPartName: `${targetHubId}.dat`,
              colorCode: 15,
              step: subHubEntry.step,
              sceneMatrix: upgradedMat,
              origin: upgradedOrigin,
            });
            if (!partDescriptions.has(targetHubId)) {
              partDescriptions.set(targetHubId, 'Electric Powered Up 6 Port Hub (SPIKE Prime)');
            }
            hubMode = 'upgraded-subpart';
            activeHubId = targetHubId;
          }
        } else {
          // Last-resort guarantee: if the .io file contains motors/sensors without ANY hub part ID,
          // mount the real SPIKE Prime / EV3 hub cleanly at the exact pose where cables connect.
          const activeNow = resolvedPlacements.filter((rp) => assetsMap.has(rp.resolvedId));
          const pose = computeFallbackHubPose(activeNow, partDescriptions);
          if (pose) {
            const targetHubId = pose.recommendedHubId;
            const fetched = assetsMap.get(targetHubId) || (await fetchSinglePart(targetHubId));
            if (disposed) return;
            if (fetched) {
              assetsMap.set(targetHubId, fetched);
              const scaledMat = pose.matrix
                .clone()
                .multiply(
                  new THREE.Matrix4().makeScale(
                    GLB_METRES_TO_SCENE,
                    GLB_METRES_TO_SCENE,
                    GLB_METRES_TO_SCENE
                  )
                );
              resolvedPlacements.push({
                resolvedId: targetHubId,
                rawPartName: `${targetHubId}.dat`,
                colorCode: 15,
                step: 1,
                sceneMatrix: scaledMat,
                origin: pose.origin.clone(),
              });
              if (!partDescriptions.has(targetHubId)) {
                partDescriptions.set(
                  targetHubId,
                  targetHubId === '95646c01'
                    ? 'EV3 Intelligent Brick'
                    : 'Electric Powered Up 6 Port Hub (SPIKE Prime)'
                );
              }
              hubMode = 'auto-fitted';
              activeHubId = targetHubId;
            }
          }
        }
      }

      console.info('[StudioViewer] Hub status:', {
        file: file.name,
        hubMode,
        activeHubId,
        resolvedCount: resolvedPlacements.length,
        unmatchedSample: Array.from(missingSet).slice(0, 12),
      });

      setLoadingProgress(92);
      setLoadingStatus(t('studio.assembling', '3D 모델 최적화 조립 중...'));

      // Compute raw centroid + bounding box for grounding & explode vectors
      const assemblyBox = new THREE.Box3();
      const tmpPos = new THREE.Vector3();
      for (const rp of resolvedPlacements) {
        if (!assetsMap.has(rp.resolvedId)) {
          missingSet.add(rp.resolvedId);
          continue;
        }
        assemblyBox.expandByPoint(rp.origin);
      }
      const centroid = assemblyBox.getCenter(new THREE.Vector3());

      // Material cache (keyed by colorCode + side so mirrored bricks/hubs never cull invisible)
      const getMeshMaterial = (colorDef: LdrawColorDef, doubleSided = false): THREE.MeshStandardMaterial => {
        const key = `${colorDef.code}:${colorDef.value}:${colorDef.finish}:${colorDef.alpha ?? 255}:${doubleSided ? 'D' : 'F'}`;
        let mat = allocatedMaterials.get(key);
        if (!mat) {
          mat = createLdrawMaterial(colorDef, monochromeRef.current);
          if (doubleSided) {
            mat.side = THREE.DoubleSide;
          }
          allocatedMaterials.set(key, mat);
        }
        return mat;
      };

      const lineMaterialCache = new Map<string, THREE.LineBasicMaterial>();
      const getLineMaterial = (hex: string): THREE.LineBasicMaterial => {
        let mat = lineMaterialCache.get(hex);
        if (!mat) {
          mat = new THREE.LineBasicMaterial({
            color: new THREE.Color(hex),
            transparent: true,
            opacity: 0.72,
          });
          lineMaterialCache.set(hex, mat);
          allocatedLineMaterials.push(mat);
        }
        return mat;
      };

      // Analyze mechanical structure (roles, gears, rigid bodies, rubber bands) ONCE on load
      const robotAnalysis = analyzeRobotStructure(
        file.name,
        resolvedPlacements,
        partDescriptions
      );
      analyzedRobotRef.current = robotAnalysis;
      const defaultCfg = createDefaultSimConfig(robotAnalysis);
      simConfigRef.current = defaultCfg;
      const initialSim = createInitialSimState(robotAnalysis, defaultCfg);
      simStateRef.current = initialSim;
      setAnalyzedRobot(robotAnalysis);
      setSimConfig(defaultCfg);
      setSimSnapshot(initialSim);

      // Group triangles into InstancedMesh buckets: (partId, primitiveIdx, resolvedColorCode)
      interface MeshBucket {
        geometry: THREE.BufferGeometry;
        material: THREE.MeshStandardMaterial;
        items: Array<{
          step: number;
          matrix: THREE.Matrix4;
          explodeOffset: THREE.Vector3;
          partId: string;
          colorCode: number;
          bodyId: string;
        }>;
      }
      const meshBuckets = new Map<string, MeshBucket>();

      // Group edge lines by (step, edgeHex) for fast step toggle & minimal draw calls
      const edgeBuckets = new Map<string, { step: number; hex: string; segments: number[] }>();

      const bomMap = new Map<string, BomEntry>();

      for (let rpIdx = 0; rpIdx < resolvedPlacements.length; rpIdx++) {
        const rp = resolvedPlacements[rpIdx];
        const bodyId = robotAnalysis.placementBodyIds[rpIdx] || 'chassis';
        const asset = assetsMap.get(rp.resolvedId);
        if (!asset) continue;

        // Track BOM
        const bomKey = `${rp.resolvedId}:${rp.colorCode}`;
        bomCountMap.set(bomKey, (bomCountMap.get(bomKey) || 0) + 1);
        const existingBom = bomMap.get(bomKey);
        if (existingBom) {
          existingBom.count += 1;
        } else {
          const cDef = resolveColorDef(rp.colorCode, colorsMap);
          bomMap.set(bomKey, {
            partId: rp.resolvedId,
            name: partDescriptions.get(rp.resolvedId) || rp.resolvedId,
            colorCode: rp.colorCode,
            colorName: cDef.name,
            colorHex: cDef.value,
            count: 1,
            thumbnailUrl: getPartThumbnailUrl(rp.resolvedId),
          });
        }

        // Radial explode vector from model centroid
        const explodeDir = tmpPos.copy(rp.origin).sub(centroid).clone();
        const distFromCenter = explodeDir.length();
        if (distFromCenter < 0.01) explodeDir.set(0, 1, 0);
        else explodeDir.multiplyScalar(0.85);

        asset.primitives.forEach((prim, primIdx) => {
          const effectiveColorCode =
            isFullHubId(rp.resolvedId) && (rp.colorCode === 16 || rp.colorCode === 47) ? 15 : rp.colorCode;
          const spec = parseMaterialSpec(prim.materialName, effectiveColorCode, colorsMap);
          const worldMat = rp.sceneMatrix.clone().multiply(prim.localMatrix);

          if (prim.kind === 'mesh') {
            const needsDoubleSide = isFullHubId(rp.resolvedId) || worldMat.determinant() < 0;
            const mat = getMeshMaterial(spec.colorDef, needsDoubleSide);
            const bucketKey = `${rp.resolvedId}#${primIdx}#${spec.colorDef.code}#${needsDoubleSide ? 'D' : 'F'}`;
            let bucket = meshBuckets.get(bucketKey);
            if (!bucket) {
              bucket = { geometry: prim.geometry, material: mat, items: [] };
              meshBuckets.set(bucketKey, bucket);
            }
            bucket.items.push({
              step: rp.step,
              matrix: worldMat,
              explodeOffset: explodeDir,
              partId: rp.resolvedId,
              colorCode: effectiveColorCode,
              bodyId,
            });
          } else {
            // Merge line segments by (step, edgeColorHex)
            const edgeHex = spec.colorDef.edge || '#27272a';
            const edgeKey = `${rp.step}#${edgeHex}`;
            let eb = edgeBuckets.get(edgeKey);
            if (!eb) {
              eb = { step: rp.step, hex: edgeHex, segments: [] };
              edgeBuckets.set(edgeKey, eb);
            }
            const posAttr = prim.geometry.getAttribute('position');
            if (!posAttr) return;
            const indexAttr = prim.geometry.getIndex();
            const vA = new THREE.Vector3();
            if (indexAttr) {
              const arr = indexAttr.array;
              for (let i = 0; i < arr.length; i++) {
                const vi = arr[i];
                vA.fromBufferAttribute(posAttr, vi).applyMatrix4(worldMat);
                eb.segments.push(vA.x, vA.y, vA.z);
              }
            } else {
              for (let i = 0; i < posAttr.count; i++) {
                vA.fromBufferAttribute(posAttr, i).applyMatrix4(worldMat);
                eb.segments.push(vA.x, vA.y, vA.z);
              }
            }
          }
        });
      }

      // Build InstancedMeshes sorted ascending by step so step slicing is O(log N)
      meshBuckets.forEach((bucket) => {
        bucket.items.sort((a, b) => a.step - b.step);
        const count = bucket.items.length;
        const instMesh = new THREE.InstancedMesh(bucket.geometry, bucket.material, count);
        instMesh.castShadow = !isSoftwareGl;
        instMesh.receiveShadow = !isSoftwareGl;
        instMesh.frustumCulled = false;

        const steps = new Int32Array(count);
        const baseMatrices: THREE.Matrix4[] = [];
        const explodeOffsets: THREE.Vector3[] = [];
        const partIds: string[] = [];
        const colorCodes: number[] = [];
        const bodyIds: string[] = [];

        for (let i = 0; i < count; i++) {
          const item = bucket.items[i];
          steps[i] = item.step;
          baseMatrices.push(item.matrix);
          explodeOffsets.push(item.explodeOffset);
          partIds.push(item.partId);
          colorCodes.push(item.colorCode);
          bodyIds.push(item.bodyId);
          instMesh.setMatrixAt(i, item.matrix);
        }
        instMesh.instanceMatrix.needsUpdate = true;

        const meta: InstancedMeta = {
          mesh: instMesh,
          steps,
          baseMatrices,
          explodeOffsets,
          partIds,
          colorCodes,
          bodyIds,
        };
        instMesh.userData.__instancedMeta = meta;
        instancedRecords.push(meta);
        clickableMeshes.push(instMesh);
        modelGroup.add(instMesh);
      });

      // Build merged edge line objects
      // Skip edge lines automatically only on absurdly huge models (> 600k floats) on software GL
      edgeBuckets.forEach((eb) => {
        if (eb.segments.length === 0) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(eb.segments, 3));
        allocatedEdgeGeometries.push(geo);
        const line = new THREE.LineSegments(geo, getLineMaterial(eb.hex));
        edgesGroup.add(line);
        edgeRecords.push({ line, step: eb.step });
      });

      // Ground & center assembly flush on y = 0
      modelGroup.updateMatrixWorld(true);
      const finalBox = new THREE.Box3().setFromObject(modelGroup);
      if (!finalBox.isEmpty()) {
        const center = finalBox.getCenter(new THREE.Vector3());
        finalBox.getSize(modelSize);
        modelGroup.position.set(-center.x, -finalBox.min.y, -center.z);
        modelGroup.updateMatrixWorld(true);

        modelMaxDim = Math.max(modelSize.x, modelSize.y, modelSize.z, 12);

        // Procedurally wire hub ports to all detected color/distance/force sensors and motors
        const activePlacements = resolvedPlacements.filter((rp) => assetsMap.has(rp.resolvedId));
        builtCableRig = buildRobotCables(activePlacements, partDescriptions, modelMaxDim);
        if (builtCableRig.cableCount > 0) {
          cablesGroupRef.current = builtCableRig.group;
          builtCableRig.group.visible = showCablesRef.current;
          modelGroup.add(builtCableRig.group);
          setCableCount(builtCableRig.cableCount);
        } else {
          cablesGroupRef.current = null;
          setCableCount(0);
        }

        const shadowBound = modelMaxDim * 1.15;
        keyLight.position.set(modelMaxDim * 1.5, modelMaxDim * 2.4, modelMaxDim * 1.7);
        keyLight.shadow.camera.left = -shadowBound;
        keyLight.shadow.camera.right = shadowBound;
        keyLight.shadow.camera.top = shadowBound;
        keyLight.shadow.camera.bottom = -shadowBound;
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = modelMaxDim * 10;
        keyLight.shadow.camera.updateProjectionMatrix();

        const gridSize = Math.ceil(modelMaxDim * 2.8);
        const grid = new THREE.GridHelper(gridSize, 24, 0xd4d4d8, 0xe4e4e7);
        grid.position.y = -0.04;
        viewGridRef = grid;
        scene.add(grid);

        const floorMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(gridSize * 2, gridSize * 2),
          new THREE.ShadowMaterial({ opacity: 0.14 })
        );
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.y = -0.06;
        floorMesh.receiveShadow = !isSoftwareGl;
        scene.add(floorMesh);

        savedViewFog = new THREE.Fog(0xf4f4f5, modelMaxDim * 2.8, modelMaxDim * 8);
        savedViewMaxDist = modelMaxDim * 6;
        controls.minDistance = Math.max(3, modelMaxDim * 0.25);
        if (viewModeRef.current === 'sim') {
          scene.fog = null;
          controls.maxDistance = 1200;
          applyModeView('sim', true);
        } else {
          scene.fog = savedViewFog;
          controls.maxDistance = savedViewMaxDist;
          setCameraPreset('iso', true);
        }
      }

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      rebuildArenaMeshes();
      resetSimRef.current = () => {
        if (!analyzedRobotRef.current || !simConfigRef.current) return;
        const fresh = createInitialSimState(analyzedRobotRef.current, simConfigRef.current);
        simStateRef.current = fresh;
        pythonRunnerRef.current = createPythonRunnerState();
        holdDriveRef.current = { throttle: 0, steer: 0 };
        keyDriveRef.current.clear();
        physAccum = 0;
        if (simTrailGeo) {
          simTrailGeo.setFromPoints([]);
        }
        setPythonRunning(false);
        setPythonActiveLine(0);
        setPythonLogs([]);
        setArmFTargetDeg(0);
        setArmETargetDeg(0);
        armTargetRef.current = { f: 0, e: 0 };
        rebuildArenaMeshes();
        syncSimVisuals();
        setSimSnapshot(fresh);
        requestRender();
      };

      setParsedCount(resolvedPlacements.length);
      stepCountRef.current = assembly.stepCount;
      setStepCount(assembly.stepCount);
      setCurrentStep(assembly.stepCount);
      currentStepRef.current = assembly.stepCount;
      setMissingPartsCount(missingSet.size);
      setBomEntries(Array.from(bomMap.values()).sort((a, b) => b.count - a.count));
      setLoadingProgress(100);
      setLoading3d(false);
      setLoadingStatus('');
      applySceneState(0);
      syncSimVisuals();
      requestRender();
    };

    buildAssembly().catch((err) => {
      console.error('[StudioViewer] Assembly error:', err);
      if (!disposed) {
        setRenderError(
          t('studio.loadFailed', '3D 모델을 불러오지 못했습니다. 미리보기 탭이나 다운로드를 이용해주세요.')
        );
        setLoading3d(false);
        setLoadingStatus('');
      }
    });

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      requestRenderRef.current = null;
      applyPresetRef.current = null;
      applySceneStateRef.current = null;
      rebuildHighlightRef.current = null;
      rebuildArenaRef.current = null;
      syncSimVisualsRef.current = null;
      resetSimRef.current = null;
      applyModeViewRef.current = null;
      cablesGroupRef.current = null;
      clearHighlight();
      if (builtCableRig) {
        builtCableRig.geometries.forEach((g) => g.dispose());
        builtCableRig.materials.forEach((m) => m.dispose());
      }
      if (simTrailGeo) simTrailGeo.dispose();
      disposeTracked(arenaDisposableGeos, arenaDisposableMats);
      disposeTracked(debugDisposableGeos, debugDisposableMats);
      disposeTracked(simDisposableGeos, simDisposableMats);
      highlightTempGeos.forEach((g) => g.dispose());
      highlightShellMat.dispose();
      highlightHaloMat.dispose();
      highlightEdgeMat.dispose();
      envTexture.dispose();
      allocatedEdgeGeometries.forEach((g) => g.dispose());
      allocatedLineMaterials.forEach((m) => m.dispose());
      allocatedMaterials.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [file, is3dActive, ldrText]);

  // Focus management + Keyboard shortcuts (trap Tab inside modal, restore focus on close)
  useEffect(() => {
    if (!file) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    document.body.classList.add('modal-open');
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inputType = target instanceof HTMLInputElement ? target.type.toLowerCase() : '';
      // Never block WASD/Arrow driving after touching a range slider, checkbox, or button!
      const isTextField =
        !!target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          (target.tagName === 'INPUT' &&
            !['range', 'checkbox', 'radio', 'button', 'submit', 'reset'].includes(inputType)));
      const isFormField = isTextField;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (fullscreen) setFullscreen(false);
        else onClose();
      } else if (e.key === 'Tab' && modalBoxRef.current) {
        const focusables = modalBoxRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      } else if (!isFormField && viewMode === 'sim') {
        const k = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
          e.preventDefault();
          keyDriveRef.current.add(k);
          requestRenderRef.current?.();
        }
      } else if (!isFormField && e.key.toLowerCase() === 'h' && viewMode === '3d') {
        setDockOpen((v) => !v);
      } else if (!isFormField && e.key === 'ArrowLeft' && viewMode === '3d' && stepCount > 1) {
        setCurrentStep((s) => Math.max(1, s - 1));
      } else if (!isFormField && e.key === 'ArrowRight' && viewMode === '3d' && stepCount > 1) {
        setCurrentStep((s) => Math.min(stepCount, s + 1));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (keyDriveRef.current.has(k)) {
        keyDriveRef.current.delete(k);
      }
    };
    const clearKeys = () => {
      keyDriveRef.current.clear();
      holdDriveRef.current = { throttle: 0, steer: 0 };
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      clearKeys();
      document.body.classList.remove('modal-open');
      previousFocusRef.current?.focus();
    };
  }, [file, onClose, fullscreen, viewMode, stepCount]);

  if (!file) return null;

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
      className={`fixed inset-0 z-[120] flex items-center justify-center bg-black/75 ${
        fullscreen ? 'p-0' : 'p-3 sm:p-6'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={file.name}
    >
      <div
        ref={modalBoxRef}
        className={`w-full bg-white border border-zinc-300 overflow-hidden flex flex-col text-zinc-950 ${
          fullscreen ? 'h-full max-w-none max-h-none border-0' : 'max-w-5xl max-h-[92vh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-zinc-200 flex items-center justify-between gap-3 bg-white shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-black truncate font-mono">
              {file.name}
            </h3>
            <p className="text-[11px] text-zinc-600 font-mono mt-0.5">
              {parsedCount > 0 ? `${parsedCount.toLocaleString()} ${t('studio.partsUnit', 'parts')} · ` : ''}
              {formatFileSize(file.size)}
              {stepCount > 1 && viewMode === '3d' ? ` · ${stepCount} ${t('studio.stepsUnit', 'steps')}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {viewMode === '3d' && bomEntries.length > 0 && (
              <button
                type="button"
                onClick={() => setBomOpen((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  bomOpen
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-zinc-800 border-zinc-300 hover:bg-zinc-100'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('studio.partsList', 'Parts List')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="px-2.5 sm:px-3 py-1.5 bg-black hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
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
              onClick={() => setFullscreen((v) => !v)}
              className="p-1.5 text-zinc-600 hover:text-black hover:bg-zinc-100 cursor-pointer"
              aria-label={t('studio.toggleFullscreen', '전체 화면 전환')}
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-600 hover:text-black hover:bg-zinc-100 cursor-pointer"
              aria-label={t('modal.close', '닫기')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-4 sm:px-5 border-b border-zinc-200 bg-white flex items-center justify-between gap-2 shrink-0">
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
              <>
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
                <button
                  type="button"
                  onClick={() => setViewMode('sim')}
                  className={`py-2.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                    viewMode === 'sim'
                      ? 'border-black text-black font-semibold'
                      : 'border-transparent text-zinc-500 hover:text-black'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{t('studio.viewSim', '시뮬레이션')}</span>
                </button>
              </>
            )}
          </div>

          {viewMode === '3d' && file.ldrUrl && !loading3d && !renderError && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono text-zinc-500">
              <span>{t('studio.hintDrag', 'Drag: Rotate')}</span>
              <span>·</span>
              <span>{t('studio.hintWheel', 'Scroll: Zoom')}</span>
              <span>·</span>
              <span>{t('studio.hintClick', 'Click: Part Info')}</span>
            </div>
          )}
          {viewMode === 'sim' && file.ldrUrl && !loading3d && !renderError && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono text-zinc-500">
              <span>W/A/S/D · 방향키: 주행</span>
              <span>·</span>
              <span>드래그: 시점</span>
            </div>
          )}
        </div>

        {/* Viewer Body */}
        <div
          className={`flex-1 bg-zinc-100 relative flex items-center justify-center overflow-hidden ${
            fullscreen ? 'min-h-0' : 'min-h-[400px] h-[66vh] max-h-[720px]'
          }`}
        >
          {viewMode === 'preview' && previewUrl ? (
            <>
              <img
                src={previewUrl}
                alt={file.name}
                className="max-w-full max-h-full object-contain p-4"
              />
              {loadingPreview && (
                <div className="absolute top-3 right-3 px-2 py-1 bg-white border border-zinc-200 text-[11px] font-mono text-zinc-600">
                  {t('common.loading', '불러오는 중...')}
                </div>
              )}
            </>
          ) : is3dActive && file.ldrUrl ? (
            <>
              {/* Isolated WebGL mount container (shared identically between 3D View and Simulation!) */}
              <div ref={canvasHostRef} className="w-full h-full" />

              {/* Progress Overlay */}
              {loading3d && (
                <div className="absolute inset-0 bg-zinc-100 flex flex-col items-center justify-center gap-3 px-6">
                  <Loader2 className="w-5 h-5 animate-spin text-black" />
                  <div className="w-56 max-w-full h-1 bg-zinc-300 overflow-hidden">
                    <div
                      className="h-full bg-black transition-all duration-150"
                      style={{ width: `${Math.max(6, loadingProgress)}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-zinc-700">
                    {loadingStatus || t('common.loading', '불러오는 중...')}
                  </span>
                </div>
              )}

              {/* Error / Empty States */}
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

              {/* Selected Part Inspector Chip (Top-Left, never blocks center) */}
              {!loading3d && !renderError && selectedPart && (
                <div className="absolute top-3 left-3 max-w-[260px] bg-white border border-zinc-300 px-3 py-2 flex items-start gap-2.5">
                  <img
                    src={getPartThumbnailUrl(selectedPart.partId)}
                    alt={selectedPart.partId}
                    className="w-10 h-10 object-contain bg-zinc-50 border border-zinc-200 shrink-0"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-black">
                        {selectedPart.partId}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedPart(null)}
                        className="text-zinc-400 hover:text-black cursor-pointer"
                        aria-label={t('studio.closePartInfo', '부품 정보 닫기')}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-700 leading-snug line-clamp-2">
                      {selectedPart.name}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono text-zinc-500">
                      <span
                        className="inline-block w-2.5 h-2.5 border border-zinc-400 shrink-0"
                        style={{ backgroundColor: selectedPart.colorHex }}
                      />
                      <span className="truncate">{selectedPart.colorName}</span>
                      <span>×{selectedPart.count}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Missing custom parts note */}
              {!loading3d && !renderError && missingPartsCount > 0 && (
                <div className="absolute top-3 right-3 px-2 py-1 bg-white border border-zinc-300 text-[10px] font-mono text-zinc-600">
                  {t('studio.customExcluded', 'Custom parts skipped:')} {missingPartsCount}
                </div>
              )}

              {/* On-demand BOM / Parts List Drawer */}
              {!loading3d && !renderError && bomOpen && (
                <div className="absolute top-0 right-0 bottom-0 w-72 max-w-[85%] bg-white border-l border-zinc-300 flex flex-col z-20">
                  <div className="px-3 py-2.5 border-b border-zinc-200 flex items-center justify-between">
                    <span className="text-xs font-bold font-mono text-black">
                      {t('studio.partsList', 'Parts List')} ({bomEntries.length} {t('studio.typesUnit', 'types')})
                    </span>
                    <button
                      type="button"
                      onClick={() => setBomOpen(false)}
                      className="p-1 text-zinc-500 hover:text-black cursor-pointer"
                      aria-label={t('studio.closePartsList', '부품 목록 닫기')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
                    {bomEntries.map((entry) => {
                      const isEntrySelected =
                        selectedPart?.partId === entry.partId &&
                        selectedPart?.colorCode === entry.colorCode &&
                        !selectedPart.instanceKey;
                      return (
                        <button
                          type="button"
                          key={`${entry.partId}:${entry.colorCode}`}
                          onClick={() => {
                            if (isEntrySelected) {
                              selectedTargetRef.current = null;
                              rebuildHighlightRef.current?.();
                              setSelectedPart(null);
                            } else {
                              selectedTargetRef.current = {
                                partId: entry.partId,
                                colorCode: entry.colorCode,
                              };
                              rebuildHighlightRef.current?.();
                              setSelectedPart({
                                partId: entry.partId,
                                colorCode: entry.colorCode,
                                name: entry.name,
                                colorName: entry.colorName,
                                colorHex: entry.colorHex,
                                count: entry.count,
                                step: 1,
                              });
                            }
                            requestRenderRef.current?.();
                          }}
                          className={`w-full text-left px-3 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                            isEntrySelected
                              ? 'bg-sky-50 ring-1 ring-inset ring-sky-400'
                              : 'hover:bg-zinc-50'
                          }`}
                        >
                          <img
                            src={entry.thumbnailUrl}
                            alt={entry.partId}
                            loading="lazy"
                            className="w-9 h-9 object-contain bg-zinc-50 border border-zinc-200 shrink-0"
                            onError={(e) => {
                              e.currentTarget.style.visibility = 'hidden';
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] text-zinc-900 font-medium truncate">
                              {entry.name}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500">
                              <span
                                className="inline-block w-2 h-2 border border-zinc-400 shrink-0"
                                style={{ backgroundColor: entry.colorHex }}
                              />
                              <span>{entry.partId}</span>
                              <span>· {entry.colorName}</span>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold text-black shrink-0">
                            ×{entry.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Collapsible Bottom Control Dock (3D View mode only) */}
              {!loading3d && !renderError && ldrText && viewMode === '3d' && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center max-w-[96%] z-10">
                  <button
                    type="button"
                    onClick={() => setDockOpen((v) => !v)}
                    className="px-2.5 py-0.5 bg-white border border-b-0 border-zinc-300 text-[10px] font-mono text-zinc-600 hover:text-black flex items-center gap-1 cursor-pointer"
                    title={t('studio.shortcutH', 'Shortcut: H')}
                  >
                    {dockOpen ? (
                      <>
                        <ChevronDown className="w-3 h-3" />
                        <span>{t('studio.hideTools', 'Hide Tools')}</span>
                      </>
                    ) : (
                      <>
                        <ChevronUp className="w-3 h-3" />
                        <span>{t('studio.showTools', 'Show Tools')}</span>
                      </>
                    )}
                  </button>

                  {dockOpen && (
                    <div className="bg-white border border-zinc-300 px-3 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                      {/* Step-by-step slider (only when model has multiple 0 STEP entries) */}
                      {stepCount > 1 && (
                        <div className="flex items-center gap-1.5 pr-3 border-r border-zinc-200">
                          <button
                            type="button"
                            onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
                            disabled={currentStep <= 1}
                            className="p-0.5 text-zinc-700 hover:text-black disabled:opacity-30 cursor-pointer"
                            aria-label={t('studio.prevStep', '이전 단계')}
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="range"
                            min={1}
                            max={stepCount}
                            value={currentStep}
                            onChange={(e) => setCurrentStep(Number(e.target.value))}
                            className="w-20 sm:w-28 accent-black cursor-pointer"
                            aria-label={t('studio.buildingStep', '조립 단계')}
                          />
                          <button
                            type="button"
                            onClick={() => setCurrentStep((s) => Math.min(stepCount, s + 1))}
                            disabled={currentStep >= stepCount}
                            className="p-0.5 text-zinc-700 hover:text-black disabled:opacity-30 cursor-pointer"
                            aria-label={t('studio.nextStep', '다음 단계')}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[11px] font-mono text-zinc-700 min-w-[44px] text-center">
                            {currentStep}/{stepCount}
                          </span>
                        </div>
                      )}

                      {/* Explode slider */}
                      <div className="flex items-center gap-1.5 pr-3 border-r border-zinc-200">
                        <span className="text-[11px] text-zinc-600">{t('studio.explode', 'Explode')}</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(explode * 100)}
                          onChange={(e) => setExplode(Number(e.target.value) / 100)}
                          className="w-16 sm:w-24 accent-black cursor-pointer"
                          aria-label={t('studio.explode', 'Explode')}
                        />
                      </div>

                      {/* Camera presets */}
                      <div className="flex items-center gap-1 pr-3 border-r border-zinc-200">
                        {(['iso', 'front', 'top', 'side'] as CameraPreset[]).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => applyPresetRef.current?.(preset)}
                            className="px-1.5 py-0.5 text-[11px] font-mono text-zinc-600 hover:text-black hover:bg-zinc-100 uppercase cursor-pointer"
                          >
                            {t(`studio.cam.${preset}`, preset.toUpperCase())}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => applyPresetRef.current?.('iso')}
                          className="p-1 text-zinc-600 hover:text-black hover:bg-zinc-100 cursor-pointer"
                          title={t('studio.resetCamera', 'Reset view')}
                          aria-label={t('studio.resetCamera', 'Reset view')}
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Display toggles */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setMonochrome((v) => !v)}
                          aria-pressed={monochrome}
                          className={`px-2 py-0.5 text-[11px] border cursor-pointer transition-colors ${
                            monochrome
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                          }`}
                        >
                          {monochrome ? t('studio.mono', 'Mono') : t('studio.color', 'Color')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowEdges((v) => !v)}
                          aria-pressed={showEdges}
                          className={`px-2 py-0.5 text-[11px] border cursor-pointer transition-colors ${
                            showEdges
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                          }`}
                        >
                          {t('studio.edges', 'Edges')}
                        </button>
                        {cableCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowCables((v) => !v)}
                            aria-pressed={showCables}
                            className={`px-2 py-0.5 text-[11px] border cursor-pointer transition-colors ${
                              showCables
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                            }`}
                          >
                            {t('studio.cables', 'Cables')} ({cableCount})
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Simulation Side Panel (Simulation mode only — shares exact same WebGL scene) */}
              {!loading3d && !renderError && ldrText && viewMode === 'sim' && (
                <StudioSimPanel
                  open={simPanelOpen}
                  onToggleOpen={() => setSimPanelOpen((v) => !v)}
                  robot={analyzedRobot}
                  simConfig={simConfig}
                  simState={simSnapshot}
                  simRunning={simRunning}
                  fps={simFps}
                  onToggleRun={() => setSimRunning((v) => !v)}
                  onReset={() => resetSimRef.current?.()}
                  onUpdateConfig={(patch) => {
                    if (!simConfigRef.current) return;
                    const next: SimConfig = { ...simConfigRef.current, ...patch };
                    simConfigRef.current = next;
                    setSimConfig(next);
                    if (
                      patch.arenaPreset !== undefined ||
                      patch.towerWidthMm !== undefined ||
                      patch.towerOffsetMm !== undefined
                    ) {
                      resetSimRef.current?.();
                    } else if (simStateRef.current && analyzedRobotRef.current) {
                      stepSimulation(simStateRef.current, analyzedRobotRef.current, next, {
                        throttle: 0,
                        steer: 0,
                        leftMotorPct: null,
                        rightMotorPct: null,
                        armFTargetDeg: armTargetRef.current.f,
                        armETargetDeg: armTargetRef.current.e,
                        armFSpeedPct: 0,
                        armESpeedPct: 0,
                      });
                      syncSimVisualsRef.current?.();
                      setSimSnapshot({ ...simStateRef.current, bands: simStateRef.current.bands.map((b) => ({ ...b })) });
                      requestRenderRef.current?.();
                    }
                  }}
                  onHoldDrive={(throttle, steer) => {
                    holdDriveRef.current = { throttle, steer };
                    if (Math.abs(throttle) > 0 || Math.abs(steer) > 0) {
                      requestRenderRef.current?.();
                    }
                  }}
                  armFTargetDeg={armFTargetDeg}
                  armETargetDeg={armETargetDeg}
                  linkArms={linkArms}
                  onToggleLinkArms={() => setLinkArms((v) => !v)}
                  onSetArmTarget={(side, deg) => {
                    if (side === 'both' || side === 'left') setArmFTargetDeg(deg);
                    if (side === 'both' || side === 'right') setArmETargetDeg(deg);
                    setSimRunning(true);
                    requestRenderRef.current?.();
                  }}
                  pythonCode={pythonCode}
                  onChangePythonCode={(code) => {
                    setPythonCode(code);
                    setPythonCompile(compilePythonProgram(code));
                  }}
                  pythonCompile={pythonCompile}
                  pythonRunning={pythonRunning}
                  pythonActiveLine={pythonActiveLine}
                  pythonLogs={pythonLogs}
                  onRunPython={() => {
                    const compiled = compilePythonProgram(pythonCode);
                    setPythonCompile(compiled);
                    if (!compiled.ok) return;
                    resetSimRef.current?.();
                    pythonCommandsRef.current = compiled.commands;
                    const runner = createPythonRunnerState();
                    runner.running = true;
                    runner.logs = [`[0.00s] ${compiled.commands.length}개 명령 시작`];
                    pythonRunnerRef.current = runner;
                    setPythonLogs([...runner.logs]);
                    setPythonRunning(true);
                    setSimRunning(true);
                    requestRenderRef.current?.();
                  }}
                  onStopPython={() => {
                    pythonRunnerRef.current.running = false;
                    setPythonRunning(false);
                    setSimRunning(false);
                    setPythonActiveLine(0);
                  }}
                  batchStats={batchStats}
                  onRunBatch={(count, deterministic) => {
                    if (!analyzedRobotRef.current || !simConfigRef.current) return;
                    const compiled = compilePythonProgram(pythonCode);
                    setPythonCompile(compiled);
                    if (!compiled.ok) return;
                    const spec = buildBatchControllerFromCommands(compiled.commands);
                    const stats = runHeadlessBatch(
                      analyzedRobotRef.current,
                      simConfigRef.current,
                      count,
                      deterministic,
                      {
                        durationS: spec.durationS,
                        createController: spec.createController,
                      }
                    );
                    setBatchStats(stats);
                  }}
                  debugFlags={debugFlags}
                  onUpdateDebug={(patch) => setDebugFlags((prev) => ({ ...prev, ...patch }))}
                />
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
