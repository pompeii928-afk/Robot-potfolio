import { Language } from '../context/ThemeContext';
import { PROMO_TRANSLATIONS } from './promoTranslations';
import { PromoThreeModel } from './promoThreeRenderer';
import { samplePromoAudioMotion } from './promoBeatData';

export const PROMO_DURATION_SEC = 28.5;

export type PromoAspect = '16:9' | '9:16';

export interface PromoSceneMeta {
  index: number;
  label: string;
  start: number;
  end: number;
}

export const PROMO_SCENES: PromoSceneMeta[] = [
  { index: 0, label: 'INTRO', start: 0, end: 4.0 },
  { index: 1, label: 'ENGINE', start: 4.0, end: 9.0 },
  { index: 2, label: '3D VIEWER', start: 9.0, end: 16.0 },
  { index: 3, label: 'FEATURES', start: 16.0, end: 20.5 },
  { index: 4, label: 'PORTFOLIO', start: 20.5, end: 24.5 },
  { index: 5, label: 'OUTRO', start: 24.5, end: PROMO_DURATION_SEC },
];

export interface PromoCardAsset {
  img: HTMLImageElement | null;
  label: string;
}

export interface PromoAssets {
  logoImg: HTMLImageElement | null;
  cards: PromoCardAsset[];
  studioPreviewImg: HTMLImageElement | null;
  threeModel: PromoThreeModel | null;
  studioFileName: string;
  studioLoadingLabel?: string;
}

// ---------------------------------------------------------------------------
// Easing helpers
// ---------------------------------------------------------------------------
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const seg = (t: number, start: number, end: number) => clamp01((t - start) / Math.max(0.0001, end - start));
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const easeOutExpo = (x: number) => (x === 1 ? 1 : 1 - Math.pow(2, -10 * x));
const easeInOutCubic = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------------------------------------------------------------------
// Lightweight 3D Software Renderer for crisp LEGO Technic WRO Robot showcase
// (Runs on the exact same 2D Canvas so MediaRecorder captures 100% cleanly)
// ---------------------------------------------------------------------------
interface BrickPart {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  mono: string;
  step: number;
  studs?: boolean;
  label?: string;
  explodeX: number;
  explodeY: number;
  explodeZ: number;
}

const ROBOT_PARTS: BrickPart[] = [
  // Step 1: Lower Chassis Frame (dark grey Technic beams)
  { x: 0, y: 0.4, z: 0, w: 6.4, h: 0.7, d: 5.2, color: '#27272a', mono: '#27272a', step: 1, explodeX: 0, explodeY: -1.6, explodeZ: 0 },
  { x: -3.4, y: 0.4, z: 0, w: 0.6, h: 0.8, d: 6.2, color: '#52525b', mono: '#52525b', step: 1, explodeX: -2.2, explodeY: -0.6, explodeZ: 0 },
  { x: 3.4, y: 0.4, z: 0, w: 0.6, h: 0.8, d: 6.2, color: '#52525b', mono: '#52525b', step: 1, explodeX: 2.2, explodeY: -0.6, explodeZ: 0 },
  { x: 0, y: 0.4, z: 2.8, w: 6.2, h: 0.6, d: 0.6, color: '#e4e4e7', mono: '#e4e4e7', step: 1, explodeX: 0, explodeY: -0.5, explodeZ: 2.2 },
  { x: 0, y: 0.4, z: -2.8, w: 6.2, h: 0.6, d: 0.6, color: '#e4e4e7', mono: '#e4e4e7', step: 1, explodeX: 0, explodeY: -0.5, explodeZ: -2.2 },

  // Step 2: Drive Wheels & Tires (4x)
  { x: -4.25, y: 0.25, z: 1.85, w: 1.0, h: 2.5, d: 2.5, color: '#18181b', mono: '#18181b', step: 2, explodeX: -3.6, explodeY: -0.2, explodeZ: 1.4 },
  { x: 4.25, y: 0.25, z: 1.85, w: 1.0, h: 2.5, d: 2.5, color: '#18181b', mono: '#18181b', step: 2, explodeX: 3.6, explodeY: -0.2, explodeZ: 1.4 },
  { x: -4.25, y: 0.25, z: -1.85, w: 1.0, h: 2.5, d: 2.5, color: '#18181b', mono: '#18181b', step: 2, explodeX: -3.6, explodeY: -0.2, explodeZ: -1.4 },
  { x: 4.25, y: 0.25, z: -1.85, w: 1.0, h: 2.5, d: 2.5, color: '#18181b', mono: '#18181b', step: 2, explodeX: 3.6, explodeY: -0.2, explodeZ: -1.4 },
  // Wheel Hubs (SPIKE Turquoise)
  { x: -4.8, y: 0.25, z: 1.85, w: 0.2, h: 1.35, d: 1.35, color: '#06b6d4', mono: '#d4d4d8', step: 2, explodeX: -4.6, explodeY: -0.2, explodeZ: 1.4 },
  { x: 4.8, y: 0.25, z: 1.85, w: 0.2, h: 1.35, d: 1.35, color: '#06b6d4', mono: '#d4d4d8', step: 2, explodeX: 4.6, explodeY: -0.2, explodeZ: 1.4 },
  { x: -4.8, y: 0.25, z: -1.85, w: 0.2, h: 1.35, d: 1.35, color: '#06b6d4', mono: '#d4d4d8', step: 2, explodeX: -4.6, explodeY: -0.2, explodeZ: -1.4 },
  { x: 4.8, y: 0.25, z: -1.85, w: 0.2, h: 1.35, d: 1.35, color: '#06b6d4', mono: '#d4d4d8', step: 2, explodeX: 4.6, explodeY: -0.2, explodeZ: -1.4 },

  // Step 3: Side Angular Motors (SPIKE Turquoise & White)
  { x: -2.0, y: 1.35, z: -0.4, w: 1.9, h: 1.3, d: 2.8, color: '#0891b2', mono: '#a1a1aa', step: 3, explodeX: -2.6, explodeY: 1.0, explodeZ: -0.8 },
  { x: 2.0, y: 1.35, z: -0.4, w: 1.9, h: 1.3, d: 2.8, color: '#0891b2', mono: '#a1a1aa', step: 3, explodeX: 2.6, explodeY: 1.0, explodeZ: -0.8 },

  // Step 4: Dual Front Color Sensors
  { x: -1.5, y: 0.35, z: 3.65, w: 1.1, h: 1.0, d: 1.1, color: '#18181b', mono: '#18181b', step: 4, explodeX: -1.4, explodeY: -0.3, explodeZ: 3.8 },
  { x: 1.5, y: 0.35, z: 3.65, w: 1.1, h: 1.0, d: 1.1, color: '#18181b', mono: '#18181b', step: 4, explodeX: 1.4, explodeY: -0.3, explodeZ: 3.8 },
  { x: -1.5, y: 0.35, z: 4.25, w: 0.65, h: 0.45, d: 0.16, color: '#facc15', mono: '#e4e4e7', step: 4, explodeX: -1.4, explodeY: -0.3, explodeZ: 4.8 },
  { x: 1.5, y: 0.35, z: 4.25, w: 0.65, h: 0.45, d: 0.16, color: '#facc15', mono: '#e4e4e7', step: 4, explodeX: 1.4, explodeY: -0.3, explodeZ: 4.8 },

  // Step 5: Main SPIKE Prime Hub Core
  { x: 0, y: 2.45, z: -0.3, w: 4.2, h: 1.25, d: 5.0, color: '#069d9f', mono: '#71717a', step: 5, explodeX: 0, explodeY: 2.4, explodeZ: -0.2 },
  { x: 0, y: 3.45, z: -0.3, w: 4.2, h: 0.9, d: 5.0, color: '#fafafa', mono: '#f4f4f5', step: 5, studs: true, explodeX: 0, explodeY: 3.9, explodeZ: -0.2 },
  // LED Matrix bezel
  { x: 0, y: 3.94, z: -0.3, w: 2.0, h: 0.08, d: 2.0, color: '#18181b', mono: '#18181b', step: 5, explodeX: 0, explodeY: 5.0, explodeZ: -0.2 },

  // Step 6: Rear Structural Tower & Roll Cage
  { x: -2.4, y: 2.9, z: -2.85, w: 0.6, h: 3.8, d: 0.6, color: '#d4d4d8', mono: '#d4d4d8', step: 6, explodeX: -2.6, explodeY: 2.6, explodeZ: -2.8 },
  { x: 2.4, y: 2.9, z: -2.85, w: 0.6, h: 3.8, d: 0.6, color: '#d4d4d8', mono: '#d4d4d8', step: 6, explodeX: 2.6, explodeY: 2.6, explodeZ: -2.8 },
  { x: 0, y: 4.8, z: -2.85, w: 5.4, h: 0.6, d: 0.6, color: '#facc15', mono: '#52525b', step: 6, studs: true, explodeX: 0, explodeY: 4.8, explodeZ: -3.2 },

  // Step 7: Front Manipulator Fork Arms
  { x: -2.35, y: 1.45, z: 3.7, w: 0.48, h: 0.52, d: 3.2, color: '#ef4444', mono: '#3f3f46', step: 7, explodeX: -2.6, explodeY: 1.5, explodeZ: 3.8 },
  { x: 2.35, y: 1.45, z: 3.7, w: 0.48, h: 0.52, d: 3.2, color: '#ef4444', mono: '#3f3f46', step: 7, explodeX: 2.6, explodeY: 1.5, explodeZ: 3.8 },

  // Step 8: Top Ultrasonic / LiDAR Distance Sensor
  { x: 0, y: 4.65, z: 1.65, w: 2.6, h: 1.1, d: 1.5, color: '#27272a', mono: '#27272a', step: 8, explodeX: 0, explodeY: 6.2, explodeZ: 2.0 },
  { x: -0.75, y: 4.65, z: 2.44, w: 0.72, h: 0.72, d: 0.14, color: '#e4e4e7', mono: '#e4e4e7', step: 8, explodeX: -0.9, explodeY: 6.2, explodeZ: 3.0 },
  { x: 0.75, y: 4.65, z: 2.44, w: 0.72, h: 0.72, d: 0.14, color: '#e4e4e7', mono: '#e4e4e7', step: 8, explodeX: 0.9, explodeY: 6.2, explodeZ: 3.0 },
];

type Vec3 = [number, number, number];

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

function drawRobot3D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  yaw: number,
  pitch: number,
  maxStep: number,
  explode: number,
  mode: 'color' | 'mono' | 'wire',
  showEdges: boolean,
  stepDropT: number,
  lightBg: boolean
) {
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const project = (x: number, y: number, z: number): [number, number, number] => {
    const rx = x * cyaw - z * syaw;
    const rz = x * syaw + z * cyaw;
    const ry = y * cp - rz * sp;
    const depth = y * sp + rz * cp;
    const fov = 26;
    const p = fov / Math.max(6, fov - depth);
    return [cx + rx * scale * p, cy - (ry - 1.6) * scale * p, depth];
  };

  // Floor perspective grid
  ctx.save();
  ctx.strokeStyle = lightBg ? 'rgba(24,24,27,0.12)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  for (let i = -7; i <= 7; i++) {
    const a = project(i * 1.4, -1.0, -9.8);
    const b = project(i * 1.4, -1.0, 9.8);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();

    const c = project(-9.8, -1.0, i * 1.4);
    const d = project(9.8, -1.0, i * 1.4);
    ctx.beginPath();
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.stroke();
  }
  ctx.restore();

  // Contact shadow disc
  const shadowP = project(0, -0.98, 0);
  const grad = ctx.createRadialGradient(
    shadowP[0],
    shadowP[1],
    scale * 0.6,
    shadowP[0],
    shadowP[1],
    scale * 6.2
  );
  grad.addColorStop(0, lightBg ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(shadowP[0], shadowP[1], scale * 6.0, scale * 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const faces: Array<{
    pts: Array<[number, number]>;
    depth: number;
    fill: string;
    stroke: string;
    alpha: number;
  }> = [];

  const lightDir: Vec3 = [0.55, 0.78, 0.42];
  const lLen = Math.hypot(...lightDir);
  lightDir[0] /= lLen;
  lightDir[1] /= lLen;
  lightDir[2] /= lLen;

  const faceDefs: Array<{ idx: [number, number, number, number]; n: Vec3 }> = [
    { idx: [0, 1, 2, 3], n: [0, 0, -1] }, // back
    { idx: [4, 5, 6, 7], n: [0, 0, 1] },  // front
    { idx: [0, 4, 7, 3], n: [-1, 0, 0] }, // left
    { idx: [1, 5, 6, 2], n: [1, 0, 0] },  // right
    { idx: [3, 2, 6, 7], n: [0, 1, 0] },  // top
    { idx: [0, 1, 5, 4], n: [0, -1, 0] }, // bottom
  ];

  const baseFloat = Math.floor(maxStep);

  for (const part of ROBOT_PARTS) {
    if (part.step > Math.ceil(maxStep)) continue;
    let alpha = 1;
    let dropY = 0;
    if (part.step > baseFloat) {
      const localP = easeOutCubic(clamp01(maxStep - baseFloat));
      alpha = localP;
      dropY = (1 - localP) * 3.8;
    } else if (stepDropT > 0 && part.step === baseFloat) {
      dropY = 0;
    }

    const px = part.x + part.explodeX * explode;
    const py = part.y + part.explodeY * explode + dropY;
    const pz = part.z + part.explodeZ * explode;
    const hw = part.w / 2;
    const hh = part.h / 2;
    const hd = part.d / 2;

    // Leader line when exploded
    if (explode > 0.08 && mode !== 'wire') {
      const originPt = project(part.x, part.y, part.z);
      const currPt = project(px, py, pz);
      ctx.save();
      ctx.strokeStyle = lightBg
        ? `rgba(24,24,27,${0.22 * explode})`
        : `rgba(255,255,255,${0.25 * explode})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(originPt[0], originPt[1]);
      ctx.lineTo(currPt[0], currPt[1]);
      ctx.stroke();
      ctx.restore();
    }

    const corners: Vec3[] = [
      [px - hw, py - hh, pz - hd],
      [px + hw, py - hh, pz - hd],
      [px + hw, py + hh, pz - hd],
      [px - hw, py + hh, pz - hd],
      [px - hw, py - hh, pz + hd],
      [px + hw, py - hh, pz + hd],
      [px + hw, py + hh, pz + hd],
      [px - hw, py + hh, pz + hd],
    ];
    const proj = corners.map(([x, y, z]) => project(x, y, z));
    const baseHex = mode === 'color' ? part.color : part.mono;

    for (const fd of faceDefs) {
      // Rotate normal for directional diffuse lighting + backface culling
      const [nx, ny, nz] = fd.n;
      const rnx = nx * cyaw - nz * syaw;
      const rnz = nx * syaw + nz * cyaw;
      const rny = ny * cp - rnz * sp;
      const rdepth = ny * sp + rnz * cp;
      if (mode !== 'wire' && rdepth < -0.05) continue;

      const dot = Math.max(0, rnx * lightDir[0] + rny * lightDir[1] + rdepth * lightDir[2]);
      const shade = 0.56 + dot * 0.52;
      const avgDepth =
        (proj[fd.idx[0]][2] +
          proj[fd.idx[1]][2] +
          proj[fd.idx[2]][2] +
          proj[fd.idx[3]][2]) /
        4;

      faces.push({
        pts: fd.idx.map((i) => [proj[i][0], proj[i][1]]),
        depth: avgDepth,
        fill: mode === 'wire' ? 'rgba(0,0,0,0)' : shadeHex(baseHex, shade),
        stroke:
          mode === 'wire'
            ? lightBg
              ? 'rgba(0,0,0,0.85)'
              : 'rgba(255,255,255,0.88)'
            : showEdges
              ? baseHex === '#18181b' || baseHex === '#27272a'
                ? 'rgba(161,161,170,0.55)'
                : 'rgba(24,24,27,0.48)'
              : shadeHex(baseHex, shade),
        alpha,
      });
    }
  }

  // Painter's algorithm back-to-front
  faces.sort((a, b) => a.depth - b.depth);
  ctx.lineJoin = 'round';
  for (const f of faces) {
    ctx.save();
    ctx.globalAlpha = f.alpha;
    ctx.beginPath();
    ctx.moveTo(f.pts[0][0], f.pts[0][1]);
    ctx.lineTo(f.pts[1][0], f.pts[1][1]);
    ctx.lineTo(f.pts[2][0], f.pts[2][1]);
    ctx.lineTo(f.pts[3][0], f.pts[3][1]);
    ctx.closePath();
    if (mode !== 'wire') {
      ctx.fillStyle = f.fill;
      ctx.fill();
    }
    ctx.strokeStyle = f.stroke;
    ctx.lineWidth = mode === 'wire' ? 1.25 : showEdges ? 1.0 : 0.4;
    ctx.stroke();
    ctx.restore();
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBrandLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  img: HTMLImageElement | null,
  inverted: boolean
) {
  const r = size * 0.22;
  ctx.save();
  drawRoundedRect(ctx, cx - size / 2, cy - size / 2, size, size, r);
  // The official logo PNG is white with an orange accent diamond, so always render it
  // on a dark #1a1a18 rounded square (matching /public/favicon.svg).
  ctx.fillStyle = '#1a1a18';
  ctx.fill();
  ctx.strokeStyle = inverted ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.22)';
  ctx.lineWidth = Math.max(1.5, size * 0.015);
  ctx.stroke();

  if (img && img.complete && img.naturalWidth > 0) {
    // Preserve natural aspect ratio (503 x 383) with clean padding (object-contain)
    const maxW = size * 0.78;
    const maxH = size * 0.78;
    const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    let dw = maxW;
    let dh = dw / natRatio;
    if (dh > maxH) {
      dh = maxH;
      dw = dh * natRatio;
    }
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = size * 0.08;
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.24, cy + size * 0.22);
    ctx.quadraticCurveTo(cx, cy - size * 0.04, cx + size * 0.24, cy - size * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHairlineGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dark: boolean,
  alpha = 0.08
) {
  ctx.save();
  ctx.strokeStyle = dark ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
  ctx.lineWidth = 1;
  const step = Math.round(Math.min(w, h) / 10);
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  const br = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (ir > br) {
    sw = img.naturalHeight * br;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / br;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// ---------------------------------------------------------------------------
// Main Frame Renderer (6 choreographed keynote scenes)
// ---------------------------------------------------------------------------
function drawFitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  weight: number,
  baseSize: number,
  fontFamily: string
) {
  let size = Math.max(12, Math.round(baseSize));
  ctx.font = `${weight} ${size}px ${fontFamily}`;
  const measured = ctx.measureText(text).width;
  if (measured > maxWidth && measured > 0) {
    size = Math.max(12, Math.floor((size * maxWidth) / measured));
    ctx.font = `${weight} ${size}px ${fontFamily}`;
  }
  ctx.fillText(text, x, y);
}

export function renderPromoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tRaw: number,
  assets: PromoAssets,
  lang: Language = 'en'
) {
  const copy = PROMO_TRANSLATIONS[lang] || PROMO_TRANSLATIONS.en;
  const t = Math.max(0, Math.min(PROMO_DURATION_SEC, tRaw));
  const portrait = h > w;
  const unit = Math.min(w, h);
  const fontDisplay = '"Outfit", "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
  const fontMono = '"JetBrains Mono", monospace';

  // Real 30fps bass energy envelope from /audio/intro_phonk.mp3 (subtle pulse, zero frame shake)
  const beat = samplePromoAudioMotion(t);
  const dropActive = t >= 9.0 && t < 26.2;
  const zoomPulse = 1 + beat.hit * (dropActive ? 0.008 : 0.003);

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoomPulse, zoomPulse);
  ctx.translate(-w / 2, -h / 2);

  // SCENE 1 — HOOK (0.0 – 4.0s)
  if (t < 4.0) {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);
    drawHairlineGrid(ctx, w, h, true, 0.065 * easeOutCubic(seg(t, 0, 1.2)));

    // Expanding hairline frame
    const frameP = easeOutExpo(seg(t, 0.1, 1.1));
    const padX = lerp(w * 0.25, w * 0.055, frameP);
    const padY = lerp(h * 0.25, h * 0.065, frameP);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padX, padY, w - padX * 2, h - padY * 2);

    // Logo reveal
    const logoP = easeOutBack(seg(t, 0.25, 1.0));
    const logoSize = unit * 0.16 * logoP;
    const logoY = portrait ? h * 0.34 : h * 0.34;
    if (logoSize > 2) {
      drawBrandLogo(ctx, w / 2, logoY, logoSize, assets.logoImg, true);
    }

    // Main title
    const titleP = easeOutExpo(seg(t, 0.85, 1.7));
    ctx.save();
    ctx.globalAlpha = titleP;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    drawFitText(
      ctx,
      copy.scene1.line1,
      w / 2,
      (portrait ? h * 0.49 : h * 0.56) + (1 - titleP) * 28,
      w * 0.86,
      900,
      unit * (portrait ? 0.088 : 0.092),
      fontDisplay
    );
    ctx.restore();

    const title2P = easeOutExpo(seg(t, 1.25, 2.05));
    ctx.save();
    ctx.globalAlpha = title2P;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    drawFitText(
      ctx,
      copy.scene1.line2,
      w / 2,
      (portrait ? h * 0.57 : h * 0.69) + (1 - title2P) * 28,
      w * 0.86,
      900,
      unit * (portrait ? 0.088 : 0.092),
      fontDisplay
    );
    ctx.restore();

    // Kicker
    const kickP = easeOutCubic(seg(t, 1.7, 2.4));
    ctx.save();
    ctx.globalAlpha = kickP;
    ctx.fillStyle = '#a1a1aa';
    ctx.textAlign = 'center';
    drawFitText(
      ctx,
      copy.scene1.kicker,
      w / 2,
      h * (portrait ? 0.68 : 0.83),
      w * 0.86,
      600,
      unit * 0.028,
      fontMono
    );
    ctx.restore();

    // White wipe out into Scene 2
    const outP = easeInOutCubic(seg(t, 3.65, 4.0));
    if (outP > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h * outP);
    }
  }

  // SCENE 2 — ENGINE BREAKTHROUGH (4.0 – 9.0s)
  else if (t < 9.0) {
    const local = t - 4.0;
    if (local < 2.0) {
      // Problem beats struck through
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      drawHairlineGrid(ctx, w, h, false, 0.045);

      const problems = copy.scene2.problems;
      ctx.textAlign = 'center';
      problems.forEach((label, i) => {
        const appear = easeOutExpo(seg(local, i * 0.25, i * 0.25 + 0.45));
        const strike = easeOutCubic(seg(local, 0.65 + i * 0.22, 1.05 + i * 0.22));
        const y = h * (0.34 + i * 0.16);
        const fs = Math.round(unit * (portrait ? 0.082 : 0.078));
        ctx.save();
        ctx.globalAlpha = appear;
        ctx.fillStyle = strike > 0.5 ? '#a1a1aa' : '#09090b';
        drawFitText(ctx, label, w / 2, y + (1 - appear) * 20, w * 0.84, 800, fs, fontDisplay);

        if (strike > 0) {
          const tw = ctx.measureText(label).width + 24;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = Math.max(4, unit * 0.01);
          ctx.beginPath();
          ctx.moveTo(w / 2 - tw / 2, y);
          ctx.lineTo(w / 2 - tw / 2 + tw * strike, y);
          ctx.stroke();
        }
        ctx.restore();
      });

      const flash = seg(local, 1.82, 2.0);
      if (flash > 0) {
        ctx.fillStyle = `rgba(9,9,11,${flash})`;
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      // Breakthrough: 23,894+ pre-compiled .glb parts
      const b = local - 2.0; // 0..3.0s
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, w, h);
      drawHairlineGrid(ctx, w, h, true, 0.06);

      const numP = easeOutExpo(seg(b, 0.05, 1.35));
      const countVal = Math.round(23894 * numP).toLocaleString();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      drawFitText(
        ctx,
        `${countVal}+`,
        w / 2,
        h * (portrait ? 0.36 : 0.39),
        w * 0.88,
        900,
        unit * (portrait ? 0.16 : 0.21),
        fontDisplay
      );

      const subP = easeOutCubic(seg(b, 0.35, 1.0));
      ctx.save();
      ctx.globalAlpha = subP;
      ctx.fillStyle = '#e4e4e7';
      drawFitText(
        ctx,
        copy.scene2.statSubtitle,
        w / 2,
        h * (portrait ? 0.49 : 0.57),
        w * 0.86,
        700,
        unit * (portrait ? 0.048 : 0.05),
        fontDisplay
      );
      ctx.restore();

      // 3 crisp stat strips
      const stats = [
        { k: copy.scene2.statKeys[0], v: 'Binary .glb' },
        { k: copy.scene2.statKeys[1], v: 'IndexedDB' },
        { k: copy.scene2.statKeys[2], v: '16× Parallel' },
      ];
      const boxW = portrait ? w * 0.78 : w * 0.23;
      const boxH = portrait ? h * 0.095 : h * 0.15;
      stats.forEach((st, i) => {
        const sp = easeOutBack(seg(b, 0.55 + i * 0.18, 1.15 + i * 0.18));
        const bx = portrait ? w / 2 - boxW / 2 : w * 0.12 + i * (boxW + w * 0.035);
        const by = portrait ? h * 0.58 + i * (boxH + h * 0.022) : h * 0.69;
        ctx.save();
        ctx.globalAlpha = clamp01(sp);
        ctx.translate(bx + boxW / 2, by + boxH / 2);
        ctx.scale(0.9 + 0.1 * sp, 0.9 + 0.1 * sp);
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
        ctx.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);
        ctx.fillStyle = '#a1a1aa';
        ctx.font = `600 ${Math.round(unit * 0.022)}px ${fontMono}`;
        ctx.fillText(st.k, 0, -boxH * 0.18);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(unit * 0.038)}px ${fontDisplay}`;
        ctx.fillText(st.v, 0, boxH * 0.17);
        ctx.restore();
      });
    }
  }

  // SCENE 3 — LIVE 3D VIEWER SHOWCASE (9.0 – 16.0s)
  else if (t < 16.0) {
    const local = t - 9.0; // 0..7.0s
    const isWire = local >= 5.75;
    const isMono = local >= 4.95 && local < 5.75;
    const lightBg = !isWire;

    ctx.fillStyle = lightBg ? '#f4f4f5' : '#09090b';
    ctx.fillRect(0, 0, w, h);

    // Camera orbit + zoom
    const yaw = lerp(-0.65, 1.85, local / 7.0);
    const pitch = lerp(0.46, 0.34, Math.sin((local / 7.0) * Math.PI));
    const scale = unit * (portrait ? 0.068 : 0.064);

    // Beat 1: Step-by-step assembly (0.0 -> 2.45s)
    const displaySteps = assets.threeModel?.meta.stepCount || 8;
    let maxStepRatio = 1;
    let maxStep = 8;
    let explode = 0;
    let badgeText = `STEP ${displaySteps} / ${displaySteps}`;
    let caption = copy.scene3.captionBuild;
    if (local < 2.45) {
      const p = easeOutCubic(seg(local, 0, 2.2));
      maxStepRatio = Math.max(1 / displaySteps, p);
      maxStep = 1 + p * 7.0;
      const curStep = Math.min(displaySteps, Math.max(1, Math.ceil(maxStepRatio * displaySteps)));
      badgeText = `STEP ${curStep} / ${displaySteps}`;
      caption = copy.scene3.captionBuild;
    }
    // Beat 2: Exploded 3D view (2.45 -> 4.75s)
    else if (local < 4.75) {
      const eIn = easeOutExpo(seg(local, 2.45, 3.35));
      const eOut = easeInOutCubic(seg(local, 3.95, 4.7));
      explode = eIn * (1 - eOut);
      badgeText = copy.scene3.explodeLabel(Math.round(explode * 100));
      caption = copy.scene3.captionExplode;
    }
    // Beat 3: Color -> Monochrome -> Wireframe CAD
    else {
      if (isWire) {
        badgeText = 'CAD WIREFRAME';
        caption = copy.scene3.captionWire;
      } else if (isMono) {
        badgeText = 'MONOCHROME';
        caption = copy.scene3.captionMono;
      } else {
        badgeText = 'STUDIO COLOR';
        caption = copy.scene3.captionColor;
      }
    }

    const activeMode: 'color' | 'mono' | 'wire' = isWire ? 'wire' : isMono ? 'mono' : 'color';
    const threeCanvas = assets.threeModel?.renderFrame({
      width: w,
      height: h,
      yaw,
      pitch,
      maxStepRatio,
      explode,
      mode: activeMode,
      lightBg,
    });

    if (threeCanvas) {
      ctx.drawImage(threeCanvas, 0, 0, w, h);
    } else if (
      assets.studioPreviewImg &&
      assets.studioPreviewImg.complete &&
      assets.studioPreviewImg.naturalWidth > 0
    ) {
      // Fallback to real project Studio 2.0 preview image while WebGL model finishes loading
      const img = assets.studioPreviewImg;
      const zoom = 1 + Math.sin((local / 7.0) * Math.PI) * 0.08 + explode * 0.08;
      const maxW = w * 0.8 * zoom;
      const maxH = h * 0.66 * zoom;
      const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      let dw = maxW;
      let dh = dw / natRatio;
      if (dh > maxH) {
        dh = maxH;
        dw = dh * natRatio;
      }
      ctx.save();
      if (isMono) ctx.filter = 'grayscale(100%) contrast(1.08)';
      else if (isWire) ctx.filter = 'grayscale(100%) contrast(1.8) invert(100%)';
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2 + h * 0.02, dw, dh);
      ctx.restore();

      if (assets.studioLoadingLabel) {
        ctx.save();
        ctx.fillStyle = lightBg ? 'rgba(9,9,11,0.82)' : 'rgba(255,255,255,0.9)';
        ctx.font = `600 ${Math.round(unit * 0.02)}px ${fontMono}`;
        ctx.textAlign = 'center';
        ctx.fillText(assets.studioLoadingLabel, w / 2, h * 0.14);
        ctx.restore();
      }
    } else {
      drawRobot3D(
        ctx,
        w / 2,
        h * (portrait ? 0.50 : 0.53),
        scale,
        yaw,
        pitch,
        maxStep,
        explode,
        activeMode,
        true,
        local,
        lightBg
      );
    }

    // Top subtle badge strip positioned below the floating modal header
    const barTop = Math.max(54, Math.round(h * 0.085));
    const barH = Math.max(36, Math.round(unit * 0.055));
    const headerFile =
      assets.threeModel?.meta.fileName || assets.studioFileName || copy.scene3.defaultFileLabel;
    const partSuffix = assets.threeModel?.meta.partCount
      ? copy.scene3.partsSuffix(assets.threeModel.meta.partCount)
      : '';
    ctx.save();
    ctx.fillStyle = lightBg ? 'rgba(255,255,255,0.86)' : 'rgba(24,24,27,0.82)';
    ctx.fillRect(0, barTop, w, barH);
    ctx.fillStyle = lightBg ? 'rgba(212,212,216,0.9)' : 'rgba(63,63,70,0.9)';
    ctx.fillRect(0, barTop + barH - 1, w, 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = lightBg ? '#000000' : '#ffffff';
    ctx.font = `700 ${Math.round(unit * 0.022)}px ${fontMono}`;
    const maxTitleW = w * 0.62;
    let headerLabel = `${headerFile}${partSuffix}`;
    if (ctx.measureText(headerLabel).width > maxTitleW) {
      headerLabel = headerFile.length > 26 ? `${headerFile.slice(0, 24)}…` : headerFile;
    }
    ctx.fillText(headerLabel, w * 0.04, barTop + barH / 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = lightBg ? '#000000' : '#ffffff';
    ctx.font = `700 ${Math.round(unit * 0.021)}px ${fontMono}`;
    ctx.fillText(badgeText, w * 0.96, barTop + barH / 2);
    ctx.restore();

    // Caption bar placed cleanly above the floating bottom player controls
    const dockW = portrait ? w * 0.9 : Math.min(w * 0.62, 760);
    const dockH = Math.max(44, Math.round(unit * 0.068));
    const dockX = (w - dockW) / 2;
    const dockY = h - dockH - Math.max(92, h * 0.14);
    ctx.fillStyle = lightBg ? 'rgba(255,255,255,0.94)' : 'rgba(24,24,27,0.94)';
    ctx.strokeStyle = lightBg ? '#d4d4d8' : '#52525b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(dockX, dockY, dockW, dockH);
    ctx.strokeRect(dockX, dockY, dockW, dockH);

    // Progress indicator inside dock
    const prog =
      local < 2.45
        ? clamp01((maxStep - 1) / 7)
        : local < 4.75
          ? explode
          : (local - 4.75) / 2.25;
    ctx.fillStyle = lightBg ? '#09090b' : '#ffffff';
    ctx.fillRect(dockX, dockY + dockH - 3, dockW * clamp01(prog), 3);

    ctx.textAlign = 'center';
    ctx.fillStyle = lightBg ? '#09090b' : '#ffffff';
    drawFitText(ctx, caption, w / 2, dockY + dockH / 2 - 1, dockW - 28, 700, unit * 0.028, fontDisplay);
  }

  // SCENE 4 — FEATURE CUTS (16.0 – 20.5s)
  else if (t < 20.5) {
    const local = t - 16.0;
    const cut = Math.min(2, Math.floor(local / 1.5));
    const ct = local - cut * 1.5;
    const realBomPills =
      assets.threeModel?.meta.bomPills && assets.threeModel.meta.bomPills.length > 0
        ? assets.threeModel.meta.bomPills
        : ['67718 · Hub ×1', '54696 · Motor ×2', '37308 · Sensor ×2'];
    const slides = [
      {
        num: '01',
        title: copy.scene4.slides[0].title,
        desc: copy.scene4.slides[0].desc,
        pills: realBomPills,
      },
      {
        num: '02',
        title: copy.scene4.slides[1].title,
        desc: copy.scene4.slides[1].desc,
        pills: ['ISO', 'FRONT', 'TOP', 'SIDE'],
      },
      {
        num: '03',
        title: copy.scene4.slides[2].title,
        desc: copy.scene4.slides[2].desc,
        pills: copy.scene4.slide3Tags,
      },
    ];
    const s = slides[cut];
    const dark = cut === 1;
    ctx.fillStyle = dark ? '#09090b' : '#ffffff';
    ctx.fillRect(0, 0, w, h);
    drawHairlineGrid(ctx, w, h, dark, 0.055);

    const p = easeOutExpo(seg(ct, 0, 0.5));
    ctx.textAlign = 'left';
    const leftX = portrait ? w * 0.09 : w * 0.11;
    const maxTextW = w - leftX * 2;

    ctx.save();
    ctx.globalAlpha = p;
    ctx.fillStyle = dark ? '#71717a' : '#a1a1aa';
    ctx.font = `700 ${Math.round(unit * 0.045)}px ${fontMono}`;
    ctx.fillText(s.num, leftX, h * 0.28 + (1 - p) * 20);

    ctx.fillStyle = dark ? '#ffffff' : '#09090b';
    drawFitText(
      ctx,
      s.title,
      leftX,
      h * 0.41 + (1 - p) * 26,
      maxTextW,
      900,
      unit * (portrait ? 0.078 : 0.088),
      fontDisplay
    );

    ctx.fillStyle = dark ? '#d4d4d8' : '#52525b';
    drawFitText(
      ctx,
      s.desc,
      leftX,
      h * 0.52 + (1 - p) * 18,
      maxTextW,
      500,
      unit * (portrait ? 0.036 : 0.038),
      fontDisplay
    );
    ctx.restore();

    // Clean boxed tags (sharp monochrome rectangles, no pill gradients)
    let px = leftX;
    const py = h * (portrait ? 0.66 : 0.68);
    const bh = Math.round(unit * 0.072);
    s.pills.forEach((txt, i) => {
      const pp = easeOutBack(seg(ct, 0.18 + i * 0.1, 0.6 + i * 0.1));
      ctx.font = `700 ${Math.round(unit * 0.028)}px ${fontMono}`;
      const bw = ctx.measureText(txt).width + Math.round(unit * 0.055);
      if (portrait && px + bw > w * 0.9) {
        px = leftX;
      }
      const drawY = portrait ? py + i * (bh + 14) : py;
      ctx.save();
      ctx.globalAlpha = clamp01(pp);
      ctx.fillStyle = dark ? '#18181b' : '#f4f4f5';
      ctx.strokeStyle = dark ? '#ffffff' : '#09090b';
      ctx.lineWidth = 1.5;
      ctx.fillRect(portrait ? leftX : px, drawY, bw, bh);
      ctx.strokeRect(portrait ? leftX : px, drawY, bw, bh);
      ctx.fillStyle = dark ? '#ffffff' : '#09090b';
      ctx.textAlign = 'center';
      ctx.fillText(txt, (portrait ? leftX : px) + bw / 2, drawY + bh / 2);
      ctx.restore();
      if (!portrait) px += bw + Math.round(unit * 0.025);
    });
  }

  // SCENE 5 — FULL PORTFOLIO SITE SHOWCASE (20.5 – 24.5s)
  else if (t < 24.5) {
    const local = t - 20.5;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);

    // Real WRO 2026 project photos collage
    const cards: PromoCardAsset[] =
      assets.cards.length > 0
        ? assets.cards.slice(0, 3)
        : [
            { img: null, label: copy.scene5.defaultLabels[0] },
            { img: null, label: copy.scene5.defaultLabels[1] },
            { img: null, label: copy.scene5.defaultLabels[2] },
          ];
    const cardCount = cards.length;
    const cw = portrait ? w * 0.8 : w * (cardCount === 1 ? 0.56 : cardCount === 2 ? 0.40 : 0.27);
    const ch = portrait ? h * 0.16 : h * 0.34;
    const totalRowW = cardCount * cw + Math.max(0, cardCount - 1) * (w * 0.02);
    const startX = (w - totalRowW) / 2;
    cards.forEach((c, i) => {
      const cp = easeOutExpo(seg(local, i * 0.16, 0.75 + i * 0.16));
      const x = portrait ? (w - cw) / 2 : startX + i * (cw + w * 0.02);
      const y = portrait ? h * 0.30 + i * (ch + h * 0.022) : h * 0.36;
      ctx.save();
      ctx.globalAlpha = cp;
      const offsetY = (1 - cp) * 32;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      if (c.img && c.img.complete && c.img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y + offsetY, cw, ch);
        ctx.clip();
        ctx.filter = 'grayscale(100%) contrast(1.08)';
        drawCoverImage(ctx, c.img, x, y + offsetY, cw, ch);
        ctx.restore();
        const grad = ctx.createLinearGradient(0, y + offsetY + ch * 0.45, 0, y + offsetY + ch);
        grad.addColorStop(0, 'rgba(0,0,0,0.08)');
        grad.addColorStop(1, 'rgba(0,0,0,0.78)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y + offsetY, cw, ch);
      } else {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(x, y + offsetY, cw, ch);
      }
      ctx.strokeRect(x, y + offsetY, cw, ch);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = `700 ${Math.round(unit * 0.023)}px ${fontMono}`;
      const maxLabelW = cw - 32;
      let labelText = c.label.toUpperCase();
      while (labelText.length > 4 && ctx.measureText(labelText).width > maxLabelW) {
        labelText = `${labelText.slice(0, -2)}…`;
      }
      ctx.fillText(labelText, x + 16, y + offsetY + ch - 22);
      ctx.restore();
    });

    // Headline above collage
    const hp = easeOutExpo(seg(local, 0, 0.65));
    ctx.save();
    ctx.globalAlpha = hp;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    drawFitText(
      ctx,
      copy.scene5.headline,
      w / 2,
      h * (portrait ? 0.16 : 0.21),
      w * 0.88,
      900,
      unit * (portrait ? 0.068 : 0.068),
      fontDisplay
    );
    ctx.fillStyle = '#a1a1aa';
    drawFitText(
      ctx,
      copy.scene5.subline,
      w / 2,
      h * (portrait ? 0.23 : 0.29),
      w * 0.88,
      600,
      unit * 0.026,
      fontMono
    );
    ctx.restore();

    // Footer ticker placed comfortably above bottom controls
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e4e4e7';
    drawFitText(ctx, copy.scene5.footer, w / 2, h * (portrait ? 0.83 : 0.79), w * 0.88, 600, unit * 0.024, fontDisplay);
  }

  // SCENE 6 — OUTRO / CALL TO ACTION (24.5 – 28.5s)
  else {
    const local = t - 24.5;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // Subtle concentric blueprint rings
    ctx.save();
    const ringScale = 1 + local * 0.06;
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    [0.24, 0.36, 0.48].forEach((r) => {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, unit * r * ringScale, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();

    const logoP = easeOutBack(seg(local, 0.1, 0.8));
    drawBrandLogo(ctx, w / 2, h * (portrait ? 0.34 : 0.33), unit * 0.16 * logoP, assets.logoImg, true);

    const tp = easeOutExpo(seg(local, 0.45, 1.15));
    ctx.save();
    ctx.globalAlpha = tp;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    drawFitText(
      ctx,
      copy.scene6.headline,
      w / 2,
      h * (portrait ? 0.50 : 0.55) + (1 - tp) * 24,
      w * 0.88,
      900,
      unit * (portrait ? 0.078 : 0.088),
      fontDisplay
    );
    ctx.fillStyle = '#a1a1aa';
    drawFitText(
      ctx,
      copy.scene6.subline,
      w / 2,
      h * (portrait ? 0.59 : 0.65),
      w * 0.86,
      600,
      unit * 0.03,
      fontMono
    );
    ctx.restore();

    // Sharp white CTA bar
    const bp = easeOutExpo(seg(local, 0.9, 1.5));
    ctx.save();
    ctx.globalAlpha = bp;
    const btnW = portrait ? w * 0.72 : Math.round(unit * 0.58);
    const btnH = Math.round(unit * 0.082);
    const bx = (w - btnW) / 2;
    const by = h * (portrait ? 0.67 : 0.73);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, btnW, btnH);
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    drawFitText(ctx, copy.scene6.cta, w / 2, by + btnH / 2, btnW - 24, 800, unit * 0.03, fontMono);
    ctx.restore();

    // Clean fade-to-black tail
    const fade = easeInOutCubic(seg(local, 3.3, 4.0));
    if (fade > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fade})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  ctx.restore();

  // Subtle deterministic snowfall overlay (no top garland dots or strobing flashes)
  const snowCount = 42;
  ctx.save();
  for (let i = 0; i < snowCount; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const rn = seed / 233280;
    const speedY = 0.075 + ((i * 37) % 100) / 760;
    const xBase = (rn + (i * 0.6180339)) % 1;
    const yNorm = ((t * speedY) + ((i * 0.271828) % 1)) % 1.06 - 0.03;
    const sway = Math.sin(t * (0.85 + (i % 5) * 0.2) + i * 1.7) * 0.016;
    const fx = ((xBase + sway + 1) % 1) * w;
    const fy = yNorm * h;
    const r = (1.4 + (i % 4) * 0.75) * (unit / 900);
    const alpha = 0.22 + (i % 5) * 0.08;

    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.fill();
  }
  ctx.restore();

  // Gentle transition flash right at Scene 3 drop (9.00s – 9.32s)
  if (t >= 9.0 && t < 9.32) {
    const p = 1 - seg(t, 9.0, 9.32);
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${(p * p * 0.18).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Real CC BY 3.0 Drift Phonk Soundtrack (/audio/intro_phonk.mp3)
// Track: Alexi Action — "Ghost (Abstract Electronic Drift)" [CC BY 3.0]
// Zero synthesized beeps! Trimmed so the exact track drop locks onto 9.0s,
// normalized to -15 LUFS, and routed directly into MediaRecorder for export.
// ---------------------------------------------------------------------------
export const PROMO_AUDIO_URL = '/audio/intro_phonk.mp3';
export const PROMO_AUDIO_CREDIT =
  'Music: Alexi Action — Ghost (Abstract Electronic Drift) [CC BY 3.0]';

export interface PromoAudioHandle {
  destination: MediaStreamAudioDestinationNode;
  setMuted: (muted: boolean) => void;
  stop: () => void;
}

export interface PromoAudioOptions {
  /** Returns the current playback time in seconds so deferred unlock stays frame-synced. */
  getCurrentOffset?: () => number;
  /** Called when Web Audio transitions between running and autoplay-blocked states. */
  onStateChange?: (state: 'running' | 'blocked') => void;
}

let sharedAudioCtx: AudioContext | null = null;
let cachedArrayBufferPromise: Promise<ArrayBuffer | null> | null = null;
let cachedAudioBuffer: AudioBuffer | null = null;
let decodingPromise: Promise<AudioBuffer | null> | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function getOrCreateSharedAudioContext(): AudioContext | null {
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    return sharedAudioCtx;
  }
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;
  try {
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function loadRawAudioBytes(): Promise<ArrayBuffer | null> {
  if (!cachedArrayBufferPromise) {
    cachedArrayBufferPromise = fetch(PROMO_AUDIO_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
  }
  return cachedArrayBufferPromise;
}

async function getDecodedPromoBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (cachedAudioBuffer) return cachedAudioBuffer;
  if (!decodingPromise) {
    decodingPromise = (async () => {
      const bytes = await loadRawAudioBytes();
      if (!bytes || ctx.state === 'closed') {
        decodingPromise = null;
        return null;
      }
      try {
        const decoded = await ctx.decodeAudioData(bytes.slice(0));
        cachedAudioBuffer = decoded;
        return decoded;
      } catch {
        decodingPromise = null;
        return null;
      }
    })();
  }
  return decodingPromise;
}

/** Pre-fetches (and decodes when possible) the phonk MP3 so playback starts seamlessly. */
export async function preloadPromoAudio(): Promise<boolean> {
  const bytes = await loadRawAudioBytes();
  if (!bytes || bytes.byteLength === 0) return false;
  const ctx = getOrCreateSharedAudioContext();
  if (ctx) {
    void getDecodedPromoBuffer(ctx);
  }
  return true;
}

/**
 * Call synchronously inside a user gesture handler (click / pointerdown / touchstart / keydown)
 * to unlock Web Audio across Chrome, Edge, desktop Safari, and iOS WebKit.
 */
export async function unlockPromoAudio(): Promise<'running' | 'blocked'> {
  const ctx = getOrCreateSharedAudioContext();
  if (!ctx) return 'blocked';

  try {
    // Classic iOS Safari unlock: play a 1-sample silent buffer inside the gesture stack
    if (ctx.state === 'suspended') {
      const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
      const silentSrc = ctx.createBufferSource();
      silentSrc.buffer = silentBuf;
      silentSrc.connect(ctx.destination);
      silentSrc.start(0);
      await ctx.resume();
    }
  } catch {
    // Ignore resume rejection if gesture wasn't trusted
  }

  return ctx.state === 'running' ? 'running' : 'blocked';
}

export function startPromoAudio(
  startOffsetSec: number,
  muted: boolean,
  options?: PromoAudioOptions
): PromoAudioHandle | null {
  try {
    const ctx = getOrCreateSharedAudioContext();
    if (!ctx) return null;

    const master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.92;
    const dest = ctx.createMediaStreamDestination();
    master.connect(ctx.destination);
    master.connect(dest);

    let stopped = false;
    let activeSrc: AudioBufferSourceNode | null = null;
    let currentMuted = muted;
    const playStartedAtPerf = performance.now();

    const notifyState = () => {
      if (stopped) return;
      options?.onStateChange?.(ctx.state === 'running' ? 'running' : 'blocked');
    };

    const startPlaybackFromBuffer = (audioBuf: AudioBuffer) => {
      if (stopped || ctx.state === 'closed' || activeSrc) return;
      if (ctx.state !== 'running') {
        notifyState();
        return;
      }
      const dynamicOffset = options?.getCurrentOffset?.();
      const elapsedSec = (performance.now() - playStartedAtPerf) / 1000;
      const exactOffset = Math.max(
        0,
        typeof dynamicOffset === 'number' ? dynamicOffset : startOffsetSec + elapsedSec
      );
      if (exactOffset >= audioBuf.duration) return;
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(master);
      src.start(0, exactOffset);
      activeSrc = src;
      notifyState();
    };

    const ensureBufferAndStart = () => {
      if (stopped || activeSrc || ctx.state !== 'running') return;
      if (cachedAudioBuffer) {
        startPlaybackFromBuffer(cachedAudioBuffer);
      } else {
        void getDecodedPromoBuffer(ctx).then((decoded) => {
          if (decoded) startPlaybackFromBuffer(decoded);
        });
      }
    };

    const handleStateChange = () => {
      if (stopped) return;
      notifyState();
      if (ctx.state === 'running' && !activeSrc) {
        ensureBufferAndStart();
      }
    };

    ctx.addEventListener('statechange', handleStateChange);

    // Pre-decode even while suspended so playback starts instantaneously on unlock
    void getDecodedPromoBuffer(ctx).then((decoded) => {
      if (decoded && ctx.state === 'running') {
        startPlaybackFromBuffer(decoded);
      }
    });

    if (ctx.state === 'suspended') {
      notifyState();
      void ctx
        .resume()
        .then(() => {
          if (!stopped && ctx.state === 'running') {
            ensureBufferAndStart();
          } else {
            notifyState();
          }
        })
        .catch(() => notifyState());
    } else {
      ensureBufferAndStart();
    }

    return {
      destination: dest,
      setMuted: (nextMuted: boolean) => {
        currentMuted = nextMuted;
        if (stopped || ctx.state === 'closed') return;
        try {
          master.gain.setTargetAtTime(currentMuted ? 0 : 0.92, ctx.currentTime, 0.025);
        } catch {
          master.gain.value = currentMuted ? 0 : 0.92;
        }
        if (!currentMuted && ctx.state === 'running' && !activeSrc) {
          ensureBufferAndStart();
        }
      },
      stop: () => {
        stopped = true;
        ctx.removeEventListener('statechange', handleStateChange);
        try {
          master.gain.setTargetAtTime(0, ctx.currentTime, 0.025);
          const srcToStop = activeSrc;
          activeSrc = null;
          setTimeout(() => {
            try {
              srcToStop?.stop();
              srcToStop?.disconnect();
            } catch {
              // ignore
            }
            try {
              master.disconnect();
              dest.disconnect();
            } catch {
              // ignore
            }
          }, 80);
        } catch {
          try {
            activeSrc?.stop();
            master.disconnect();
            dest.disconnect();
          } catch {
            // ignore
          }
        }
      },
    };
  } catch {
    return null;
  }
}
