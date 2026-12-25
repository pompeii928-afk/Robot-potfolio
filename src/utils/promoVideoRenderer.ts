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

export interface PromoAssets {
  logoImg: HTMLImageElement | null;
  heroImg: HTMLImageElement | null;
  blueprintImg: HTMLImageElement | null;
  deliveryImg: HTMLImageElement | null;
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
  ctx.fillStyle = inverted ? '#ffffff' : '#000000';
  ctx.fill();
  ctx.clip();
  if (img && img.complete && img.naturalWidth > 0) {
    const pad = size * 0.1;
    ctx.drawImage(img, cx - size / 2 + pad, cy - size / 2 + pad, size - pad * 2, size - pad * 2);
  } else {
    ctx.strokeStyle = inverted ? '#000000' : '#ffffff';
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
export function renderPromoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tRaw: number,
  assets: PromoAssets
) {
  const t = Math.max(0, Math.min(PROMO_DURATION_SEC, tRaw));
  const portrait = h > w;
  const unit = Math.min(w, h);
  const fontDisplay = '"Outfit", "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
  const fontMono = '"JetBrains Mono", monospace';

  ctx.save();
  ctx.textBaseline = 'middle';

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
    ctx.font = `900 ${Math.round(unit * (portrait ? 0.088 : 0.092))}px ${fontDisplay}`;
    ctx.fillText('로봇 설계,', w / 2, (portrait ? h * 0.49 : h * 0.56) + (1 - titleP) * 28);
    ctx.restore();

    const title2P = easeOutExpo(seg(t, 1.25, 2.05));
    ctx.save();
    ctx.globalAlpha = title2P;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(unit * (portrait ? 0.088 : 0.092))}px ${fontDisplay}`;
    ctx.fillText('이제 브라우저에서.', w / 2, (portrait ? h * 0.57 : h * 0.69) + (1 - title2P) * 28);
    ctx.restore();

    // Kicker
    const kickP = easeOutCubic(seg(t, 1.7, 2.4));
    ctx.save();
    ctx.globalAlpha = kickP;
    ctx.fillStyle = '#a1a1aa';
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(unit * 0.028)}px ${fontMono}`;
    ctx.fillText('K.F.C. CODE CHASER  ·  STUDIO 2.0 3D VIEWER', w / 2, h * (portrait ? 0.68 : 0.83));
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

      const problems = ['느린 .dat 로딩', '404 끊김 현상', '브라우저 멈춤'];
      ctx.textAlign = 'center';
      problems.forEach((label, i) => {
        const appear = easeOutExpo(seg(local, i * 0.25, i * 0.25 + 0.45));
        const strike = easeOutCubic(seg(local, 0.65 + i * 0.22, 1.05 + i * 0.22));
        const y = h * (0.34 + i * 0.16);
        const fs = Math.round(unit * (portrait ? 0.085 : 0.082));
        ctx.save();
        ctx.globalAlpha = appear;
        ctx.fillStyle = strike > 0.5 ? '#a1a1aa' : '#09090b';
        ctx.font = `800 ${fs}px ${fontDisplay}`;
        ctx.fillText(label, w / 2, y + (1 - appear) * 20);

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
      ctx.font = `900 ${Math.round(unit * (portrait ? 0.16 : 0.21))}px ${fontDisplay}`;
      ctx.fillText(`${countVal}+`, w / 2, h * (portrait ? 0.36 : 0.39));

      const subP = easeOutCubic(seg(b, 0.35, 1.0));
      ctx.save();
      ctx.globalAlpha = subP;
      ctx.fillStyle = '#e4e4e7';
      ctx.font = `700 ${Math.round(unit * (portrait ? 0.052 : 0.052))}px ${fontDisplay}`;
      ctx.fillText('사전 컴파일된 표준 LDraw / SPIKE 부품', w / 2, h * (portrait ? 0.49 : 0.57));
      ctx.restore();

      // 3 crisp stat strips
      const stats = [
        { k: 'FORMAT', v: 'Binary .glb' },
        { k: 'CACHE', v: 'IndexedDB' },
        { k: 'STREAM', v: '16× Parallel' },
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

    // Beat 1: Step-by-step assembly (0.0 -> 2.4s)
    let maxStep = 8;
    let explode = 0;
    let badgeText = 'STEP 8 / 8';
    let caption = '조립 단계 슬라이더';
    if (local < 2.45) {
      maxStep = 1 + easeOutCubic(seg(local, 0, 2.2)) * 7.0;
      badgeText = `STEP ${Math.min(8, Math.max(1, Math.ceil(maxStep)))} / 8`;
      caption = '단계별 조립 · 화살표 키 지원';
    }
    // Beat 2: Exploded 3D view (2.45 -> 4.75s)
    else if (local < 4.75) {
      const eIn = easeOutExpo(seg(local, 2.45, 3.35));
      const eOut = easeInOutCubic(seg(local, 3.95, 4.7));
      explode = eIn * (1 - eOut);
      badgeText = `분해 ${Math.round(explode * 100)}%`;
      caption = '실시간 3D 분해 뷰 (Exploded View)';
    }
    // Beat 3: Color -> Monochrome -> Wireframe CAD
    else {
      if (isWire) {
        badgeText = 'CAD WIREFRAME';
        caption = '외곽선 · 컬러 · 흑백 즉시 전환';
      } else if (isMono) {
        badgeText = 'MONOCHROME';
        caption = '깔끔한 흑백 엔지니어링 모드';
      } else {
        badgeText = 'STUDIO COLOR';
        caption = 'ABS 재질 · 반사광 렌더링';
      }
    }

    drawRobot3D(
      ctx,
      w / 2,
      h * (portrait ? 0.50 : 0.53),
      scale,
      yaw,
      pitch,
      maxStep,
      explode,
      isWire ? 'wire' : isMono ? 'mono' : 'color',
      true,
      local,
      lightBg
    );

    // Top minimal header strip (mirrors actual StudioViewerModal)
    const barH = Math.max(46, Math.round(h * 0.085));
    ctx.fillStyle = lightBg ? '#ffffff' : '#18181b';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillStyle = lightBg ? '#e4e4e7' : '#3f3f46';
    ctx.fillRect(0, barH - 1, w, 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = lightBg ? '#000000' : '#ffffff';
    ctx.font = `700 ${Math.round(unit * 0.028)}px ${fontMono}`;
    ctx.fillText('WRO_2026_BOT.io  ·  3D 구조 보기', w * 0.04, barH / 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = lightBg ? '#000000' : '#ffffff';
    ctx.font = `700 ${Math.round(unit * 0.024)}px ${fontMono}`;
    ctx.fillText(badgeText, w * 0.96, barH / 2);

    // Bottom dock bar
    const dockW = portrait ? w * 0.88 : w * 0.56;
    const dockH = Math.max(48, Math.round(unit * 0.075));
    const dockX = (w - dockW) / 2;
    const dockY = h - dockH - h * 0.05;
    ctx.fillStyle = lightBg ? '#ffffff' : '#18181b';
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
    ctx.font = `700 ${Math.round(unit * 0.032)}px ${fontDisplay}`;
    ctx.fillText(caption, w / 2, dockY + dockH / 2 - 1);
  }

  // SCENE 4 — FEATURE CUTS (16.0 – 20.5s)
  else if (t < 20.5) {
    const local = t - 16.0;
    const cut = Math.min(2, Math.floor(local / 1.5));
    const ct = local - cut * 1.5;
    const slides = [
      {
        num: '01',
        title: '부품 클릭 & BOM 목록',
        desc: '부품 번호 · 색상 · 수량 · 썸네일 자동 집계',
        pills: ['67718 · Hub ×1', '54696 · Motor ×2', '37308 · Sensor ×2'],
      },
      {
        num: '02',
        title: '원클릭 카메라 프리셋',
        desc: 'ISO · FRONT · TOP · SIDE 부드러운 3D 전환',
        pills: ['ISO', 'FRONT', 'TOP', 'SIDE'],
      },
      {
        num: '03',
        title: 'Studio 2.0 원본 업로드',
        desc: '.io 압축에서 model.ldr 자동 추출 · 최대 20MB',
        pills: ['DROP .io', 'AUTO EXTRACT', 'INSTANT 3D'],
      },
    ];
    const s = slides[cut];
    const dark = cut === 1;
    ctx.fillStyle = dark ? '#09090b' : '#ffffff';
    ctx.fillRect(0, 0, w, h);
    drawHairlineGrid(ctx, w, h, dark, 0.055);

    const p = easeOutExpo(seg(ct, 0, 0.5));
    ctx.textAlign = 'left';
    const leftX = portrait ? w * 0.1 : w * 0.11;

    ctx.save();
    ctx.globalAlpha = p;
    ctx.fillStyle = dark ? '#71717a' : '#a1a1aa';
    ctx.font = `700 ${Math.round(unit * 0.048)}px ${fontMono}`;
    ctx.fillText(s.num, leftX, h * 0.28 + (1 - p) * 20);

    ctx.fillStyle = dark ? '#ffffff' : '#09090b';
    ctx.font = `900 ${Math.round(unit * (portrait ? 0.082 : 0.095))}px ${fontDisplay}`;
    ctx.fillText(s.title, leftX, h * 0.42 + (1 - p) * 26);

    ctx.fillStyle = dark ? '#d4d4d8' : '#52525b';
    ctx.font = `500 ${Math.round(unit * (portrait ? 0.036 : 0.04))}px ${fontDisplay}`;
    ctx.fillText(s.desc, leftX, h * 0.54 + (1 - p) * 18);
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

    // Subtle grayscale photo cards collage
    const cards: Array<{ img: HTMLImageElement | null; label: string }> = [
      { img: assets.heroImg, label: 'WRO 2026 PROJECT' },
      { img: assets.blueprintImg, label: '3D CAD & RESEARCH LOG' },
      { img: assets.deliveryImg, label: 'CODE & COMPETITION' },
    ];
    const cw = portrait ? w * 0.8 : w * 0.27;
    const ch = portrait ? h * 0.16 : h * 0.34;
    cards.forEach((c, i) => {
      const cp = easeOutExpo(seg(local, i * 0.16, 0.75 + i * 0.16));
      const x = portrait ? (w - cw) / 2 : w * 0.075 + i * (cw + w * 0.02);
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
        ctx.filter = 'grayscale(100%) contrast(1.1)';
        drawCoverImage(ctx, c.img, x, y + offsetY, cw, ch);
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.fillRect(x, y + offsetY, cw, ch);
      } else {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(x, y + offsetY, cw, ch);
      }
      ctx.strokeRect(x, y + offsetY, cw, ch);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = `700 ${Math.round(unit * 0.024)}px ${fontMono}`;
      ctx.fillText(c.label, x + 16, y + offsetY + ch - 22);
      ctx.restore();
    });

    // Headline above collage
    const hp = easeOutExpo(seg(local, 0, 0.65));
    ctx.save();
    ctx.globalAlpha = hp;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(unit * (portrait ? 0.072 : 0.072))}px ${fontDisplay}`;
    ctx.fillText('설계부터 대회 기록까지 한곳에.', w / 2, h * (portrait ? 0.16 : 0.21));
    ctx.fillStyle = '#a1a1aa';
    ctx.font = `600 ${Math.round(unit * 0.028)}px ${fontMono}`;
    ctx.fillText(
      '프로젝트 · 연구 일지 · 대회 여정 · 후기 · 한/영 전환',
      w / 2,
      h * (portrait ? 0.23 : 0.29)
    );
    ctx.restore();

    // Footer ticker
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e4e4e7';
    ctx.font = `600 ${Math.round(unit * 0.028)}px ${fontDisplay}`;
    ctx.fillText('K.F.C. Code Chaser — WRO Robotics Engineering Archive', w / 2, h * 0.86);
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
    ctx.font = `900 ${Math.round(unit * (portrait ? 0.088 : 0.096))}px ${fontDisplay}`;
    ctx.fillText('지금 직접 돌려보세요.', w / 2, h * (portrait ? 0.50 : 0.55) + (1 - tp) * 24);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = `600 ${Math.round(unit * 0.032)}px ${fontMono}`;
    ctx.fillText('K.F.C. CODE CHASER', w / 2, h * (portrait ? 0.60 : 0.67));
    ctx.restore();

    // Sharp white CTA bar
    const bp = easeOutExpo(seg(local, 0.9, 1.5));
    ctx.save();
    ctx.globalAlpha = bp;
    const btnW = portrait ? w * 0.72 : Math.round(unit * 0.58);
    const btnH = Math.round(unit * 0.088);
    const bx = (w - btnW) / 2;
    const by = h * (portrait ? 0.68 : 0.75);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, btnW, btnH);
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.round(unit * 0.032)}px ${fontMono}`;
    ctx.fillText('3D VIEWER  ·  PORTFOLIO', w / 2, by + btnH / 2);
    ctx.restore();

    // Clean fade-to-black tail
    const fade = easeInOutCubic(seg(local, 3.3, 4.0));
    if (fade > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fade})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Minimalist 124 BPM Electronic Soundtrack (Web Audio API, routed to export!)
// ---------------------------------------------------------------------------
export interface PromoAudioHandle {
  destination: MediaStreamAudioDestinationNode;
  stop: () => void;
}

export function startPromoAudio(startOffsetSec: number, muted: boolean): PromoAudioHandle | null {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.34;
    const dest = ctx.createMediaStreamDestination();
    master.connect(ctx.destination);
    master.connect(dest);

    const now = ctx.currentTime + 0.04;
    const beatDur = 60 / 124; // ~0.484s per beat
    const totalDur = Math.max(0.5, PROMO_DURATION_SEC - startOffsetSec);
    const endTime = now + totalDur;

    // Kick & hi-hat grid
    const firstBeat = Math.ceil(startOffsetSec / beatDur);
    const arpFreqs = [130.81, 155.56, 196.0, 233.08, 261.63, 196.0, 155.56, 146.83];

    for (let b = firstBeat; b * beatDur < PROMO_DURATION_SEC - 0.5; b++) {
      const songT = b * beatDur;
      const t = now + (songT - startOffsetSec);
      if (t >= endTime) break;

      // Energy lift starts at Scene 2 (4.0s) and drops slightly at Outro (24.5s)
      const isIntro = songT < 4.0;
      const isOutro = songT >= 24.5;

      // Sub kick on beats
      if (!isIntro || b % 2 === 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isOutro ? 105 : 138, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
        gain.gain.setValueAtTime(isIntro ? 0.25 : isOutro ? 0.35 : 0.52, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain).connect(master);
        osc.start(t);
        osc.stop(t + 0.25);
      }

      // Crisp off-beat metallic tick
      if (!isIntro && !isOutro) {
        const tickT = t + beatDur * 0.5;
        if (tickT < endTime) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(5200, tickT);
          gain.gain.setValueAtTime(0.032, tickT);
          gain.gain.exponentialRampToValueAtTime(0.001, tickT + 0.035);
          osc.connect(gain).connect(master);
          osc.start(tickT);
          osc.stop(tickT + 0.04);
        }
      }

      // Minimalist synth arpeggio pulse (8th notes)
      if (!isIntro && !isOutro) {
        for (let sub = 0; sub < 2; sub++) {
          const nt = t + sub * (beatDur * 0.5);
          if (nt >= endTime) break;
          const freq = arpFreqs[(b * 2 + sub) % arpFreqs.length];
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(songT >= 9 && songT < 16 ? freq * 2 : freq, nt);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(songT >= 9 && songT < 16 ? 1500 : 950, nt);
          gain.gain.setValueAtTime(0.085, nt);
          gain.gain.exponentialRampToValueAtTime(0.001, nt + 0.19);
          osc.connect(filter).connect(gain).connect(master);
          osc.start(nt);
          osc.stop(nt + 0.2);
        }
      }
    }

    // Scene transition impact hits
    [0.1, 4.0, 6.0, 9.0, 16.0, 20.5, 24.5].forEach((hitSec) => {
      if (hitSec < startOffsetSec) return;
      const ht = now + (hitSec - startOffsetSec);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hitSec === 24.5 ? 220 : 180, ht);
      osc.frequency.exponentialRampToValueAtTime(42, ht + 0.45);
      gain.gain.setValueAtTime(0.28, ht);
      gain.gain.exponentialRampToValueAtTime(0.001, ht + 0.55);
      osc.connect(gain).connect(master);
      osc.start(ht);
      osc.stop(ht + 0.58);
    });

    return {
      destination: dest,
      stop: () => {
        try {
          master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
          setTimeout(() => {
            void ctx.close().catch(() => undefined);
          }, 120);
        } catch {
          void ctx.close().catch(() => undefined);
        }
      },
    };
  } catch {
    return null;
  }
}
