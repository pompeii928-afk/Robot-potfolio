import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ProjectStudioFile } from '../types';
import {
  LdrawColorDef,
  createLdrawMaterial,
  ldrawMatrixToSceneMatrix,
  loadLdrawCatalog,
  loadLdrawColors,
  loadPartAssetsBatch,
  parseLdrAssembly,
  resolveColorDef,
  resolvePartId,
} from './ldrawDb';
import { fetchStudioCandidateLdrTexts, fetchStudioLdrText } from './studioStorage';

export interface PromoThreeMeta {
  fileName: string;
  partCount: number;
  stepCount: number;
  bomPills: string[];
}

export interface PromoThreeRenderOptions {
  width: number;
  height: number;
  yaw: number;
  pitch: number;
  /** 0..1 fraction of assembly steps to show */
  maxStepRatio: number;
  /** 0..1 explode amount */
  explode: number;
  mode: 'color' | 'mono' | 'wire';
  lightBg: boolean;
}

export interface PromoThreeModel {
  meta: PromoThreeMeta;
  renderFrame: (opts: PromoThreeRenderOptions) => HTMLCanvasElement | null;
  dispose: () => void;
}

interface InstancedMeta {
  mesh: THREE.InstancedMesh;
  steps: Int32Array;
  baseMatrices: THREE.Matrix4[];
  explodeOffsets: THREE.Vector3[];
}

interface EdgeLineRecord {
  line: THREE.LineSegments;
  step: number;
}

const _scratchMat = new THREE.Matrix4();
const _scratchPos = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchScale = new THREE.Vector3();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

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

function parseMaterialSpec(
  materialName: string,
  parentColorCode: number,
  colorsMap: Map<number, LdrawColorDef>
): LdrawColorDef {
  const lower = (materialName || '').toLowerCase();
  const base = lower.endsWith(':edge') ? lower.slice(0, -5) : lower;

  if (base === 'ldraw:16' || base === 'ldraw:24' || !base.startsWith('ldraw:')) {
    return resolveColorDef(parentColorCode, colorsMap);
  }

  const rawToken = base.slice(6);
  if (/^0x2[0-9a-f]{6}$/i.test(rawToken)) {
    return resolveColorDef(parseInt(rawToken, 16), colorsMap);
  }

  const code = Number(rawToken);
  if (!Number.isNaN(code)) {
    if (code === 16 || code === 24) {
      return resolveColorDef(parentColorCode, colorsMap);
    }
    return resolveColorDef(code, colorsMap);
  }

  return resolveColorDef(parentColorCode, colorsMap);
}

function shortenPartName(desc: string): string {
  const cleaned = desc.replace(/^(Technic|Brick|Plate|Tile|Slope|Beam|Pin|Axle|Gear|Wheel)\s+/i, '');
  const trimmed = cleaned.trim();
  if (trimmed.length <= 16) return trimmed || desc;
  return `${trimmed.slice(0, 15).trim()}…`;
}

/**
 * Loads a real BrickLink Studio 2.0 (.io / .ldr / .mpd) project model from Firestore
 * into an offscreen Three.js WebGL renderer so the promo video can animate the user's
 * actual robot directly (step assembly, explode view, color/mono/wireframe, orbit camera).
 */
export async function loadPromoThreeModel(
  file: ProjectStudioFile,
  onStatus?: (label: string, progress: number) => void,
  isCancelled?: () => boolean
): Promise<PromoThreeModel | null> {
  try {
    onStatus?.('3D 설계 파일 불러오는 중...', 10);
    const [colorsMap, catalog, cachedLdr] = await Promise.all([
      loadLdrawColors(),
      loadLdrawCatalog(),
      fetchStudioLdrText(file),
    ]);
    if (isCancelled?.()) return null;

    const resolveAssemblyFromText = (sourceText: string) => {
      const parsed = parseLdrAssembly(sourceText);
      const resolved: Array<{
        resolvedId: string;
        colorCode: number;
        step: number;
        sceneMatrix: THREE.Matrix4;
        origin: THREE.Vector3;
      }> = [];
      const unique = new Set<string>();

      for (const p of parsed.placements) {
        const resolvedId = resolvePartId(p.rawPartName, catalog);
        if (!resolvedId) continue;
        const sceneMatrix = ldrawMatrixToSceneMatrix(p.matrix);
        const origin = new THREE.Vector3(
          sceneMatrix.elements[12],
          sceneMatrix.elements[13],
          sceneMatrix.elements[14]
        );
        unique.add(resolvedId);
        resolved.push({
          resolvedId,
          colorCode: p.colorCode,
          step: p.step,
          sceneMatrix,
          origin,
        });
      }
      return { parsed, resolved, unique };
    };

    let match = cachedLdr ? resolveAssemblyFromText(cachedLdr) : null;

    if ((!match || match.unique.size === 0) && file.name.toLowerCase().endsWith('.io')) {
      onStatus?.('원본 .io에서 표준 모델 추출 중...', 20);
      const candidates = await fetchStudioCandidateLdrTexts(file);
      if (isCancelled?.()) return null;
      for (const cand of candidates) {
        const candMatch = resolveAssemblyFromText(cand.text);
        if (!match || candMatch.unique.size > match.unique.size) {
          match = candMatch;
          if (candMatch.unique.size > 0) break;
        }
      }
    }

    if (!match || match.unique.size === 0) return null;

    const uniqueList = Array.from(match.unique);
    const resolvedPlacements = match.resolved;

    onStatus?.(`부품 ${uniqueList.length}종 로딩 중...`, 28);
    const assetsMap = await loadPartAssetsBatch(
      uniqueList,
      (done, total) => {
        if (isCancelled?.()) return;
        const pct = Math.round(28 + (done / Math.max(1, total)) * 60);
        onStatus?.(`실제 3D 부품 로딩 중 (${done}/${total})`, pct);
      },
      16,
      isCancelled
    );
    if (isCancelled?.()) return null;

    // Filter to loaded parts
    const validPlacements = resolvedPlacements.filter((rp) => assetsMap.has(rp.resolvedId));
    if (validPlacements.length === 0) return null;

    // Compute bounds & centroid
    const assemblyBox = new THREE.Box3();
    for (const rp of validPlacements) {
      assemblyBox.expandByPoint(rp.origin);
    }
    const centroid = assemblyBox.getCenter(new THREE.Vector3());

    // Ensure rich step-by-step animation even for single-step Studio exports
    let effectiveStepCount = match.parsed.stepCount;
    if (effectiveStepCount <= 1 && validPlacements.length >= 4) {
      const SYNTH_STEPS = 8;
      const minY = assemblyBox.min.y;
      const spanY = Math.max(0.001, assemblyBox.max.y - minY);
      for (const rp of validPlacements) {
        const ratio = Math.max(0, Math.min(0.999, (rp.origin.y - minY) / spanY));
        rp.step = Math.min(SYNTH_STEPS, Math.floor(ratio * SYNTH_STEPS) + 1);
      }
      effectiveStepCount = SYNTH_STEPS;
    }

    onStatus?.('3D 뷰어 준비 중...', 92);

    // Offscreen WebGL renderer (preserveDrawingBuffer so ctx.drawImage always reads the fresh frame)
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return null;
    }

    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4f4f5');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 5000);

    // Studio lighting rig
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe4e4e7, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.35);
    keyLight.position.set(60, 100, 70);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xdceaff, 0.55);
    rimLight.position.set(-60, 45, -55);
    scene.add(rimLight);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    const edgesGroup = new THREE.Group();
    modelGroup.add(edgesGroup);

    // Materials & buckets
    const allocatedMaterials = new Map<string, THREE.MeshStandardMaterial>();
    const getMeshMaterial = (colorDef: LdrawColorDef): THREE.MeshStandardMaterial => {
      const key = `${colorDef.code}:${colorDef.value}:${colorDef.finish}:${colorDef.alpha ?? 255}`;
      let mat = allocatedMaterials.get(key);
      if (!mat) {
        mat = createLdrawMaterial(colorDef, false);
        allocatedMaterials.set(key, mat);
      }
      return mat;
    };

    const lineMatLight = new THREE.LineBasicMaterial({
      color: new THREE.Color('#18181b'),
      transparent: true,
      opacity: 0.55,
    });
    const lineMatWireDark = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.85,
    });

    interface MeshBucket {
      geometry: THREE.BufferGeometry;
      material: THREE.MeshStandardMaterial;
      items: Array<{
        step: number;
        matrix: THREE.Matrix4;
        explodeOffset: THREE.Vector3;
      }>;
    }
    const meshBuckets = new Map<string, MeshBucket>();
    const edgeBuckets = new Map<number, number[]>();
    const bomCounts = new Map<string, { partId: string; count: number }>();

    const tmpPos = new THREE.Vector3();
    for (const rp of validPlacements) {
      const asset = assetsMap.get(rp.resolvedId);
      if (!asset) continue;

      const curBom = bomCounts.get(rp.resolvedId);
      if (curBom) curBom.count += 1;
      else bomCounts.set(rp.resolvedId, { partId: rp.resolvedId, count: 1 });

      const explodeDir = tmpPos.copy(rp.origin).sub(centroid).clone();
      const dist = explodeDir.length();
      if (dist < 0.01) explodeDir.set(0, 1, 0);
      else explodeDir.multiplyScalar(0.82);

      asset.primitives.forEach((prim, primIdx) => {
        const colorDef = parseMaterialSpec(prim.materialName, rp.colorCode, colorsMap);
        const worldMat = rp.sceneMatrix.clone().multiply(prim.localMatrix);

        if (prim.kind === 'mesh') {
          const mat = getMeshMaterial(colorDef);
          const bucketKey = `${rp.resolvedId}#${primIdx}#${colorDef.code}`;
          let bucket = meshBuckets.get(bucketKey);
          if (!bucket) {
            bucket = { geometry: prim.geometry, material: mat, items: [] };
            meshBuckets.set(bucketKey, bucket);
          }
          bucket.items.push({
            step: rp.step,
            matrix: worldMat,
            explodeOffset: explodeDir,
          });
        } else {
          let segs = edgeBuckets.get(rp.step);
          if (!segs) {
            segs = [];
            edgeBuckets.set(rp.step, segs);
          }
          const posAttr = prim.geometry.getAttribute('position');
          if (!posAttr) return;
          const indexAttr = prim.geometry.getIndex();
          const vA = new THREE.Vector3();
          if (indexAttr) {
            const arr = indexAttr.array;
            for (let i = 0; i < arr.length; i++) {
              vA.fromBufferAttribute(posAttr, arr[i]).applyMatrix4(worldMat);
              segs.push(vA.x, vA.y, vA.z);
            }
          } else {
            for (let i = 0; i < posAttr.count; i++) {
              vA.fromBufferAttribute(posAttr, i).applyMatrix4(worldMat);
              segs.push(vA.x, vA.y, vA.z);
            }
          }
        }
      });
    }

    const instancedRecords: InstancedMeta[] = [];
    const edgeRecords: EdgeLineRecord[] = [];
    const allocatedEdgeGeos: THREE.BufferGeometry[] = [];

    meshBuckets.forEach((bucket) => {
      bucket.items.sort((a, b) => a.step - b.step);
      const count = bucket.items.length;
      const instMesh = new THREE.InstancedMesh(bucket.geometry, bucket.material, count);
      instMesh.frustumCulled = false;

      const steps = new Int32Array(count);
      const baseMatrices: THREE.Matrix4[] = [];
      const explodeOffsets: THREE.Vector3[] = [];

      for (let i = 0; i < count; i++) {
        const item = bucket.items[i];
        steps[i] = item.step;
        baseMatrices.push(item.matrix);
        explodeOffsets.push(item.explodeOffset);
        instMesh.setMatrixAt(i, item.matrix);
      }
      instMesh.instanceMatrix.needsUpdate = true;

      modelGroup.add(instMesh);
      instancedRecords.push({
        mesh: instMesh,
        steps,
        baseMatrices,
        explodeOffsets,
      });
    });

    edgeBuckets.forEach((segments, step) => {
      if (segments.length < 6) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
      const line = new THREE.LineSegments(geo, lineMatLight);
      line.frustumCulled = false;
      edgesGroup.add(line);
      edgeRecords.push({ line, step });
      allocatedEdgeGeos.push(geo);
    });

    // Center horizontally & sit flush on y = 0
    modelGroup.updateMatrixWorld(true);
    const fullBox = new THREE.Box3().setFromObject(modelGroup);
    if (!fullBox.isEmpty()) {
      const center = fullBox.getCenter(new THREE.Vector3());
      modelGroup.position.set(-center.x, -fullBox.min.y, -center.z);
    }
    modelGroup.updateMatrixWorld(true);
    const finalBox = new THREE.Box3().setFromObject(modelGroup);
    const modelSize = finalBox.isEmpty()
      ? new THREE.Vector3(20, 20, 20)
      : finalBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z, 8);
    const targetY = modelSize.y * 0.45;

    // Subtle monochrome grid floor
    const gridSize = Math.max(60, Math.ceil((maxDim * 2.8) / 20) * 20);
    const gridLight = new THREE.GridHelper(gridSize, 24, 0xd4d4d8, 0xe4e4e7);
    const gridDark = new THREE.GridHelper(gridSize, 24, 0x3f3f46, 0x27272a);
    gridLight.position.y = -0.04;
    gridDark.position.y = -0.04;
    gridDark.visible = false;
    scene.add(gridLight);
    scene.add(gridDark);

    // Top 3 real BOM pills for Scene 4
    const topBom = Array.from(bomCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((entry) => {
        const desc = catalog.descriptions.get(entry.partId);
        const label = desc ? shortenPartName(desc) : 'Part';
        return `${entry.partId} · ${label} ×${entry.count}`;
      });

    let lastMode: 'color' | 'mono' | 'wire' | null = null;
    let lastLightBg: boolean | null = null;
    let lastW = 0;
    let lastH = 0;
    let disposed = false;

    const bgLightColor = new THREE.Color('#f4f4f5');
    const bgDarkColor = new THREE.Color('#09090b');

    const applyMode = (mode: 'color' | 'mono' | 'wire', lightBg: boolean) => {
      if (lastMode !== mode) {
        allocatedMaterials.forEach((mat) => {
          const origHex = mat.userData.__origHex as number | undefined;
          if (origHex === undefined) return;
          if (mode === 'wire') {
            mat.color.setHex(lightBg ? 0xf4f4f5 : 0x09090b);
            mat.wireframe = true;
            mat.transparent = true;
            mat.opacity = 0.08;
          } else if (mode === 'mono') {
            const orig = new THREE.Color(origHex);
            const lum = 0.2126 * orig.r + 0.7152 * orig.g + 0.0722 * orig.b;
            const shade = Math.min(0.92, Math.max(0.08, lum * 0.92 + 0.04));
            mat.color.setRGB(shade, shade, shade);
            mat.wireframe = false;
            mat.transparent = Boolean(mat.userData.__origTransparent);
            mat.opacity = Number(mat.userData.__origOpacity ?? 1);
          } else {
            mat.color.setHex(origHex);
            mat.wireframe = false;
            mat.transparent = Boolean(mat.userData.__origTransparent);
            mat.opacity = Number(mat.userData.__origOpacity ?? 1);
          }
          mat.needsUpdate = true;
        });

        const nextLineMat = mode === 'wire' && !lightBg ? lineMatWireDark : lineMatLight;
        for (const e of edgeRecords) {
          e.line.material = nextLineMat;
        }
        lastMode = mode;
      }

      if (lastLightBg !== lightBg) {
        scene.background = lightBg ? bgLightColor : bgDarkColor;
        gridLight.visible = lightBg;
        gridDark.visible = !lightBg;
        lastLightBg = lightBg;
      }
    };

    // Stash original transparency flags so switching out of wireframe restores cleanly
    allocatedMaterials.forEach((mat) => {
      mat.userData.__origTransparent = mat.transparent;
      mat.userData.__origOpacity = mat.opacity;
    });

    const renderFrame = (opts: PromoThreeRenderOptions): HTMLCanvasElement | null => {
      if (disposed) return null;

      if (opts.width !== lastW || opts.height !== lastH) {
        lastW = opts.width;
        lastH = opts.height;
        renderer.setSize(opts.width, opts.height, false);
        camera.aspect = opts.width / Math.max(1, opts.height);
        camera.updateProjectionMatrix();
      }

      applyMode(opts.mode, opts.lightBg);

      const stepLimit = Math.max(
        1,
        Math.min(effectiveStepCount, Math.ceil(opts.maxStepRatio * effectiveStepCount))
      );
      const explodeVal = Math.max(0, Math.min(1, opts.explode));

      for (const rec of instancedRecords) {
        const visibleCount = upperBound(rec.steps, stepLimit);
        rec.mesh.count = visibleCount;
        for (let i = 0; i < visibleCount; i++) {
          if (explodeVal > 0.001) {
            rec.baseMatrices[i].decompose(_scratchPos, _scratchQuat, _scratchScale);
            _scratchPos.addScaledVector(rec.explodeOffsets[i], explodeVal);
            _scratchMat.compose(_scratchPos, _scratchQuat, _scratchScale);
            rec.mesh.setMatrixAt(i, _scratchMat);
          } else {
            rec.mesh.setMatrixAt(i, rec.baseMatrices[i]);
          }
        }
        rec.mesh.instanceMatrix.needsUpdate = true;
        if (visibleCount === 0) {
          rec.mesh.setMatrixAt(0, _zeroMatrix);
        }
      }

      // Show edges in wire mode always, or when solid/mono is mostly assembled
      const showEdgesNow = opts.mode === 'wire' || explodeVal < 0.06;
      edgesGroup.visible = showEdgesNow;
      if (showEdgesNow) {
        for (const e of edgeRecords) {
          e.line.visible = e.step <= stepLimit;
        }
      }

      // Smooth orbit camera around the real robot
      const aspectBoost = opts.height > opts.width ? 1.38 : 1.0;
      const dist = maxDim * (1.72 + explodeVal * 0.42) * aspectBoost;
      const cp = Math.cos(opts.pitch);
      camera.position.set(
        Math.sin(opts.yaw) * cp * dist,
        targetY + Math.sin(opts.pitch) * dist,
        Math.cos(opts.yaw) * cp * dist
      );
      camera.lookAt(0, targetY, 0);

      renderer.render(scene, camera);
      return canvas;
    };

    const dispose = () => {
      if (disposed) return;
      disposed = true;
      instancedRecords.forEach((rec) => {
        modelGroup.remove(rec.mesh);
        rec.mesh.dispose();
      });
      allocatedEdgeGeos.forEach((g) => g.dispose());
      allocatedMaterials.forEach((m) => m.dispose());
      lineMatLight.dispose();
      lineMatWireDark.dispose();
      envTarget.dispose();
      renderer.dispose();
    };

    onStatus?.('실제 3D 모델 준비 완료', 100);
    return {
      meta: {
        fileName: file.name,
        partCount: validPlacements.length,
        stepCount: effectiveStepCount,
        bomPills: topBom,
      },
      renderFrame,
      dispose,
    };
  } catch (err) {
    console.warn('[PromoThree] Failed to load real Studio model for promo:', err);
    return null;
  }
}
