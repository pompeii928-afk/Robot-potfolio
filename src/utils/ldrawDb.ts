import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const LDRAW_DB_BASE = 'https://ldrawjs.github.io/ldrawjs-db/';
const LDRAW_DB_MIRROR = 'https://raw.githubusercontent.com/ldrawjs/ldrawjs-db/main/';
// 1 LDU = 0.0004 m; multiplying glTF metres by 250 gives 1 LDU = 0.1 scene units (1 stud = 2.0 units)
export const LDU_TO_SCENE = 0.1;
export const GLB_METRES_TO_SCENE = 250;

export interface LdrawColorDef {
  code: number;
  name: string;
  value: string;
  edge: string;
  finish: 'solid' | 'chrome' | 'pearlescent' | 'rubber' | 'metal' | 'material' | string;
  alpha?: number;
  luminance?: number;
}

export interface LdrawCatalog {
  partSet: Set<string>;
  descriptions: Map<string, string>;
  aliases: Record<string, string>;
  libraryUpdate: string;
}

export interface ParsedPlacement {
  partId: string; // normalized lowercase id without .dat
  rawPartName: string;
  colorCode: number;
  step: number;
  // Row-major LDraw 3x4 transform: position (x,y,z) + 3x3 matrix
  matrix: THREE.Matrix4;
}

export interface ParsedAssembly {
  placements: ParsedPlacement[];
  stepCount: number;
  uniquePartIds: string[];
  modelTitle: string;
}

export interface LoadedPartPrimitive {
  kind: 'mesh' | 'line';
  materialName: string;
  geometry: THREE.BufferGeometry;
  localMatrix: THREE.Matrix4;
}

export interface LoadedPartAsset {
  partId: string;
  primitives: LoadedPartPrimitive[];
}

export interface BomEntry {
  partId: string;
  name: string;
  colorCode: number;
  colorName: string;
  colorHex: string;
  count: number;
  thumbnailUrl: string;
}

// ---------------------------------------------------------------------------
// IndexedDB Persistent Cache (instant repeat loads across page refreshes)
// ---------------------------------------------------------------------------
const IDB_NAME = 'kfc_ldraw_db_cache_v1';
const IDB_VERSION = 1;
const STORE_META = 'meta';
const STORE_PARTS = 'parts';
const META_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
          if (!db.objectStoreNames.contains(STORE_PARTS)) db.createObjectStore(STORE_PARTS);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function idbGet<T>(store: string, key: string): Promise<T | undefined> {
  const db = await openCacheDb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbPut(store: string, key: string, value: unknown): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ---------------------------------------------------------------------------
// Colors & Catalog Loaders (session + IndexedDB cached)
// ---------------------------------------------------------------------------
let colorsMapCache: Map<number, LdrawColorDef> | null = null;
let colorsPromise: Promise<Map<number, LdrawColorDef>> | null = null;

export const DEFAULT_COLOR: LdrawColorDef = {
  code: 71,
  name: 'Light Bluish Gray',
  value: '#A0A5A9',
  edge: '#333333',
  finish: 'solid',
};

async function fetchJsonWithMirror<T>(relPath: string): Promise<T | null> {
  const bases = [LDRAW_DB_BASE, LDRAW_DB_MIRROR];
  for (const base of bases) {
    try {
      const res = await fetch(`${base}${relPath}`);
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch {
      // Try next mirror
    }
  }
  return null;
}

export async function loadLdrawColors(): Promise<Map<number, LdrawColorDef>> {
  if (colorsMapCache && colorsMapCache.size > 0) return colorsMapCache;
  if (colorsPromise) return colorsPromise;

  colorsPromise = (async () => {
    const cached = await idbGet<{ savedAt: number; colors: LdrawColorDef[] }>(
      STORE_META,
      'colors_v1'
    );
    let colors: LdrawColorDef[] | null =
      cached &&
      Array.isArray(cached.colors) &&
      cached.colors.length > 0 &&
      Date.now() - cached.savedAt < META_TTL_MS
        ? cached.colors
        : null;

    if (!colors) {
      const data = await fetchJsonWithMirror<{ colors: LdrawColorDef[] }>('colors.json');
      if (data?.colors && data.colors.length > 0) {
        colors = data.colors;
        void idbPut(STORE_META, 'colors_v1', { savedAt: Date.now(), colors });
      }
    }

    const map = new Map<number, LdrawColorDef>();
    for (const c of colors || []) {
      map.set(c.code, c);
    }
    if (map.size > 0) colorsMapCache = map;
    return map;
  })();

  try {
    return await colorsPromise;
  } finally {
    colorsPromise = null;
  }
}

let catalogCache: LdrawCatalog | null = null;
let catalogPromise: Promise<LdrawCatalog> | null = null;

interface RawCatalogJson {
  libraryUpdate?: string;
  parts?: { id: string[]; description: string[] };
  aliases?: Record<string, string>;
}

export async function loadLdrawCatalog(): Promise<LdrawCatalog> {
  if (catalogCache && catalogCache.partSet.size > 0) return catalogCache;
  if (catalogPromise) return catalogPromise;

  catalogPromise = (async () => {
    const cached = await idbGet<{ savedAt: number; raw: RawCatalogJson }>(
      STORE_META,
      'catalog_v1'
    );
    let raw: RawCatalogJson | null =
      cached &&
      cached.raw?.parts?.id &&
      cached.raw.parts.id.length > 0 &&
      Date.now() - cached.savedAt < META_TTL_MS
        ? cached.raw
        : null;

    if (!raw) {
      const fetched = await fetchJsonWithMirror<RawCatalogJson>('catalog.json');
      if (fetched?.parts?.id && fetched.parts.id.length > 0) {
        raw = fetched;
        void idbPut(STORE_META, 'catalog_v1', { savedAt: Date.now(), raw });
      }
    }

    const partSet = new Set<string>();
    const descriptions = new Map<string, string>();
    const ids = raw?.parts?.id || [];
    const descs = raw?.parts?.description || [];
    for (let i = 0; i < ids.length; i++) {
      const id = String(ids[i]).toLowerCase();
      partSet.add(id);
      if (descs[i]) descriptions.set(id, descs[i]);
    }

    const aliases: Record<string, string> = {};
    if (raw?.aliases) {
      for (const [k, v] of Object.entries(raw.aliases)) {
        aliases[k.toLowerCase()] = String(v).toLowerCase();
      }
    }

    const catalog: LdrawCatalog = {
      partSet,
      descriptions,
      aliases,
      libraryUpdate: raw?.libraryUpdate || '',
    };
    if (partSet.size > 0) catalogCache = catalog;
    return catalog;
  })();

  try {
    return await catalogPromise;
  } finally {
    catalogPromise = null;
  }
}

export function normalizePartId(rawName: string): string {
  let s = rawName
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\\/g, '/')
    .toLowerCase();

  // Extract the first .dat/.ldr/.mpd token (even if Studio put spaces/parentheses inside the name)
  const fullPathExt = s.match(/([a-z0-9_./()-]+\.(?:dat|ldr|mpd))/i);
  if (fullPathExt) {
    s = fullPathExt[1];
  } else {
    const extIdx = s.search(/\.(?:dat|ldr|mpd)\b/i);
    if (extIdx > 0) {
      s = s.slice(0, extIdx);
    } else {
      // Otherwise keep only the first whitespace token
      s = s.split(/\s+/)[0] || s;
    }
  }

  return s
    .replace(/^(parts|p|models)\//i, '')
    .replace(/\.(dat|ldr|mpd)$/i, '')
    .replace(/[()]/g, '')
    .trim();
}

function checkCatalogWithAliases(id: string, catalog: LdrawCatalog): string | null {
  let cur = id;
  for (let i = 0; i < 5; i++) {
    if (catalog.partSet.has(cur)) return cur;
    const next = catalog.aliases[cur];
    if (!next || next === cur) break;
    cur = next;
  }
  return null;
}

// Official BrickLink Studio 2.0 / LEGO Set / Education ID mappings to verified ldrawjs-db .glb parts
const STUDIO_ELECTRONIC_ALIASES: Record<string, string> = {
  // SPIKE Prime Large Hub (6-port, yellow bottom) — Studio 2.0 exports 53444 / 53444c01 / 45601 / bb1142c01
  '45601': '45601c01',
  'bb1142': '45601c01',
  'bb1142c01': '45601c01',
  'bb1142c02': '45601c01',
  'bb1142p01': '45601p01',
  'bb1142pb01': '45601p01',
  'bb1142pb02': '45601p02',
  '53444': '45601c01',
  '53444c01': '45601c01',
  '53444c02': '45601c01',
  '53444p01': '45601p01',
  '53444pb01': '45601p01',
  '53444pb02': '45601p02',
  '45601c02': '45601c01',
  '45601pb01': '45601p01',
  '45601pb02': '45601p02',
  '55422': '45610',
  '55422c01': '45610',
  'u9399c01': '45610',
  'u9393c01': '45601c01',
  'u9393c02': '45601c01',
  'u9393p01c01': '45601p01',
  'u9393p02c01': '45601p02',
  // Mindstorms Robot Inventor Large Hub (dark turquoise bottom)
  '67718': '67718c01',
  '67718c02': '67718c01',
  '67718pb01': '67718p01',
  '67703': '67718c01',
  '67703c01': '67718c01',
  '51515hub': '67718c01',
  // SPIKE Essential Small Hub (2-port, yellow bottom)
  '45609': '67351c01',
  '45609c01': '67351c01',
  '67351': '67351c01',
  '67351c02': '67351c01',
  'bb1287': '67351c01',
  'bb1287c01': '67351c01',
  // Technic Control+ / Powered Up Hubs
  '88012': '22127',
  '88012c01': '22127',
  '22127c01': '22127',
  'bb0961': '22127',
  'bb0961c01': '22127',
  'bb0961c02': '22127',
  'bb0891': '22127',
  'bb0891c01': '22127',
  '88009': '28738',
  '88009c01': '28738',
  '28738c01': '28738',
  '19071c01': '19071',
  // EV3 / NXT Intelligent Bricks
  '45500': '95646c01',
  '45500c01': '95646c01',
  'bb0595': '95646c01',
  'bb0595c01': '95646c01',
  '95646c02': '95646c01',
  // SPIKE Prime / Essential / Technic Motors (clean socket variants so cables attach flush to ldraw:511 boots)
  '45602': '54675',
  '45602c01': '54675',
  '54675c02': '54675',
  '88017': '54675',
  '88017c01': '54675',
  '45603': '54696p01',
  '45603c01': '54696p01',
  '54696c01': '54696p01',
  '54696c02': '54696p02',
  '88018': '54696p02',
  '88018c01': '54696p02',
  '45607': '68488',
  '45607c01': '68488',
  '88013': '22169',
  '88013c01': '22169',
  '88014': '22172',
  '88014c01': '22172',
  '45303': '21980',
  '45303c01': '21980',
  // SPIKE Prime Sensors
  '45604': '37316',
  '45604c01': '37316',
  '45605': '37308',
  '45605c01': '37308',
  '45606': '37312',
  '45606c01': '37312',
  // EV3 Motors & Sensors
  '45502': '95658',
  '45502c01': '95658',
  '45503': '99455',
  '45503c01': '99455',
  '45504': '95652',
  '45504c01': '95652',
  '45506': '95650',
  '45506c01': '95650',
  '45507': '95648',
  '45507c01': '95648',
  '45509': '95654',
  '45509c01': '95654',
};

function resolveElectronicFallback(rawName: string, baseOnly: string, catalog: LdrawCatalog): string | null {
  // 1. Direct Studio / BrickLink electronic part mapping
  const direct = STUDIO_ELECTRONIC_ALIASES[baseOnly];
  if (direct) {
    const hit = checkCatalogWithAliases(direct, catalog);
    if (hit) return hit;
    return direct;
  }

  // 2. Strip common trailing suffixes (_0, a, b, pb01, c01) and check alias table again
  const strippedVariants = [
    baseOnly.replace(/^bl_?/i, ''),
    baseOnly.replace(/[_-]\d+$/i, ''),
    baseOnly.replace(/pb\d+$/i, ''),
    baseOnly.replace(/p\d+[a-z0-9]*$/i, ''),
    baseOnly.replace(/c\d+$/i, ''),
    baseOnly.replace(/([a-z])$/i, ''),
  ];
  const digits = baseOnly.match(/^(\d{4,6})/);
  if (digits) strippedVariants.push(digits[1]);

  for (const v of strippedVariants) {
    if (!v) continue;
    const mapped = STUDIO_ELECTRONIC_ALIASES[v];
    if (mapped) {
      const hit = checkCatalogWithAliases(mapped, catalog);
      if (hit) return hit;
      return mapped;
    }
  }

  // 3. Name-based safety net for custom/unofficial Studio hub filenames
  const full = `${rawName} ${baseOnly}`.toLowerCase();
  if (/\b(wheel|rim|tyre|tire|hubcap|steering|portal|axle|pin|connector|gear|turntable)\b/.test(full)) {
    return null;
  }
  if (/(spike.*hub|large.*hub|hub.*large|6.*port.*hub|53444|bb1142|67718|67703|45601|spikehub|robot.*inventor.*hub)/.test(full)) {
    return checkCatalogWithAliases(full.includes('67718') || full.includes('67703') || full.includes('inventor') ? '67718c01' : '45601c01', catalog) || '45601c01';
  }
  if (/(55422|45610|67704)/.test(full)) {
    return checkCatalogWithAliases(full.includes('67704') ? '67704' : '45610', catalog) || '45610';
  }
  if (/(small.*hub|essential.*hub|2.*port.*hub|45609|67351)/.test(full)) {
    return checkCatalogWithAliases('67351c01', catalog) || '67351c01';
  }
  if (/(technic.*hub|control\+.*hub|bb0961|bb0891|88012|22127)/.test(full)) {
    return checkCatalogWithAliases('22127', catalog) || '22127';
  }
  if (/(ev3.*brick|intelligent.*brick|programmable.*brick|95646|45500)/.test(full)) {
    return checkCatalogWithAliases('95646c01', catalog) || '95646c01';
  }
  if (/(powered.*up.*hub|city.*hub|88009|28738)/.test(full)) {
    return checkCatalogWithAliases('28738', catalog) || '28738';
  }
  return null;
}

const CLEAN_PERIPHERAL_SWAP: Record<string, string> = {
  '37308c01': '37308',
  '37316c01': '37316',
  '37312c01': '37312',
  '54675c01': '54675',
  '54696p01c01': '54696p01',
  '54696p02c01': '54696p02',
  '68488c01': '68488',
};

export function resolvePartId(rawName: string, catalog: LdrawCatalog): string | null {
  const normalized = normalizePartId(rawName);
  if (!normalized) return null;

  const baseOnly = normalized.split('/').pop() || normalized;

  // Swap SPIKE motor/sensor coiled-stub variants (c01) for clean single-boot parts
  // so only the authentic flat ribbon cable runs from the sensor boot to the hub port.
  if (CLEAN_PERIPHERAL_SWAP[baseOnly]) {
    const clean = CLEAN_PERIPHERAL_SWAP[baseOnly];
    return checkCatalogWithAliases(clean, catalog) || clean;
  }

  // If catalog failed to load transiently, map known Studio IDs first, otherwise pass through
  if (catalog.partSet.size === 0) {
    if (/\.(ldr|mpd)$/i.test(rawName.trim())) return null;
    if (STUDIO_ELECTRONIC_ALIASES[baseOnly]) return STUDIO_ELECTRONIC_ALIASES[baseOnly];
    return baseOnly;
  }

  // Upgrade bare hub shells without battery (45601/67718/67351) to complete hub+battery assemblies
  if (STUDIO_ELECTRONIC_ALIASES[baseOnly] && /^(45601|bb1142|67718|67351|53444|55422|67703|45609)/.test(baseOnly)) {
    const mapped = STUDIO_ELECTRONIC_ALIASES[baseOnly];
    return checkCatalogWithAliases(mapped, catalog) || mapped;
  }

  // 1. Exact & alias chain lookup
  const exact = checkCatalogWithAliases(normalized, catalog);
  if (exact) return exact;

  // 2. Basename without folder prefix
  const baseHit = checkCatalogWithAliases(baseOnly, catalog);
  if (baseHit) return baseHit;

  // 3. Direct Studio / BrickLink electronic part lookup (before generic suffix stripping turns 53444c01 into nothing)
  const electronicHit = resolveElectronicFallback(rawName, baseOnly, catalog);
  if (electronicHit) return electronicHit;

  // 4. Common Studio 2.0 / BrickLink suffix fallbacks (e.g. 3001_0 -> 3001, 54696pb01 -> 54696p01, 32278a -> 32278)
  const candidates: string[] = [];
  const push = (v: string) => {
    if (v && v !== baseOnly && !candidates.includes(v)) candidates.push(v);
  };
  push(baseOnly.replace(/^bl_?/i, ''));
  push(baseOnly.replace(/pb(\d+)/i, 'p$1'));
  push(baseOnly.replace(/pr(\d+)/i, 'p$1'));
  push(baseOnly.replace(/c\d+$/i, ''));
  push(baseOnly.replace(/p\d+[a-z0-9]*$/i, ''));
  push(baseOnly.replace(/d\d+[a-z0-9]*$/i, ''));
  push(baseOnly.replace(/[a-z]$/i, ''));
  push(baseOnly.replace(/[_-]\d+$/i, ''));

  const digitsPrefix = baseOnly.match(/^(\d{3,6})/);
  if (digitsPrefix) {
    push(digitsPrefix[1]);
    push(`${digitsPrefix[1]}p01`);
    push(`${digitsPrefix[1]}c01`);
  }

  for (const cand of candidates) {
    const hit = checkCatalogWithAliases(cand, catalog);
    if (hit) return hit;
  }

  return null;
}

export function getPartThumbnailUrl(partId: string): string {
  return `${LDRAW_DB_BASE}thumbnails/${encodeURIComponent(partId)}.png`;
}

// ---------------------------------------------------------------------------
// Fast Binary glTF 2.0 (.glb) Part Loader with Concurrency Pool + IndexedDB
// ---------------------------------------------------------------------------
const partAssetCache = new Map<string, LoadedPartAsset | null>();
const gltfLoader = new GLTFLoader();

function parseGlbBuffer(partId: string, buffer: ArrayBuffer): Promise<LoadedPartAsset | null> {
  return new Promise((resolve) => {
    try {
      gltfLoader.parse(
        buffer,
        '',
        (gltf) => {
          const primitives: LoadedPartPrimitive[] = [];
          gltf.scene.updateMatrixWorld(true);
          gltf.scene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            const line = obj as THREE.LineSegments;
            if (!mesh.isMesh && !line.isLineSegments) return;
            const geom = mesh.geometry;
            if (!geom) return;
            const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
            primitives.push({
              kind: mesh.isMesh ? 'mesh' : 'line',
              materialName: mat?.name || (mesh.isMesh ? 'ldraw:16' : 'ldraw:24'),
              geometry: geom,
              localMatrix: obj.matrixWorld.clone(),
            });
          });
          resolve({ partId, primitives });
        },
        () => resolve(null)
      );
    } catch {
      resolve(null);
    }
  });
}

export async function fetchSinglePart(partId: string): Promise<LoadedPartAsset | null> {
  if (partAssetCache.has(partId)) {
    const cached = partAssetCache.get(partId);
    if (cached) return cached;
  }

  let buffer = await idbGet<ArrayBuffer>(STORE_PARTS, partId);
  if (!buffer) {
    try {
      let res = await fetch(`${LDRAW_DB_BASE}parts/${encodeURIComponent(partId)}.glb`);
      if (!res.ok) {
        res = await fetch(`${LDRAW_DB_MIRROR}parts/${encodeURIComponent(partId)}.glb`);
      }
      if (!res.ok) {
        // Only cache definite 404s; don't lock out transient network failures
        if (res.status === 404) {
          partAssetCache.set(partId, null);
        }
        return null;
      }
      buffer = await res.arrayBuffer();
      void idbPut(STORE_PARTS, partId, buffer);
    } catch {
      return null;
    }
  }

  const asset = await parseGlbBuffer(partId, buffer);
  if (asset) partAssetCache.set(partId, asset);
  return asset;
}

export async function loadPartAssetsBatch(
  partIds: string[],
  onProgress?: (loaded: number, total: number) => void,
  concurrency = 16,
  shouldAbort?: () => boolean
): Promise<Map<string, LoadedPartAsset>> {
  const result = new Map<string, LoadedPartAsset>();
  const total = partIds.length;
  let loaded = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < total) {
      if (shouldAbort?.()) return;
      const idx = cursor++;
      const id = partIds[idx];
      const asset = await fetchSinglePart(id);
      if (asset) result.set(id, asset);
      loaded += 1;
      if (onProgress && (loaded === total || loaded % 2 === 0 || total <= 30)) {
        onProgress(loaded, total);
      }
    }
  };

  const workerCount = Math.min(concurrency, Math.max(1, total));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return result;
}

// ---------------------------------------------------------------------------
// MPD / LDR Assembly Parser (supports BrickLink Studio 2.0 submodels & 0 STEP)
// ---------------------------------------------------------------------------
function parseColorCode(raw: string): number {
  const trimmed = raw.trim();
  if (/^0x2[0-9a-f]{6}$/i.test(trimmed)) {
    return parseInt(trimmed, 16);
  }
  const n = Number(trimmed);
  return Number.isNaN(n) ? 16 : n;
}

export function resolveColorDef(
  colorCode: number,
  colorsMap: Map<number, LdrawColorDef>
): LdrawColorDef {
  // LDraw direct RGB color: 0x2RRGGBB
  if (colorCode >= 0x2000000 && colorCode <= 0x2ffffff) {
    const hex = `#${(colorCode & 0xffffff).toString(16).padStart(6, '0')}`;
    return {
      code: colorCode,
      name: hex.toUpperCase(),
      value: hex,
      edge: '#333333',
      finish: 'solid',
    };
  }
  return colorsMap.get(colorCode) || DEFAULT_COLOR;
}

interface SubfileLine {
  colorCode: number;
  matrix: THREE.Matrix4;
  fileName: string;
  step: number;
}

interface ParsedSubmodel {
  name: string;
  lines: SubfileLine[];
  stepCount: number;
}

export function parseLdrAssembly(rawText: string): ParsedAssembly {
  const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = text.split('\n');

  const submodels = new Map<string, ParsedSubmodel>();
  let rootName = '';
  let current: ParsedSubmodel | null = null;
  let modelTitle = '';

  const ensureCurrent = (name: string) => {
    const key = name.trim().toLowerCase().replace(/\\/g, '/');
    const model: ParsedSubmodel = { name: name.trim(), lines: [], stepCount: 1 };
    submodels.set(key, model);
    if (!rootName) rootName = key;
    current = model;
  };

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('0 ')) {
      const upper = line.slice(2).trim();
      const upperHead = upper.toUpperCase();
      if (upperHead.startsWith('FILE ')) {
        ensureCurrent(upper.slice(5));
        continue;
      }
      if (upperHead === 'NOFILE') {
        current = null;
        continue;
      }
      if (upperHead === 'STEP') {
        if (!current) ensureCurrent('__root__.ldr');
        // Increment step only if at least one part was placed in the current step
        if (current!.lines.length > 0) {
          const lastStep = current!.lines[current!.lines.length - 1].step;
          if (lastStep === current!.stepCount) {
            current!.stepCount += 1;
          }
        }
        continue;
      }
      if (!modelTitle && upperHead.startsWith('NAME:')) {
        modelTitle = upper.slice(5).trim();
      }
      continue;
    }

    if (line.startsWith('1 ')) {
      if (!current) ensureCurrent('__root__.ldr');
      const tokens = line.split(/\s+/);
      if (tokens.length < 15) continue;

      const colorCode = parseColorCode(tokens[1]);
      const x = Number(tokens[2]);
      const y = Number(tokens[3]);
      const z = Number(tokens[4]);
      const a = Number(tokens[5]);
      const b = Number(tokens[6]);
      const c = Number(tokens[7]);
      const d = Number(tokens[8]);
      const e = Number(tokens[9]);
      const f = Number(tokens[10]);
      const g = Number(tokens[11]);
      const h = Number(tokens[12]);
      const i = Number(tokens[13]);

      if ([x, y, z, a, b, c, d, e, f, g, h, i].some((n) => Number.isNaN(n))) continue;

      const fileName = tokens.slice(14).join(' ').trim();
      const m = new THREE.Matrix4().set(
        a, b, c, x,
        d, e, f, y,
        g, h, i, z,
        0, 0, 0, 1
      );

      current!.lines.push({
        colorCode,
        matrix: m,
        fileName,
        step: current!.stepCount,
      });
    }
  }

  if (!rootName) {
    return { placements: [], stepCount: 0, uniquePartIds: [], modelTitle };
  }

  const root = submodels.get(rootName)!;
  const placements: ParsedPlacement[] = [];
  const uniqueSet = new Set<string>();
  const visiting = new Set<string>();
  let maxStep = 1;

  const findSubmodel = (rawRef: string): ParsedSubmodel | undefined => {
    const clean = rawRef.trim().replace(/^["']+|["']+$/g, '').toLowerCase().replace(/\\/g, '/');
    const base = clean.split('/').pop() || clean;
    const stripped = base.replace(/\.(ldr|mpd|dat)$/i, '');
    const direct = submodels.get(clean) || submodels.get(base);
    if (direct) return direct;
    for (const [k, v] of submodels.entries()) {
      const kb = k.split('/').pop() || k;
      if (kb.replace(/\.(ldr|mpd|dat)$/i, '') === stripped) {
        return v;
      }
    }
    return undefined;
  };

  const walk = (
    model: ParsedSubmodel,
    parentMatrix: THREE.Matrix4,
    parentColor: number,
    inheritedStep: number | null,
    depth: number
  ) => {
    if (depth > 24) return;
    const key = model.name.trim().toLowerCase().replace(/\\/g, '/');
    if (visiting.has(key)) return;
    visiting.add(key);

    for (const ref of model.lines) {
      const resolvedColor = ref.colorCode === 16 ? parentColor : ref.colorCode;
      const worldMat = parentMatrix.clone().multiply(ref.matrix);
      const step = inheritedStep !== null ? inheritedStep : ref.step;

      const sub = findSubmodel(ref.fileName);

      if (sub && sub.lines.length > 0) {
        walk(sub, worldMat, resolvedColor, step, depth + 1);
      } else {
        const partId = normalizePartId(ref.fileName);
        if (!partId) continue;
        if (step > maxStep) maxStep = step;
        uniqueSet.add(partId);
        placements.push({
          partId,
          rawPartName: ref.fileName,
          colorCode: resolvedColor === 16 ? 71 : resolvedColor,
          step,
          matrix: worldMat,
        });
      }
    }

    visiting.delete(key);
  };

  walk(root, new THREE.Matrix4(), 71, null, 0);

  // Fallback: if the first 0 FILE block held no direct parts (e.g. Studio header block),
  // pick the submodel with the most lines and walk from there.
  if (placements.length === 0 && submodels.size > 1) {
    let richest = root;
    submodels.forEach((m) => {
      if (m.lines.length > richest.lines.length) richest = m;
    });
    if (richest !== root) {
      walk(richest, new THREE.Matrix4(), 71, null, 0);
    }
  }

  return {
    placements,
    stepCount: maxStep,
    uniquePartIds: Array.from(uniqueSet),
    modelTitle,
  };
}

// ---------------------------------------------------------------------------
// Coordinate Conversion: LDraw (LDU, -Y up) -> Viewer Scene (+Y up, 0.1x LDU)
// Exact formula from ldrawjs-db: pos = 0.1 * (x, -y, -z), rot = C * M * C,
// then uniform scale by GLB_METRES_TO_SCENE (250) to cancel glTF meter baking.
// ---------------------------------------------------------------------------
const _cMat = new THREE.Matrix4().set(
  1, 0, 0, 0,
  0, -1, 0, 0,
  0, 0, -1, 0,
  0, 0, 0, 1
);
const _scaleMat = new THREE.Matrix4().makeScale(
  GLB_METRES_TO_SCENE,
  GLB_METRES_TO_SCENE,
  GLB_METRES_TO_SCENE
);

export function ldrawMatrixToSceneMatrix(ldrawMat: THREE.Matrix4): THREE.Matrix4 {
  const e = ldrawMat.elements; // column-major
  // First convert rotation + translation using C * M * C
  const converted = _cMat.clone().multiply(ldrawMat).multiply(_cMat);
  const ce = converted.elements;
  // Scale translation from LDU to scene units (LDU_TO_SCENE = 0.1)
  ce[12] *= LDU_TO_SCENE;
  ce[13] *= LDU_TO_SCENE;
  ce[14] *= LDU_TO_SCENE;
  // Keep unused lint silence cleanly
  void e;
  // Post-multiply by GLB_METRES_TO_SCENE so glTF node.scale (0.0004/128) becomes 0.1/128
  return converted.multiply(_scaleMat);
}

// ---------------------------------------------------------------------------
// PBR Material Factory matching BrickLink Studio 2.0 ABS finishes
// ---------------------------------------------------------------------------
export function createLdrawMaterial(
  colorDef: LdrawColorDef,
  monochrome: boolean
): THREE.MeshStandardMaterial {
  const origColor = new THREE.Color(colorDef.value || '#A0A5A9');
  const displayColor = origColor.clone();
  if (monochrome) {
    const lum = 0.2126 * origColor.r + 0.7152 * origColor.g + 0.0722 * origColor.b;
    const shade = Math.min(0.92, Math.max(0.08, lum * 0.92 + 0.04));
    displayColor.setRGB(shade, shade, shade);
  }

  let roughness = 0.26;
  let metalness = 0.03;
  switch (colorDef.finish) {
    case 'rubber':
      roughness = 0.84;
      metalness = 0.0;
      break;
    case 'chrome':
      roughness = 0.14;
      metalness = 0.92;
      break;
    case 'metal':
      roughness = 0.28;
      metalness = 0.84;
      break;
    case 'pearlescent':
      roughness = 0.24;
      metalness = 0.36;
      break;
    default:
      roughness = 0.25;
      metalness = 0.03;
  }

  const isTransparent = colorDef.alpha !== undefined && colorDef.alpha < 250;
  const opacity = isTransparent ? Math.max(0.22, (colorDef.alpha ?? 128) / 255) : 1;

  const mat = new THREE.MeshStandardMaterial({
    color: displayColor,
    roughness,
    metalness,
    transparent: isTransparent,
    opacity,
    depthWrite: !isTransparent,
    envMapIntensity: colorDef.finish === 'chrome' || colorDef.finish === 'metal' ? 1.15 : 0.75,
  });

  if (colorDef.luminance && colorDef.luminance > 0) {
    mat.emissive = displayColor.clone();
    mat.emissiveIntensity = Math.min(0.8, colorDef.luminance / 255);
  }

  // Note: ldrawjs-db duplicates uncertified double-sided faces so FrontSide is accurate and faster
  mat.side = THREE.FrontSide;
  mat.userData.__origHex = origColor.getHex();
  mat.userData.__colorDef = colorDef;
  return mat;
}
