import * as THREE from 'three';

export type ElectronicRole = 'hub' | 'color' | 'distance' | 'force' | 'motor';

export interface CablePlacementInput {
  resolvedId: string;
  rawPartName?: string;
  description?: string;
  sceneMatrix: THREE.Matrix4;
  origin: THREE.Vector3;
  step: number;
}

interface ElectronicNode {
  role: ElectronicRole;
  origin: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  forward: THREE.Vector3;
  step: number;
  label: string;
  partId: string;
}

export interface BuiltCableRig {
  group: THREE.Group;
  cableCount: number;
  hubCount: number;
  usedVirtualHub: boolean;
  fallbackHubOrigin: THREE.Vector3 | null;
  fallbackHubMatrix: THREE.Matrix4 | null;
  peripheralCount: number;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

// Known official LEGO LDraw / BrickLink IDs (prefixes matched case-insensitively)
const HUB_ID_PREFIXES = [
  '53444', // BrickLink Studio SPIKE Prime Large Hub
  'bb1142', // BrickLink Studio SPIKE Prime Large Hub (WRO616_Contact.io)
  '67718', // SPIKE Prime / Robot Inventor Large Hub
  '45601', // SPIKE Prime Large Hub set/alias
  '45609', // SPIKE Essential Small Hub
  '67351', // SPIKE Essential Small Hub part
  '22127', // Powered Up / Control+ Hub
  '88012', // Technic Hub
  '88009', // City Hub
  '45500', // EV3 Intelligent Brick set/alias
  '95646', // EV3 Intelligent Brick
  '53788', // NXT Intelligent Brick
  '19071', // WeDo 2.0 Smart Hub
  'bb0891', // Technic Large Hub alt
  'bb0961', // Powered Up / Technic Hub alt
  'bb1287', // Small Hub alt
  'bb0595', // EV3 Brick alt
  '28738', // Powered Up Hub body
  '28739', // Move Hub
  '45610', // Large Hub rechargeable battery
  '55422', // BrickLink Large Hub rechargeable battery
  '67703', // Mindstorms / Technic Large Hub alt
  '67704', // Large Hub rechargeable battery
  '66757', // Small Hub rechargeable battery
  'u9393', // Official LDraw draft ID for 6-port hub top
  'u9394', // 6-port hub BT button light ring
  'u9395', // 6-port hub power button light ring
  'u9396', // 6-port hub power button
  'u9397', // 6-port hub arrow button
  'u9398', // 6-port hub BT button
  'u9399', // 6-port hub battery top
  'u9401', // 6-port hub micro-USB
  'u9402', // Official LDraw draft ID for 6-port hub bottom
  'u9472', // 6-port hub battery bottom
  'u9474', // 6-port hub internal lid
  'u9538', // 2-port hub top
  'u9539', // 2-port hub bottom
  'u9556', // 2-port hub internal lid
  'u9557', // 2-port hub battery bottom
  'u9558', // 2-port hub battery top
];

const COLOR_SENSOR_ID_PREFIXES = [
  '37308', // SPIKE Color Sensor
  '45605', // SPIKE Color Sensor set/alias
  '95650', // EV3 Color Sensor
  '45506', // EV3 Color Sensor set/alias
  '69422', // 3x3 Color Light Matrix
  '72731', // 3x3 Color Light Matrix alt
  '45608', // 3x3 Color Light Matrix set/alias
  '55969', // NXT Light Sensor
  '64892', // NXT Color Sensor
];

const DISTANCE_SENSOR_ID_PREFIXES = [
  '37316', // SPIKE Distance Sensor
  '45604', // SPIKE Distance Sensor set/alias
  '95652', // EV3 Ultrasonic Sensor
  '45504', // EV3 Ultrasonic Sensor set/alias
  '95654', // EV3 Infrared Sensor
  '45509', // EV3 IR Sensor set/alias
  '53792', // NXT Ultrasonic Sensor
  '26913', // WeDo Motion Sensor
];

const FORCE_SENSOR_ID_PREFIXES = [
  '37312', // SPIKE Force Sensor
  '45606', // SPIKE Force Sensor set/alias
  '95648', // EV3 Touch Sensor
  '45507', // EV3 Touch Sensor set/alias
  '99380', // EV3 Gyro Sensor
  '53793', // NXT Touch Sensor
  '26912', // WeDo Tilt Sensor
];

const MOTOR_ID_PREFIXES = [
  '54675', // SPIKE Large Angular Motor
  '45602', // SPIKE Large Angular Motor set/alias
  '54696', // SPIKE Medium Angular Motor
  '45603', // SPIKE Medium Angular Motor set/alias
  '68488', // SPIKE Small Angular Motor
  '45607', // SPIKE Small Angular Motor set/alias
  '95658', // EV3 Large Motor
  '45502', // EV3 Large Motor set/alias
  '99455', // EV3 Medium Motor
  '45503', // EV3 Medium Motor set/alias
  '53787', // NXT Motor
  '22169', // Powered Up Large Motor
  '22172', // Powered Up XL Motor
  '21980', // Powered Up Medium Motor
  '54715', // Technic Linear Motor
  '88013', // Technic L Motor
  '88014', // Technic XL Motor
  '88017', // Technic Angular L Motor
  '88018', // Technic Angular M Motor
  '71950', // Angular Small Motor alt
  '45303', // WeDo 2.0 Medium Motor
];

function startsWithAny(token: string, prefixes: string[]): boolean {
  for (const p of prefixes) {
    if (token === p || token.startsWith(p + 'c') || token.startsWith(p + 'p') || token.startsWith(p + 'u') || token.startsWith(p + '_')) {
      return true;
    }
    if (token.startsWith(p) && /^\d+$/.test(p) && token.length <= p.length + 4 && !/^\d/.test(token.slice(p.length))) {
      return true;
    }
  }
  return false;
}

export function classifyElectronicPart(
  resolvedId: string,
  rawPartName = '',
  description = ''
): ElectronicRole | null {
  const idLower = (resolvedId || '').toLowerCase().replace(/\.dat$/i, '');
  const rawLower = (rawPartName || '').toLowerCase().replace(/\.dat$/i, '');
  const desc = `${description || ''} ${rawLower}`.toLowerCase();

  // Explicit false-positive exclusions for mechanical bricks (wheel hubs, gears, beams, rims)
  if (/\b(wheel|rim|tyre|tire|hubcap|steering|portal|gear|beam|liftarm|axle|pin|bushing|panel|brick\s+\d+x\d+)\b/.test(desc) && !/\b(motor|sensor|intelligent|programmable|spike|mindstorms|ev3|nxt)\b/.test(desc)) {
    return null;
  }
  // Exclude standalone pure cable/wire/sticker parts
  if (/\b(sticker|decal|cord|wire|cable|rubber|belt)\b/.test(desc) && !/\b(motor|sensor|hub|brick)\b/.test(desc)) {
    return null;
  }

  // 1. Check Motors FIRST (because 54696 Medium Angular Motor could be confused with hubs otherwise)
  if (startsWithAny(idLower, MOTOR_ID_PREFIXES) || startsWithAny(rawLower, MOTOR_ID_PREFIXES)) {
    return 'motor';
  }
  if (/\b(angular\s*motor|large\s*motor|medium\s*motor|small\s*motor|servo\s*motor|linear\s*motor|motor\s*l\b|motor\s*xl\b|motor\s*m\b|nxt\s*motor|ev3\s*.*motor|spike\s*.*motor|technic\s*.*motor|powered\s*up\s*.*motor)\b/.test(desc)) {
    return 'motor';
  }

  // 2. Color / Optical Sensors
  if (startsWithAny(idLower, COLOR_SENSOR_ID_PREFIXES) || startsWithAny(rawLower, COLOR_SENSOR_ID_PREFIXES)) {
    return 'color';
  }
  if (/\b(colou?r\s*sensor|light\s*sensor|colou?r\s*light\s*matrix|light\s*matrix|vision\s*sensor)\b/.test(desc)) {
    return 'color';
  }

  // 3. Distance / Ultrasonic / IR Sensors
  if (startsWithAny(idLower, DISTANCE_SENSOR_ID_PREFIXES) || startsWithAny(rawLower, DISTANCE_SENSOR_ID_PREFIXES)) {
    return 'distance';
  }
  if (/\b(distance\s*sensor|ultrasonic\s*sensor|ultrasonic|infrared\s*sensor|ir\s*sensor|motion\s*sensor)\b/.test(desc)) {
    return 'distance';
  }

  // 4. Force / Touch / Gyro / Tilt Sensors
  if (startsWithAny(idLower, FORCE_SENSOR_ID_PREFIXES) || startsWithAny(rawLower, FORCE_SENSOR_ID_PREFIXES)) {
    return 'force';
  }
  if (/\b(force\s*sensor|touch\s*sensor|gyro\s*sensor|tilt\s*sensor)\b/.test(desc)) {
    return 'force';
  }

  // 5. Intelligent Hubs / Programmable Bricks
  if (startsWithAny(idLower, HUB_ID_PREFIXES) || startsWithAny(rawLower, HUB_ID_PREFIXES)) {
    return 'hub';
  }
  if (/\b(large\s*hub|small\s*hub|technic\s*hub|spike\s*.*hub|inventor\s*.*hub|mindstorms\s*.*hub|powered\s*up\s*.*hub|control\+\s*hub|move\s*hub|city\s*hub|intelligent\s*brick|programmable\s*brick|ev3\s*brick|nxt\s*brick|p-brick)\b/.test(desc)) {
    return 'hub';
  }
  if (/\belectric\b/.test(desc) && /\bhub\b/.test(desc)) {
    return 'hub';
  }

  return null;
}

function deduplicateNodes(nodes: ElectronicNode[], radius: number): ElectronicNode[] {
  const isSecondarySubPart = (id: string) =>
    /^(45610|55422|67704|66757|u9394|u9395|u9396|u9397|u9398|u9399|u9401|u9472|u9474|u9556|u9557|u9558)/.test(id.toLowerCase());
  const isFullHub = (id: string) =>
    /^(45601|bb1142|67718|67703|53444|67351|45609|22127|88012|95646|45500|53788|28738|19071)/.test(id.toLowerCase());
  // Sort so full hub assemblies always win over shell/battery/button sub-parts during deduplication
  const sorted = [...nodes].sort((a, b) => {
    const sa = a.role === 'hub' ? (isFullHub(a.partId) ? 0 : isSecondarySubPart(a.partId) ? 2 : 1) : 0;
    const sb = b.role === 'hub' ? (isFullHub(b.partId) ? 0 : isSecondarySubPart(b.partId) ? 2 : 1) : 0;
    return sa - sb;
  });
  const result: ElectronicNode[] = [];
  for (const n of sorted) {
    const dup = result.find((r) => r.role === n.role && r.origin.distanceTo(n.origin) < radius);
    if (!dup) {
      result.push(n);
    }
  }
  return result;
}

/**
 * Computes a clean, upright fallback hub placement matrix when a Studio 2.0 archive
 * contains motors/sensors without any hub part ID. Exported so StudioViewerModal
 * can mount the real 45601c01 / 95646c01 hub mesh at the exact same coordinates
 * where cables plug in — never leaving floating plugs in empty space.
 */
export function computeFallbackHubPose(
  placements: CablePlacementInput[],
  partDescriptions: Map<string, string>
): { origin: THREE.Vector3; matrix: THREE.Matrix4; recommendedHubId: string } | null {
  const peripherals: ElectronicNode[] = [];
  let ev3Count = 0;
  let spikeCount = 0;

  for (const p of placements) {
    const desc = partDescriptions.get(p.resolvedId) || '';
    const role = classifyElectronicPart(p.resolvedId, p.rawPartName, desc);
    if (!role || role === 'hub') continue;
    const axes = extractAxes(p.sceneMatrix);
    peripherals.push({
      role,
      origin: p.origin.clone(),
      right: axes.right,
      up: axes.up,
      forward: axes.forward,
      step: p.step,
      label: desc || p.resolvedId,
      partId: p.resolvedId,
    });
    if (/^(95658|99455|95650|95652|95648|95654|99380|45502|45503|45504|45506|45507|45509)/.test(p.resolvedId.toLowerCase())) {
      ev3Count += 1;
    } else {
      spikeCount += 1;
    }
  }

  const deduped = deduplicateNodes(peripherals, 5.0);
  if (deduped.length === 0) return null;

  const box = new THREE.Box3();
  const centroid = new THREE.Vector3();
  for (const pe of deduped) {
    box.expandByPoint(pe.origin);
    centroid.add(pe.origin);
  }
  centroid.divideScalar(deduped.length);

  // Place hub centered horizontally, sitting slightly above low-mounted sensors/motors
  const size = box.getSize(new THREE.Vector3());
  const origin = new THREE.Vector3(
    centroid.x,
    Math.max(centroid.y + 1.5, box.min.y + Math.min(8.0, size.y * 0.45)),
    centroid.z
  );

  // Orient hub upright (+Y up) with ports A-F facing outward along the narrower horizontal axis
  const matrix = new THREE.Matrix4();
  if (size.x > size.z * 1.15) {
    // Robot spans wider along X -> rotate hub 90° so ports face ±Z toward left/right edges
    matrix.makeRotationY(Math.PI / 2);
  }
  matrix.setPosition(origin);

  const recommendedHubId = ev3Count > spikeCount ? '95646c01' : '45601c01';
  return { origin, matrix, recommendedHubId };
}

function extractAxes(mat: THREE.Matrix4): { right: THREE.Vector3; up: THREE.Vector3; forward: THREE.Vector3 } {
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const forward = new THREE.Vector3();
  mat.extractBasis(right, up, forward);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  else right.normalize();
  if (up.lengthSq() < 1e-6) up.set(0, 1, 0);
  else up.normalize();
  if (forward.lengthSq() < 1e-6) forward.set(0, 0, 1);
  else forward.normalize();
  return { right, up, forward };
}

function localToWorldPoint(node: ElectronicNode, local: readonly [number, number, number]): THREE.Vector3 {
  return node.origin
    .clone()
    .addScaledVector(node.right, local[0])
    .addScaledVector(node.up, local[1])
    .addScaledVector(node.forward, local[2]);
}

function localToWorldDir(node: ElectronicNode, local: readonly [number, number, number]): THREE.Vector3 {
  const v = new THREE.Vector3()
    .addScaledVector(node.right, local[0])
    .addScaledVector(node.up, local[1])
    .addScaledVector(node.forward, local[2]);
  if (v.lengthSq() < 1e-6) return node.right.clone();
  return v.normalize();
}

interface PortSocketDef {
  id: string;
  kind: 'any' | 'motor' | 'sensor';
  sideKey: string;
  pos: readonly [number, number, number];
  dir: readonly [number, number, number];
}

// Exact port socket centers extracted directly from ldrawjs-db .glb metallic contact pins (ldraw:334)
const SPIKE_LARGE_HUB_PORTS: PortSocketDef[] = [
  { id: 'A', kind: 'any', sideKey: 'L', pos: [-6.65, 6.48, -4.0], dir: [-1, 0, 0] },
  { id: 'B', kind: 'any', sideKey: 'R', pos: [6.65, 6.48, -4.0], dir: [1, 0, 0] },
  { id: 'C', kind: 'any', sideKey: 'L', pos: [-6.65, 6.48, 0.0], dir: [-1, 0, 0] },
  { id: 'D', kind: 'any', sideKey: 'R', pos: [6.65, 6.48, 0.0], dir: [1, 0, 0] },
  { id: 'E', kind: 'any', sideKey: 'L', pos: [-6.65, 6.48, 4.0], dir: [-1, 0, 0] },
  { id: 'F', kind: 'any', sideKey: 'R', pos: [6.65, 6.48, 4.0], dir: [1, 0, 0] },
];

const SPIKE_SMALL_HUB_PORTS: PortSocketDef[] = [
  { id: 'A', kind: 'any', sideKey: 'B', pos: [-4.0, 6.48, -4.6], dir: [0, 0, -1] },
  { id: 'B', kind: 'any', sideKey: 'B', pos: [4.0, 6.48, -4.6], dir: [0, 0, -1] },
];

const CONTROL_PLUS_HUB_PORTS: PortSocketDef[] = [
  { id: 'A', kind: 'any', sideKey: 'L', pos: [-4.75, 3.68, 2.0], dir: [-1, 0, 0] },
  { id: 'B', kind: 'any', sideKey: 'R', pos: [4.75, 3.68, 2.0], dir: [1, 0, 0] },
  { id: 'C', kind: 'any', sideKey: 'L', pos: [-4.75, 3.68, 6.0], dir: [-1, 0, 0] },
  { id: 'D', kind: 'any', sideKey: 'R', pos: [4.75, 3.68, 6.0], dir: [1, 0, 0] },
];

const EV3_BRICK_PORTS: PortSocketDef[] = [
  { id: 'A', kind: 'motor', sideKey: 'F', pos: [-5.7, -2.93, 12.9], dir: [0, 0, 1] },
  { id: 'B', kind: 'motor', sideKey: 'F', pos: [-1.9, -2.93, 12.9], dir: [0, 0, 1] },
  { id: 'C', kind: 'motor', sideKey: 'F', pos: [1.9, -2.93, 12.9], dir: [0, 0, 1] },
  { id: 'D', kind: 'motor', sideKey: 'F', pos: [5.7, -2.93, 12.9], dir: [0, 0, 1] },
  { id: '1', kind: 'sensor', sideKey: 'B', pos: [-5.7, -2.93, -12.9], dir: [0, 0, -1] },
  { id: '2', kind: 'sensor', sideKey: 'B', pos: [-1.9, -2.93, -12.9], dir: [0, 0, -1] },
  { id: '3', kind: 'sensor', sideKey: 'B', pos: [1.9, -2.93, -12.9], dir: [0, 0, -1] },
  { id: '4', kind: 'sensor', sideKey: 'B', pos: [5.7, -2.93, -12.9], dir: [0, 0, -1] },
];

function getHubPortDefs(partId: string): PortSocketDef[] {
  const id = partId.toLowerCase();
  if (id.startsWith('95646') || id.startsWith('45500') || id.startsWith('bb0595')) {
    return EV3_BRICK_PORTS;
  }
  if (id.startsWith('22127') || id.startsWith('88012') || id.startsWith('bb0961') || id.startsWith('bb0891')) {
    return CONTROL_PLUS_HUB_PORTS;
  }
  if (id.startsWith('67351') || id.startsWith('45609') || id.startsWith('bb1287')) {
    return SPIKE_SMALL_HUB_PORTS;
  }
  return SPIKE_LARGE_HUB_PORTS;
}

// Exact motor/sensor cable strain-relief socket positions extracted from ldrawjs-db .glb (ldraw:511)
function getPeripheralSocket(node: ElectronicNode): { pos: readonly [number, number, number]; dir: readonly [number, number, number] } {
  const id = node.partId.toLowerCase();
  if (id.startsWith('54675') || id.startsWith('45602') || id.startsWith('88017')) {
    return { pos: [0.0, -1.4, -14.16], dir: [0, 0, -1] }; // SPIKE Large Angular Motor
  }
  if (id.startsWith('54696') || id.startsWith('45603') || id.startsWith('88018')) {
    return { pos: [0.0, 0.0, -14.26], dir: [0, 0, -1] }; // SPIKE Medium Angular Motor
  }
  if (id.startsWith('68488') || id.startsWith('45607')) {
    return { pos: [0.0, 0.0, -6.36], dir: [0, 0, -1] }; // SPIKE Small Angular Motor
  }
  if (id.startsWith('37308') || id.startsWith('45605')) {
    return { pos: [0.0, 0.0, -0.26], dir: [0, 0, -1] }; // SPIKE Color Sensor
  }
  if (id.startsWith('37316') || id.startsWith('45604')) {
    return { pos: [0.0, -1.4, -0.26], dir: [0, 0, -1] }; // SPIKE Distance Sensor
  }
  if (id.startsWith('37312') || id.startsWith('45606')) {
    return { pos: [0.0, 0.0, -4.26], dir: [0, 0, -1] }; // SPIKE Force Sensor
  }
  if (id.startsWith('95658') || id.startsWith('45502')) {
    return { pos: [0.0, 4.0, -2.9], dir: [0, 0, -1] }; // EV3 Large Motor
  }
  if (id.startsWith('99455') || id.startsWith('45503')) {
    return { pos: [0.0, -1.0, -18.1], dir: [0, 0, -1] }; // EV3 Medium Motor
  }
  if (id.startsWith('95650') || id.startsWith('95652') || id.startsWith('95648') || id.startsWith('99380') || id.startsWith('95654')) {
    return { pos: [0.0, 3.0, -2.9], dir: [0, 0, -1] }; // EV3 Sensors
  }
  return { pos: [0.0, 0.0, -2.0], dir: [0, 0, -1] };
}

// Exact hub-end-only authentic LEGO SPIKE Prime LPF2 palette
const SPIKE_CABLE_HEX = 0x52565c;   // Matte Medium-Dark Stone Gray 6-conductor flat ribbon
const SPIKE_PLUG_HEX = 0xa0a5a9;    // Authentic Light Bluish Gray molded LPF2 connector body
const SPIKE_LATCH_HEX = 0x5e6268;   // Dark Bluish Gray top release latch tab & strain relief

/**
 * Generates a twist-free rounded-flat 6-wire ribbon cable geometry (like a real LEGO SPIKE Prime cable)
 * using parallel transport frames along a smooth Catmull-Rom curve.
 */
function buildFlatRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  width: number,
  thickness: number
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const ht = thickness * 0.5;
  // Rounded-flat cross-section profile (12 points) in local (x=width, y=thickness)
  const profile: Array<[number, number]> = [
    [-hw, 0],
    [-hw * 0.88, ht * 0.78],
    [-hw * 0.45, ht],
    [0, ht * 0.96],
    [hw * 0.45, ht],
    [hw * 0.88, ht * 0.78],
    [hw, 0],
    [hw * 0.88, -ht * 0.78],
    [hw * 0.45, -ht],
    [0, -ht * 0.96],
    [-hw * 0.45, -ht],
    [-hw * 0.88, -ht * 0.78],
  ];
  const ringLen = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const points = curve.getPoints(segments);
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    tangents.push(curve.getTangent(i / segments).normalize());
  }

  // Parallel transport frame to prevent ugly sudden flips along 3D curves
  const up = new THREE.Vector3(0, 1, 0);
  if (Math.abs(tangents[0].dot(up)) > 0.92) up.set(1, 0, 0);
  let normal = new THREE.Vector3().crossVectors(tangents[0], up).normalize();
  let binormal = new THREE.Vector3().crossVectors(tangents[0], normal).normalize();

  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    if (i > 0) {
      const prevT = tangents[i - 1];
      const curT = tangents[i];
      const dot = THREE.MathUtils.clamp(prevT.dot(curT), -1, 1);
      if (dot < 0.99999) {
        _q.setFromUnitVectors(prevT, curT);
        normal.applyQuaternion(_q).normalize();
      }
      binormal.crossVectors(curT, normal).normalize();
      normal.crossVectors(binormal, curT).normalize();
    }

    const pt = points[i];
    const vCoord = i / segments;
    for (let j = 0; j < ringLen; j++) {
      const [px, py] = profile[j];
      _p.copy(pt).addScaledVector(normal, px).addScaledVector(binormal, py);
      positions.push(_p.x, _p.y, _p.z);
      uvs.push(j / ringLen, vCoord);
    }
  }

  for (let i = 0; i < segments; i++) {
    const a0 = i * ringLen;
    const b0 = (i + 1) * ringLen;
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      indices.push(a0 + j, b0 + j, b0 + jn);
      indices.push(a0 + j, b0 + jn, a0 + jn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedurally constructs authentic LEGO SPIKE Prime / Mindstorms flat 6-wire ribbon cables.
 * - Real hardware matches 1:1: ONE molded Light Bluish Gray LPF2 plug (with top release latch clip)
 *   seated flush inside the exact hub port socket (A-F / 1-4).
 * - The motor/sensor end emerges directly from its own molded ldraw:511 cable boot with ZERO extra plug/collar.
 */
export function buildRobotCables(
  placements: CablePlacementInput[],
  partDescriptions: Map<string, string>,
  modelMaxDim: number
): BuiltCableRig {
  const group = new THREE.Group();
  group.name = 'robot-port-cables';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const hubsRaw: ElectronicNode[] = [];
  const peripheralsRaw: ElectronicNode[] = [];

  for (const p of placements) {
    const desc = partDescriptions.get(p.resolvedId) || '';
    const role = classifyElectronicPart(p.resolvedId, p.rawPartName, desc);
    if (!role) continue;
    const axes = extractAxes(p.sceneMatrix);
    const node: ElectronicNode = {
      role,
      origin: p.origin.clone(),
      right: axes.right,
      up: axes.up,
      forward: axes.forward,
      step: p.step,
      label: desc || p.resolvedId,
      partId: p.resolvedId,
    };
    if (role === 'hub') hubsRaw.push(node);
    else peripheralsRaw.push(node);
  }

  // Strict deduplication: full hub body wins over battery/lid sub-parts; 1 cable per physical sensor/motor
  const hubs = deduplicateNodes(hubsRaw, 8.0);
  const peripherals = deduplicateNodes(peripheralsRaw, 5.0);

  if (peripherals.length === 0) {
    return {
      group,
      cableCount: 0,
      hubCount: hubs.length,
      usedVirtualHub: false,
      fallbackHubOrigin: null,
      fallbackHubMatrix: null,
      peripheralCount: 0,
      geometries,
      materials,
    };
  }

  const usedVirtualHub = hubs.length === 0;
  let fallbackHubOrigin: THREE.Vector3 | null = null;
  let fallbackHubMatrix: THREE.Matrix4 | null = null;
  const effectiveHubs: ElectronicNode[] =
    hubs.length > 0
      ? hubs
      : (() => {
          const pose = computeFallbackHubPose(placements, partDescriptions);
          if (!pose) return [];
          fallbackHubOrigin = pose.origin.clone();
          fallbackHubMatrix = pose.matrix.clone();
          const axes = extractAxes(pose.matrix);
          return [
            {
              role: 'hub' as const,
              origin: pose.origin,
              right: axes.right,
              up: axes.up,
              forward: axes.forward,
              step: 1,
              label: pose.recommendedHubId === '95646c01' ? 'EV3 Intelligent Brick' : 'SPIKE Prime Large Hub',
              partId: pose.recommendedHubId,
            },
          ];
        })();

  // Authentic SPIKE Prime matte ABS / PVC materials (single realistic gray color, no fake colored rings)
  const cableMat = new THREE.MeshStandardMaterial({
    color: SPIKE_CABLE_HEX,
    roughness: 0.78,
    metalness: 0.02,
  });
  const plugBodyMat = new THREE.MeshStandardMaterial({
    color: SPIKE_PLUG_HEX,
    roughness: 0.36,
    metalness: 0.04,
  });
  const latchMat = new THREE.MeshStandardMaterial({
    color: SPIKE_LATCH_HEX,
    roughness: 0.52,
    metalness: 0.04,
  });
  materials.push(cableMat, plugBodyMat, latchMat);

  // Authentic SPIKE Prime flat 6-wire ribbon dimensions (1 stud = 2.0 scene units)
  const ribbonWidth = THREE.MathUtils.clamp(modelMaxDim * 0.0155, 0.44, 0.62);
  const ribbonThickness = ribbonWidth * 0.44;

  // Authentic LPF2 plug housing (ONLY placed on the Hub Port end — real SPIKE cables are hardwired on the sensor/motor end!)
  // Local +X = outward cable direction, +Y = top latch side
  const plugBodyGeo = new THREE.BoxGeometry(1.75, 1.12, 1.48);
  const latchTabGeo = new THREE.BoxGeometry(1.05, 0.34, 0.62);
  const strainReliefGeo = new THREE.BoxGeometry(0.68, ribbonThickness * 1.45, ribbonWidth * 1.28);
  geometries.push(plugBodyGeo, latchTabGeo, strainReliefGeo);

  const usedPortsByHub = new Map<number, Set<number>>();

  const _upY = new THREE.Vector3(0, 1, 0);
  const _basisMat = new THREE.Matrix4();
  const _xDir = new THREE.Vector3();
  const _yDir = new THREE.Vector3();
  const _zDir = new THREE.Vector3();

  let cableCount = 0;

  peripherals.forEach((pe, peIdx) => {
    const pRole = pe.role as Exclude<ElectronicRole, 'hub'>;
    const peSock = getPeripheralSocket(pe);
    const targetAnchor = localToWorldPoint(pe, peSock.pos);
    const targetDir = localToWorldDir(pe, peSock.dir);

    // Pick nearest hub
    let bestHubIdx = 0;
    let bestHubDist = Infinity;
    effectiveHubs.forEach((h, hIdx) => {
      const d = h.origin.distanceTo(targetAnchor);
      if (d < bestHubDist) {
        bestHubDist = d;
        bestHubIdx = hIdx;
      }
    });
    const hub = effectiveHubs[bestHubIdx];
    const portDefs = getHubPortDefs(hub.partId);
    if (!usedPortsByHub.has(bestHubIdx)) usedPortsByHub.set(bestHubIdx, new Set());
    const usedSet = usedPortsByHub.get(bestHubIdx)!;

    // Pick closest free real port socket (EV3 keeps motors on A-D front, sensors on 1-4 back)
    const desiredKind = pRole === 'motor' ? 'motor' : 'sensor';
    const pickBestPort = (requireFree: boolean, requireKind: boolean) => {
      let bestIdx = 0;
      let bestScore = Infinity;
      let bestPos = localToWorldPoint(hub, portDefs[0].pos);
      let bestDir = localToWorldDir(hub, portDefs[0].dir);

      portDefs.forEach((pd, idx) => {
        if (requireFree && usedSet.has(idx)) return;
        if (requireKind && pd.kind !== 'any' && pd.kind !== desiredKind) return;
        const wp = localToWorldPoint(hub, pd.pos);
        const wd = localToWorldDir(hub, pd.dir);
        const d = wp.distanceTo(targetAnchor);
        const toTarget = targetAnchor.clone().sub(wp).normalize();
        const facingBonus = toTarget.dot(wd) * 4.0;
        const score = d - facingBonus;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = idx;
          bestPos = wp;
          bestDir = wd;
        }
      });

      return { idx: bestIdx, def: portDefs[bestIdx], pos: bestPos, dir: bestDir };
    };

    const hasMatchingFree = portDefs.some((pd, i) => !usedSet.has(i) && (pd.kind === 'any' || pd.kind === desiredKind));
    const hasAnyFree = usedSet.size < portDefs.length;
    const chosen = hasMatchingFree
      ? pickBestPort(true, true)
      : hasAnyFree
      ? pickBestPort(true, false)
      : pickBestPort(false, false);

    usedSet.add(chosen.idx);

    const portAnchor = chosen.pos;
    const portDir = chosen.dir;

    // Seat the single authentic LPF2 plug body flush inside the hub port socket
    const plugCenter = portAnchor.clone().addScaledVector(portDir, 0.35);
    const reliefCenter = plugCenter.clone().addScaledVector(portDir, 1.05);
    const cableStart = plugCenter.clone().addScaledVector(portDir, 1.25);

    const portExit = cableStart
      .clone()
      .addScaledVector(portDir, 2.0 + (peIdx % 2) * 0.45)
      .addScaledVector(hub.up, -0.25 - (peIdx % 3) * 0.22);

    // Sensor/motor end emerges straight out of the part's real molded ldraw:511 boot — NO extra plug or collar!
    const targetExit = targetAnchor
      .clone()
      .addScaledVector(targetDir, 1.8 + (peIdx % 2) * 0.35);

    const dist = portExit.distanceTo(targetExit);
    if (dist < 0.2) return;

    const dirBetween = targetExit.clone().sub(portExit);
    const lateralAxis = new THREE.Vector3().crossVectors(dirBetween, _upY);
    if (lateralAxis.lengthSq() < 1e-4) lateralAxis.set(1, 0, 0);
    else lateralAxis.normalize();

    const bundleSway = ((peIdx % 3) - 1) * 0.55;
    const archHeight = THREE.MathUtils.clamp(dist * 0.13, 0.8, 3.4);

    const mid1 = portExit.clone().lerp(targetExit, 0.33);
    const mid2 = portExit.clone().lerp(targetExit, 0.67);

    mid1.addScaledVector(portDir, 0.55);
    mid1.addScaledVector(lateralAxis, bundleSway * 0.5);
    mid1.y += archHeight * 0.52;

    mid2.addScaledVector(targetDir, 0.5);
    mid2.addScaledVector(lateralAxis, bundleSway * 0.28);
    mid2.y -= Math.min(0.85, archHeight * 0.25);

    const curve = new THREE.CatmullRomCurve3(
      [cableStart, portExit, mid1, mid2, targetExit, targetAnchor],
      false,
      'catmullrom',
      0.52
    );

    const segs = Math.max(26, Math.min(54, Math.round(dist * 1.7)));
    const ribbonGeo = buildFlatRibbonGeometry(curve, segs, ribbonWidth, ribbonThickness);
    geometries.push(ribbonGeo);

    const cableMesh = new THREE.Mesh(ribbonGeo, cableMat);
    cableMesh.castShadow = false;
    cableMesh.receiveShadow = true;
    group.add(cableMesh);

    // Build orthonormal frame for the Hub LPF2 plug: +X outward from port, +Y along hub's top surface
    _xDir.copy(portDir).normalize();
    _yDir.copy(hub.up);
    if (Math.abs(_xDir.dot(_yDir)) > 0.9) _yDir.copy(hub.forward);
    _zDir.crossVectors(_xDir, _yDir).normalize();
    _yDir.crossVectors(_zDir, _xDir).normalize();
    _basisMat.makeBasis(_xDir, _yDir, _zDir);

    // 1. Light Bluish Gray LPF2 connector plug body
    const hubPlug = new THREE.Mesh(plugBodyGeo, plugBodyMat);
    hubPlug.position.copy(plugCenter);
    hubPlug.quaternion.setFromRotationMatrix(_basisMat);
    group.add(hubPlug);

    // 2. Dark Bluish Gray release latch tab on the top face of the hub plug
    const latch = new THREE.Mesh(latchTabGeo, latchMat);
    latch.position.copy(plugCenter).addScaledVector(_xDir, 0.15).addScaledVector(_yDir, 0.62);
    latch.quaternion.setFromRotationMatrix(_basisMat);
    group.add(latch);

    // 3. Tapered flat strain-relief collar right where the ribbon cable enters the hub plug
    const relief = new THREE.Mesh(strainReliefGeo, latchMat);
    relief.position.copy(reliefCenter);
    relief.quaternion.setFromRotationMatrix(_basisMat);
    group.add(relief);

    cableCount += 1;
  });

  return {
    group,
    cableCount,
    hubCount: effectiveHubs.length,
    usedVirtualHub,
    fallbackHubOrigin,
    fallbackHubMatrix,
    peripheralCount: peripherals.length,
    geometries,
    materials,
  };
}
