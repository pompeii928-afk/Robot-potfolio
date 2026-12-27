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
  peripheralCount: number;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

// Known official LEGO LDraw / BrickLink IDs (prefixes matched case-insensitively)
const HUB_ID_PREFIXES = [
  '53444', // BrickLink Studio SPIKE Prime Large Hub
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
  '45610', // Large Hub with battery
  '67704', // Large Hub rechargeable battery
  'u9393', // Official LDraw draft ID for 6-port hub top
  'u9402', // Official LDraw draft ID for 6-port hub bottom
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
  const result: ElectronicNode[] = [];
  for (const n of nodes) {
    const dup = result.find((r) => r.role === n.role && r.origin.distanceTo(n.origin) < radius);
    if (!dup) {
      result.push(n);
    }
  }
  return result;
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

const ROLE_RING_COLORS: Record<Exclude<ElectronicRole, 'hub'>, number> = {
  color: 0x0d9488,    // muted teal accent collar
  distance: 0x2563eb, // slate-blue accent collar
  force: 0x8b7a61,    // warm taupe accent collar
  motor: 0x71717a,    // brushed slate collar
};

const ROLE_CABLE_COLORS: Record<Exclude<ElectronicRole, 'hub'>, number> = {
  color: 0x3b3d42,
  distance: 0x363a42,
  force: 0x413e3b,
  motor: 0x4a4d52,
};

/**
 * Procedurally constructs realistic bundled cables connecting every detected
 * SPIKE / EV3 / Powered Up hub port to all detected color sensors, distance/force/gyro sensors, and motors.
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

  // Deduplicate multi-part sub-assemblies (e.g. motor housing + rotor + socket)
  const hubs = deduplicateNodes(hubsRaw, 7.5);
  const peripherals = deduplicateNodes(peripheralsRaw, 4.2);

  // If no peripherals found at all, nothing to wire
  if (peripherals.length === 0) {
    return {
      group,
      cableCount: 0,
      hubCount: hubs.length,
      usedVirtualHub: false,
      fallbackHubOrigin: null,
      peripheralCount: 0,
      geometries,
      materials,
    };
  }

  // Fallback virtual hub anchor when motors/sensors exist without an explicitly recognized hub ID
  const usedVirtualHub = hubs.length === 0;
  let fallbackHubOrigin: THREE.Vector3 | null = null;
  const effectiveHubs: ElectronicNode[] =
    hubs.length > 0
      ? hubs
      : (() => {
          const centroid = new THREE.Vector3();
          for (const pe of peripherals) centroid.add(pe.origin);
          centroid.divideScalar(peripherals.length);
          centroid.y += Math.max(4.0, modelMaxDim * 0.14);
          fallbackHubOrigin = centroid.clone();
          return [
            {
              role: 'hub' as const,
              origin: centroid,
              right: new THREE.Vector3(1, 0, 0),
              up: new THREE.Vector3(0, 1, 0),
              forward: new THREE.Vector3(0, 0, 1),
              step: 1,
              label: 'SPIKE Prime Large Hub',
              partId: '45601c01',
            },
          ];
        })();

  // Shared plug & tie materials
  const plugBodyMat = new THREE.MeshStandardMaterial({
    color: 0xe5e5e7,
    roughness: 0.42,
    metalness: 0.06,
  });
  const bootMatCache = new Map<Exclude<ElectronicRole, 'hub'>, THREE.MeshStandardMaterial>();
  const cableMatCache = new Map<Exclude<ElectronicRole, 'hub'>, THREE.MeshStandardMaterial>();
  const tieMat = new THREE.MeshStandardMaterial({
    color: 0x222225,
    roughness: 0.68,
    metalness: 0.12,
  });
  materials.push(plugBodyMat, tieMat);

  const getBootMat = (role: Exclude<ElectronicRole, 'hub'>) => {
    let m = bootMatCache.get(role);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: ROLE_RING_COLORS[role],
        roughness: 0.45,
        metalness: 0.18,
      });
      bootMatCache.set(role, m);
      materials.push(m);
    }
    return m;
  };

  const getCableMat = (role: Exclude<ElectronicRole, 'hub'>) => {
    let m = cableMatCache.get(role);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: ROLE_CABLE_COLORS[role],
        roughness: 0.72,
        metalness: 0.06,
      });
      cableMatCache.set(role, m);
      materials.push(m);
    }
    return m;
  };

  // Scale cable thickness nicely relative to model size (1 stud = 2.0 scene units)
  const cableRadius = THREE.MathUtils.clamp(modelMaxDim * 0.011, 0.24, 0.42);
  const plugGeo = new THREE.BoxGeometry(cableRadius * 4.4, cableRadius * 2.8, cableRadius * 3.6);
  const collarGeo = new THREE.CylinderGeometry(cableRadius * 1.48, cableRadius * 1.48, cableRadius * 2.2, 10);
  const tieGeo = new THREE.TorusGeometry(cableRadius * 2.35, cableRadius * 0.42, 8, 18);
  geometries.push(plugGeo, collarGeo, tieGeo);

  // Exact exterior side-flank dimensions measured from official ldrawjs-db .glb hubs (1 stud = 2.0 scene units)
  const getHubFlankSpec = (partId: string) => {
    const id = partId.toLowerCase();
    if (id.startsWith('95646') || id.startsWith('45500')) {
      return { sideSpread: 9.0, fwdSpread: 5.5, upOffset: -3.2 }; // EV3 Brick: 18 x 12.7 x 27.8, center y=-4.45
    }
    if (id.startsWith('22127') || id.startsWith('88012') || id.startsWith('bb0961') || id.startsWith('bb0891')) {
      return { sideSpread: 9.0, fwdSpread: 4.0, upOffset: 0.0 }; // Control+ Hub: 18 x 10 x 17.8, center y=0
    }
    if (id.startsWith('67351') || id.startsWith('45609')) {
      return { sideSpread: 7.0, fwdSpread: 0.0, upOffset: 4.0 }; // Small Hub: 14 x 8 x 10, center y=4
    }
    return { sideSpread: 7.0, fwdSpread: 4.0, upOffset: 4.0 }; // SPIKE Prime / Robot Inventor 6-port Hub: 14 x 8 x 22, center y=4
  };
  const portSpecs = [
    { side: -1, zFactor: -1 }, // A
    { side: 1, zFactor: -1 },  // B
    { side: -1, zFactor: 0 },  // C
    { side: 1, zFactor: 0 },   // D
    { side: -1, zFactor: 1 },  // E
    { side: 1, zFactor: 1 },   // F
  ];

  // Track which hub ports are already used and count connections per flank for zip-tie bundle sleeves
  const hubPortUsage = new Map<number, number>();
  const bundlePointsByFlank = new Map<string, THREE.Vector3[]>();

  const _upY = new THREE.Vector3(0, 1, 0);
  const _quat = new THREE.Quaternion();

  let cableCount = 0;

  peripherals.forEach((pe, peIdx) => {
    const pRole = pe.role as Exclude<ElectronicRole, 'hub'>;

    // Pick nearest hub
    let bestHubIdx = 0;
    let bestHubDist = Infinity;
    effectiveHubs.forEach((h, hIdx) => {
      const d = h.origin.distanceTo(pe.origin);
      if (d < bestHubDist) {
        bestHubDist = d;
        bestHubIdx = hIdx;
      }
    });
    const hub = effectiveHubs[bestHubIdx];
    const flank = getHubFlankSpec(hub.partId);

    // Pick best port on that hub (favoring the flank facing the peripheral)
    const usedIdx = hubPortUsage.get(bestHubIdx) || 0;
    hubPortUsage.set(bestHubIdx, usedIdx + 1);
    const toPeripheral = pe.origin.clone().sub(hub.origin);
    const prefersPositiveSide = toPeripheral.dot(hub.right) >= 0;
    const candidateSpec =
      usedIdx < portSpecs.length
        ? (() => {
            const preferred = portSpecs.filter((ps) => (ps.side > 0) === prefersPositiveSide);
            return preferred[Math.floor(usedIdx / 2) % preferred.length] || portSpecs[usedIdx];
          })()
        : portSpecs[usedIdx % portSpecs.length];

    const sideDir = hub.right.clone().multiplyScalar(candidateSpec.side);
    const portAnchor = hub.origin
      .clone()
      .addScaledVector(hub.right, candidateSpec.side * flank.sideSpread)
      .addScaledVector(hub.forward, candidateSpec.zFactor * flank.fwdSpread)
      .addScaledVector(hub.up, flank.upOffset);

    // Subtle exit vector leaving the hub port perpendicular to the flank
    const portExit = portAnchor
      .clone()
      .addScaledVector(sideDir, 2.0 + (peIdx % 2) * 0.55)
      .addScaledVector(hub.up, -0.35 - (peIdx % 3) * 0.28);

    // Target socket point on the motor/sensor, pulled slightly toward the hub
    const dirToHub = hub.origin.clone().sub(pe.origin);
    const dist = dirToHub.length();
    if (dist < 0.8) return;
    dirToHub.normalize();

    const targetAnchor = pe.origin.clone().addScaledVector(dirToHub, Math.min(1.6, dist * 0.22));
    const targetEntry = targetAnchor
      .clone()
      .addScaledVector(dirToHub, 1.8)
      .add(new THREE.Vector3(0, 0.9, 0));

    // Organic sagging / bundled mid control point arcing naturally along the chassis
    const mid1 = portExit.clone().lerp(targetEntry, 0.34);
    const mid2 = portExit.clone().lerp(targetEntry, 0.68);

    const lateralAxis = new THREE.Vector3().crossVectors(dirToHub, _upY);
    if (lateralAxis.lengthSq() < 1e-4) lateralAxis.set(1, 0, 0);
    else lateralAxis.normalize();

    const bundleSway = ((peIdx % 3) - 1) * 0.9;
    const archHeight = THREE.MathUtils.clamp(dist * 0.14, 1.1, 4.2);

    mid1.addScaledVector(sideDir, 0.9);
    mid1.addScaledVector(lateralAxis, bundleSway * 0.6);
    mid1.y += archHeight * 0.62;

    mid2.addScaledVector(lateralAxis, bundleSway * 0.35);
    mid2.y -= Math.min(1.2, archHeight * 0.35);

    const curve = new THREE.CatmullRomCurve3(
      [portAnchor, portExit, mid1, mid2, targetEntry, targetAnchor],
      false,
      'catmullrom',
      0.55
    );

    const tubeSegs = Math.max(24, Math.min(44, Math.round(dist * 1.4)));
    const tubeGeo = new THREE.TubeGeometry(curve, tubeSegs, cableRadius, 8, false);
    geometries.push(tubeGeo);

    const cableMesh = new THREE.Mesh(tubeGeo, getCableMat(pRole));
    cableMesh.castShadow = false;
    cableMesh.receiveShadow = true;
    group.add(cableMesh);

    // Molded hub port connector plug
    const hubPlug = new THREE.Mesh(plugGeo, plugBodyMat);
    hubPlug.position.copy(portAnchor);
    _quat.setFromUnitVectors(new THREE.Vector3(1, 0, 0), sideDir);
    hubPlug.quaternion.copy(_quat);
    group.add(hubPlug);

    // Color-coded collar ring right at hub port exit
    const hubCollar = new THREE.Mesh(collarGeo, getBootMat(pRole));
    hubCollar.position.copy(portAnchor).addScaledVector(sideDir, cableRadius * 2.1);
    _quat.setFromUnitVectors(_upY, sideDir);
    hubCollar.quaternion.copy(_quat);
    group.add(hubCollar);

    // Molded peripheral plug + color ring
    const pePlug = new THREE.Mesh(plugGeo, plugBodyMat);
    pePlug.position.copy(targetAnchor);
    _quat.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dirToHub);
    pePlug.quaternion.copy(_quat);
    group.add(pePlug);

    const peCollar = new THREE.Mesh(collarGeo, getBootMat(pRole));
    peCollar.position.copy(targetAnchor).addScaledVector(dirToHub, cableRadius * 2.0);
    _quat.setFromUnitVectors(_upY, dirToHub);
    peCollar.quaternion.copy(_quat);
    group.add(peCollar);

    // Track flank bundling points for subtle cable tie rings
    const flankKey = `${bestHubIdx}:${candidateSpec.side > 0 ? 'R' : 'L'}`;
    if (!bundlePointsByFlank.has(flankKey)) bundlePointsByFlank.set(flankKey, []);
    bundlePointsByFlank.get(flankKey)!.push(portExit.clone());

    cableCount += 1;
  });

  // Add subtle matte zip-tie bundle sleeve rings where 2+ cables exit the same hub flank
  bundlePointsByFlank.forEach((pts) => {
    if (pts.length < 2) return;
    const avg = new THREE.Vector3();
    pts.forEach((p) => avg.add(p));
    avg.divideScalar(pts.length);
    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.copy(avg);
    tie.rotation.y = Math.PI / 2;
    group.add(tie);
  });

  return {
    group,
    cableCount,
    hubCount: effectiveHubs.length,
    usedVirtualHub,
    fallbackHubOrigin,
    peripheralCount: peripherals.length,
    geometries,
    materials,
  };
}
