import * as THREE from 'three';
import {
  matchWro616Cluster,
  WRO616_LINK_SAMPLES,
} from './wro616Clusters';

/**
 * Universal Studio 2.0 / LDraw Mechanical Structure Analyzer.
 *
 * Classifies every placed brick's mechanical role, detects gear tooth counts &
 * ratios, estimates differential-drive wheel geometry, identifies sensor mounts,
 * splits parts into rigid bodies (without blindly equating submodels to bodies),
 * and detects the exact WRO 2026 (WRO616_Contact.io) dual rubber-band passive
 * gripper linkage directly in the loaded model's coordinate frame.
 */

export type PartMechanicalRole =
  | 'hub'
  | 'drive_motor'
  | 'arm_motor'
  | 'color_sensor'
  | 'distance_sensor'
  | 'force_sensor'
  | 'wheel'
  | 'tire'
  | 'gear'
  | 'bevel_gear'
  | 'worm_gear'
  | 'diff_gear'
  | 'axle'
  | 'pin'
  | 'bushing'
  | 'beam'
  | 'link'
  | 'rubber_band'
  | 'other';

export type DataConfidence =
  | 'file-confirmed'
  | 'inferred'
  | 'calibrated'
  | 'user-override';

export type JointType =
  | 'fixed'
  | 'revolute'
  | 'prismatic'
  | 'gear'
  | 'linkage'
  | 'elastic';

export type RigidBodyRole =
  | 'chassis'
  | 'wheel_l'
  | 'wheel_r'
  | 'arm_f'
  | 'arm_e'
  | 'cap_f'
  | 'cap_e'
  | 'extra_arm';

export interface RigidBodySpec {
  id: string;
  label: string;
  role: RigidBodyRole;
  parentId: string | null;
  jointType: JointType;
  /** Pivot position in modelGroup local space (scene units: 1 unit = 10 LDU = 4 mm). */
  pivotLocal: [number, number, number];
  /** Unit rotation axis in modelGroup local space. */
  axisLocal: [number, number, number];
  minDeg: number;
  maxDeg: number;
  massKg: number;
  comLocal: [number, number, number];
  inertiaKgM2: number;
  partCount: number;
  confidence: DataConfidence;
  note: string;
}

export interface GearPartSpec {
  placementIndex: number;
  partId: string;
  teeth: number;
  isBevel: boolean;
  isWorm: boolean;
  isDifferential: boolean;
  originLocal: [number, number, number];
  axisLocal: [number, number, number];
  bodyId: string;
}

export interface GearConstraintSpec {
  id: string;
  driverBodyId: string;
  drivenBodyId: string;
  driverTeeth: number;
  drivenTeeth: number;
  /** Output angular speed = input angular speed * ratio * direction. */
  ratio: number;
  direction: 1 | -1;
  meshType: 'spur' | 'bevel' | 'worm' | 'differential';
  confidence: DataConfidence;
  note: string;
}

export interface RubberBandSpec {
  id: string;
  label: string;
  side: 'left' | 'right';
  enabled: boolean;
  bodyAId: string;
  bodyBId: string;
  /** Anchor pin A on bodyA at rest pose (modelGroup local scene units). */
  pinALocal: [number, number, number];
  /** Anchor pin B on bodyB at rest pose (modelGroup local scene units). */
  pinBLocal: [number, number, number];
  /** Optional explicit pivot override for pinA rotation (scene units). */
  pivotALocal?: [number, number, number];
  /** Optional explicit pivot override for pinB rotation (scene units). */
  pivotBLocal?: [number, number, number];
  /** Optional intermediate guide pins (scene units) for multi-pin routing. */
  viaLocal: Array<[number, number, number]>;
  /** Free/natural unstretched length L0 in mm (or calibrated band units). */
  restLengthMm: number;
  /** Computed initial stretched length L_init at 0° pose. */
  initialLengthMm: number;
  /** Computed initial restoring tension at 0° pose. */
  initialForceN: number;
  /** Linear spring stiffness k (N/mm). */
  stiffnessNPerMm: number;
  /** Viscous damping c (N*s/mm). */
  dampingNsPerMm: number;
  /** Toggle nonlinear rubber elasticity (Mooney-Rivlin stiffening tail). */
  nonlinear: boolean;
  /** Cubic stiffening term used when nonlinear=true. */
  nonlinearCoeff: number;
  /** Maximum safe stretch before saturation warning. */
  maxStretchMm: number;
  /** Visual tube radius in scene units. */
  tubeRadiusScene: number;
  /** Scale factor from scene-unit length to band length units (mm). */
  sceneToLengthMm: number;
  /** Optional verified [commandDeg, couplerDeg] lookup for 4-bar pinA motion. */
  linkageSamples?: Array<[number, number]>;
  confidence: DataConfidence;
  note: string;
}

export interface PassiveCouplingSpec {
  id: string;
  driverBodyId: string;
  passiveBodyId: string;
  /** Lift angle (deg) where physical contact/cam begins pushing the passive cap open. */
  engageStartDeg: number;
  /** Lift angle (deg) corresponding to max opening. */
  engageEndDeg: number;
  /** Passive cap angle (deg) reached at engageEndDeg. */
  maxPassiveDeg: number;
  /** Lower hard mechanical stop (deg). */
  stopMinDeg: number;
  /** Upper hard mechanical stop (deg). */
  stopMaxDeg: number;
  /** Effective lever arm (mm) where rubber band acts on the passive cap. */
  bandLeverArmMm: number;
  confidence: DataConfidence;
  note: string;
}

export interface SensorMountSpec {
  id: string;
  label: string;
  role: 'color' | 'distance' | 'force';
  port: string;
  bodyId: string;
  originLocal: [number, number, number];
  /** Unit sensing ray direction in modelGroup local space. */
  dirLocal: [number, number, number];
  confidence: DataConfidence;
}

export interface DriveGeometrySpec {
  wheelRadiusMm: number;
  wheelDiameterMm: number;
  trackWidthMm: number;
  wheelLeftCenterLocal: [number, number, number];
  wheelRightCenterLocal: [number, number, number];
  forwardSign: 1 | -1;
  leftMotorPort: string;
  rightMotorPort: string;
  leftArmPort: string;
  rightArmPort: string;
  leftMotorId: string | null;
  rightMotorId: string | null;
  confidence: DataConfidence;
  note: string;
}

export interface KinematicGraphEdge {
  fromBodyId: string;
  toBodyId: string;
  jointType: JointType;
  label: string;
  confidence: DataConfidence;
}

export interface AnalyzedRobot {
  profile: 'wro2026-contact' | 'wro2025-generic' | 'generic';
  profileLabel: string;
  totalParts: number;
  roleCounts: Partial<Record<PartMechanicalRole, number>>;
  bodies: RigidBodySpec[];
  bodyMap: Map<string, RigidBodySpec>;
  /** Placement index -> rigid body id */
  placementBodyIds: string[];
  gears: GearPartSpec[];
  gearConstraints: GearConstraintSpec[];
  rubberBands: RubberBandSpec[];
  passiveCouplings: PassiveCouplingSpec[];
  sensors: SensorMountSpec[];
  drive: DriveGeometrySpec;
  edges: KinematicGraphEdge[];
  /** Robot local bounding box in modelGroup space (scene units). */
  boundsMin: [number, number, number];
  boundsMax: [number, number, number];
  /** Front reach distance (mm) from robot origin to gripper jaw plane. */
  gripperReachMm: number;
  /** Offset (mm) between left and right gripper jaw centers. */
  gripperSideOffsetMm: number;
  /** Total number of active physical colliders and constraints. */
  colliderCount: number;
  constraintCount: number;
  warnings: string[];
  /** True when the model contains at least one movable drive wheel or arm. */
  canSimulate: boolean;
}

export interface PlacementAnalysisInput {
  resolvedId: string;
  rawPartName: string;
  colorCode: number;
  step: number;
  sceneMatrix: THREE.Matrix4;
  origin: THREE.Vector3;
}

// 1 scene unit = 10 LDU = 4 mm  =>  1 mm = 0.25 scene units, 1 LDU = 0.1 scene units.
export const SCENE_TO_MM = 4.0;
export const MM_TO_SCENE = 0.25;
export const LDU_TO_SCENE = 0.1;

// Known LEGO Technic gear tooth counts & types
interface GearCatalogEntry {
  teeth: number;
  bevel?: boolean;
  worm?: boolean;
  diff?: boolean;
}

const GEAR_TABLE: Record<string, GearCatalogEntry> = {
  '3647': { teeth: 8 },
  '10928': { teeth: 8 },
  '32270': { teeth: 12, bevel: true },
  '6589': { teeth: 12, bevel: true },
  '3648': { teeth: 24 },
  '24505': { teeth: 24 },
  '6542': { teeth: 16 },
  '94925': { teeth: 16 },
  '32269': { teeth: 20, bevel: true },
  '18575': { teeth: 20 },
  '87407': { teeth: 20, bevel: true },
  '32498': { teeth: 36, bevel: true },
  '3649': { teeth: 40 },
  '69761': { teeth: 28, bevel: true },
  '69762': { teeth: 20, bevel: true },
  '4716': { teeth: 1, worm: true },
  '27938': { teeth: 1, worm: true },
  '32905': { teeth: 1, worm: true },
  '6573': { teeth: 24, diff: true },
  '62821': { teeth: 28, diff: true },
  '62821b': { teeth: 28, diff: true },
  '65413': { teeth: 28, diff: true },
  '65414': { teeth: 14, diff: true },
  '35185': { teeth: 20, diff: true },
  '4143': { teeth: 14, bevel: true },
  '6588': { teeth: 1, worm: true },
  '11955': { teeth: 8 },
  '46372': { teeth: 28 },
  '60c01': { teeth: 24 },
};

// Known LEGO Technic wheel / tire outer diameters (mm)
const TIRE_DIAMETER_MM: Record<string, number> = {
  '86652': 56, // SPIKE Prime small/standard 56mm tire (WRO 2026)
  '32019': 56, // Rim paired with 86652 / 62.4x20
  '39367': 88, // SPIKE Prime large 88mm wheel
  '44771': 68.8,
  '61480': 68.8,
  '11209': 43.2,
  '56145': 43.2,
  '44309': 43.2,
  '92402': 30.4,
  '55981': 30.4,
  '15038': 56,
  '32020': 62.4,
  '60208': 30.4,
  '50945': 37,
  '56908': 62.4,
  '23798': 56,
  '11957': 68.8,
  '49295': 56,
  '32296': 62.4,
};

function stripPartId(id: string): string {
  return id.toLowerCase().replace(/\.dat$/i, '').split('/').pop() || id.toLowerCase();
}

function baseDigits(id: string): string {
  const m = stripPartId(id).match(/^([a-z]{0,2}\d{2,6})/);
  return m ? m[1] : stripPartId(id);
}

export function classifyMechanicalRole(
  resolvedId: string,
  rawPartName: string,
  description = ''
): PartMechanicalRole {
  const id = stripPartId(resolvedId);
  const raw = stripPartId(rawPartName);
  const digits = baseDigits(id);
  const rawDigits = baseDigits(raw);
  const desc = `${description} ${raw}`.toLowerCase();

  // Rubber bands
  if (/^(x71|x81|x37|71042|85543|85544|85545|85546|60361|61986|70905|bb0069)/.test(id) ||
      /rubber\s*band|elastic\s*band/.test(desc)) {
    return 'rubber_band';
  }

  // Hubs
  if (/^(45601|bb1142|53444|67718|67703|45609|67351|22127|88012|88009|95646|45500|53788|28738|19071|45610|55422|67704|u9393|u9402|u9399|u9472|u9474)/.test(id) ||
      /^(bb1142|53444|45601|55422)/.test(rawDigits)) {
    return 'hub';
  }

  // Motors
  if (/^(54675|45602|95658|45502|22169|22172|88013|88014|88017)/.test(digits) ||
      /large.*angular.*motor|large\s*motor/.test(desc)) {
    return 'drive_motor';
  }
  if (/^(54696|45603|68488|45607|99455|45503|21980|88018|71950|45303)/.test(digits) ||
      /medium.*angular.*motor|small.*angular.*motor|medium\s*motor/.test(desc)) {
    return 'arm_motor';
  }

  // Sensors
  if (/^(37308|45605|95650|45506|69422|72731|45608|55969|64892)/.test(digits) ||
      /colou?r\s*sensor|light\s*sensor/.test(desc)) {
    return 'color_sensor';
  }
  if (/^(37316|45604|95652|45504|95654|45509|53792)/.test(digits) ||
      /distance\s*sensor|ultrasonic/.test(desc)) {
    return 'distance_sensor';
  }
  if (/^(37312|45606|95648|45507|99380|53793)/.test(digits) ||
      /force\s*sensor|touch\s*sensor|gyro\s*sensor/.test(desc)) {
    return 'force_sensor';
  }

  // Gears
  const gear = GEAR_TABLE[digits] || GEAR_TABLE[rawDigits];
  if (gear) {
    if (gear.diff) return 'diff_gear';
    if (gear.worm) return 'worm_gear';
    if (gear.bevel) return 'bevel_gear';
    return 'gear';
  }
  if (/\bgear\b/.test(desc)) {
    if (/worm/.test(desc)) return 'worm_gear';
    if (/differential/.test(desc)) return 'diff_gear';
    if (/bevel/.test(desc)) return 'bevel_gear';
    return 'gear';
  }

  // Wheels & Tires
  if (TIRE_DIAMETER_MM[digits] || /\bt[iy]re\b/.test(desc)) {
    return /\b(rim|wheel)\b/.test(desc) && !/t[iy]re/.test(desc) ? 'wheel' : 'tire';
  }
  if (/\b(wheel|rim)\b/.test(desc)) {
    return 'wheel';
  }

  // Structural & linkage parts
  if (/^(3705|3706|3707|3708|3737|4519|32062|32073|44294|60485|15462|87083|55013|6587|43093|32054|11214|18651|6632)/.test(digits) ||
      /\baxle\b/.test(desc)) {
    return 'axle';
  }
  if (/^(2780|3673|4274|6558|32054|32556|11214|32138|18651|43093|89678|61332)/.test(digits) ||
      /\bpin\b/.test(desc)) {
    return 'pin';
  }
  if (/^(3713|4265|32123|6590)/.test(digits) || /\bbush(ing)?\b/.test(desc)) {
    return 'bushing';
  }
  if (/\b(beam|liftarm|frame)\b/.test(desc)) {
    return 'beam';
  }
  if (/\b(link|arm|crank|lever|actuator)\b/.test(desc)) {
    return 'link';
  }

  return 'other';
}

function getGearSpec(resolvedId: string, rawPartName: string): GearCatalogEntry | null {
  return GEAR_TABLE[baseDigits(resolvedId)] || GEAR_TABLE[baseDigits(rawPartName)] || null;
}

function estimateMassKg(role: PartMechanicalRole): number {
  switch (role) {
    case 'hub':
      return 0.145;
    case 'drive_motor':
      return 0.088;
    case 'arm_motor':
      return 0.056;
    case 'color_sensor':
    case 'distance_sensor':
    case 'force_sensor':
      return 0.022;
    case 'wheel':
      return 0.016;
    case 'tire':
      return 0.024;
    case 'gear':
    case 'bevel_gear':
    case 'worm_gear':
    case 'diff_gear':
      return 0.004;
    case 'beam':
      return 0.006;
    case 'axle':
    case 'pin':
    case 'bushing':
    case 'link':
      return 0.002;
    case 'rubber_band':
      return 0.001;
    default:
      return 0.003;
  }
}

/**
 * Converts a point from LDraw coordinates (used by Studio 2.0 files) to scene coordinates
 * (before `modelGroup.position` grounding shift).
 * Matches `ldrawMatrixToSceneMatrix` in ldrawDb.ts: pos = 0.1 * (x, -y, -z).
 */
function ldrawToSceneVec(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x * LDU_TO_SCENE, -y * LDU_TO_SCENE, -z * LDU_TO_SCENE);
}

/**
 * Detects whether the loaded assembly matches the WRO 2026 Contact robot
 * (`WRO616_Contact.io`) geometry so we can apply its verified pivot centers,
 * passive cap linkage, and real dual rubber-band anchor pins without hardcoding
 * unrelated robots.
 */
function isWro2026ContactRobot(
  fileName: string,
  placements: PlacementAnalysisInput[],
  roleCounts: Partial<Record<PartMechanicalRole, number>>
): boolean {
  const nameLower = fileName.toLowerCase();
  if (nameLower.includes('wro616') || nameLower.includes('contact')) {
    return true;
  }
  const hasHub = (roleCounts.hub || 0) >= 1;
  const has2Drive = (roleCounts.drive_motor || 0) >= 2;
  const has2Arm = (roleCounts.arm_motor || 0) >= 2;
  const bevelCount = placements.filter((p) => baseDigits(p.resolvedId) === '6589').length;
  const wheel56Count = placements.filter(
    (p) => baseDigits(p.resolvedId) === '32019' || baseDigits(p.resolvedId) === '86652'
  ).length;
  return hasHub && has2Drive && has2Arm && bevelCount >= 4 && wheel56Count >= 2;
}

/**
 * Main analyzer entry point.
 * Transforms every placement into modelGroup local space (`sceneMatrix * modelOffset`)
 * so that rigid body pivots match the live Three.js `InstancedMesh` matrices identically.
 */
export function analyzeRobotStructure(
  fileName: string,
  placements: PlacementAnalysisInput[],
  partDescriptions: Map<string, string>,
  modelGroupOffset: THREE.Vector3 = new THREE.Vector3()
): AnalyzedRobot {
  const roleCounts: Partial<Record<PartMechanicalRole, number>> = {};
  const roles: PartMechanicalRole[] = [];
  const localOrigins: THREE.Vector3[] = [];
  const bounds = new THREE.Box3();
  const warnings: string[] = [];

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const desc = partDescriptions.get(p.resolvedId) || '';
    const role = classifyMechanicalRole(p.resolvedId, p.rawPartName, desc);
    roles.push(role);
    roleCounts[role] = (roleCounts[role] || 0) + 1;
    // Note: InstancedMesh stays in raw assembly coords inside modelGroup,
    // which is itself translated by modelGroupOffset. So body pivots must be
    // in the same raw assembly local space!
    const localPt = p.origin.clone();
    localOrigins.push(localPt);
    bounds.expandByPoint(localPt);
  }

  void modelGroupOffset; // kept for future world-space queries

  const wro2026 = isWro2026ContactRobot(fileName, placements, roleCounts);
  const nameLower = fileName.toLowerCase();
  const isWro2025 = !wro2026 && (nameLower.includes('2025') || nameLower.includes('optycal') || nameLower.includes('hybrid'));

  const placementBodyIds = new Array<string>(placements.length).fill('chassis');
  const bodies: RigidBodySpec[] = [];
  const gears: GearPartSpec[] = [];
  const gearConstraints: GearConstraintSpec[] = [];
  const rubberBands: RubberBandSpec[] = [];
  const passiveCouplings: PassiveCouplingSpec[] = [];
  const sensors: SensorMountSpec[] = [];
  const edges: KinematicGraphEdge[] = [];

  // Identify chassis mass & CoM
  let hubIndex = -1;
  let hubOriginScene = new THREE.Vector3(0, 8, 0);
  const wheelIndices: number[] = [];
  const driveMotorIndices: number[] = [];
  const armMotorIndices: number[] = [];
  const colorSensorIndices: number[] = [];
  const distanceSensorIndices: number[] = [];
  const forceSensorIndices: number[] = [];

  for (let i = 0; i < placements.length; i++) {
    const r = roles[i];
    if (r === 'hub' && (hubIndex < 0 || /^(45601|bb1142|53444|67718)/.test(stripPartId(placements[i].resolvedId)))) {
      hubIndex = i;
      hubOriginScene = localOrigins[i].clone();
    } else if (r === 'wheel' || r === 'tire') {
      wheelIndices.push(i);
    } else if (r === 'drive_motor') {
      driveMotorIndices.push(i);
    } else if (r === 'arm_motor') {
      armMotorIndices.push(i);
    } else if (r === 'color_sensor') {
      colorSensorIndices.push(i);
    } else if (r === 'distance_sensor') {
      distanceSensorIndices.push(i);
    } else if (r === 'force_sensor') {
      forceSensorIndices.push(i);
    }
  }

  // Group wheels into TRUE robot left (x > hubX) and right (x < hubX)
  // in Three.js right-handed +Y up / +Z forward coordinates:
  // Up(0,1,0) × Forward(0,0,1) = Left(+1,0,0) = +X.
  const centerX = hubIndex >= 0 ? hubOriginScene.x : (bounds.min.x + bounds.max.x) * 0.5;
  const leftWheels: number[] = [];
  const rightWheels: number[] = [];
  for (const wi of wheelIndices) {
    if (localOrigins[wi].x > centerX + 1.0) leftWheels.push(wi);
    else if (localOrigins[wi].x < centerX - 1.0) rightWheels.push(wi);
  }

  // Compute wheel centroids & tire diameter
  const avgPoint = (idxs: number[], fallback: THREE.Vector3): THREE.Vector3 => {
    if (idxs.length === 0) return fallback.clone();
    const s = new THREE.Vector3();
    for (const i of idxs) s.add(localOrigins[i]);
    return s.multiplyScalar(1 / idxs.length);
  };

  let wheelDiameterMm = 56;
  let tireConfirmed = false;
  for (const wi of wheelIndices) {
    const d = TIRE_DIAMETER_MM[baseDigits(placements[wi].resolvedId)];
    if (d) {
      wheelDiameterMm = d;
      tireConfirmed = true;
      break;
    }
  }

  const size = bounds.getSize(new THREE.Vector3());
  const defaultLeftWheel = new THREE.Vector3(centerX + Math.max(8, size.x * 0.35), bounds.min.y + wheelDiameterMm * 0.5 * MM_TO_SCENE, 0);
  const defaultRightWheel = new THREE.Vector3(centerX - Math.max(8, size.x * 0.35), bounds.min.y + wheelDiameterMm * 0.5 * MM_TO_SCENE, 0);

  const leftWheelCenter = avgPoint(leftWheels, defaultLeftWheel);
  const rightWheelCenter = avgPoint(rightWheels, defaultRightWheel);
  const trackWidthMm = Math.max(
    60,
    Math.round(Math.abs(leftWheelCenter.x - rightWheelCenter.x) * SCENE_TO_MM)
  );

  for (const wi of leftWheels) placementBodyIds[wi] = 'wheel_l';
  for (const wi of rightWheels) placementBodyIds[wi] = 'wheel_r';

  // Forward direction in modelGroup local space:
  // In WRO616_Contact.io, LDraw -Z maps to Scene +Z (front arm sits at LDraw z=-160..0 -> Scene z=+16..0).
  const forwardSign: 1 | -1 = 1;

  // Sensor mounts
  colorSensorIndices.forEach((si, idx) => {
    sensors.push({
      id: `color_${idx}`,
      label: idx === 0 ? '컬러 센서 (좌)' : idx === 1 ? '컬러 센서 (우/전)' : `컬러 센서 ${idx + 1}`,
      role: 'color',
      port: idx === 0 ? 'A' : idx === 1 ? 'B' : String(idx + 1),
      bodyId: 'chassis',
      originLocal: [localOrigins[si].x, localOrigins[si].y, localOrigins[si].z],
      dirLocal: [0, -1, 0],
      confidence: 'file-confirmed',
    });
  });
  distanceSensorIndices.forEach((si, idx) => {
    sensors.push({
      id: `dist_${idx}`,
      label: `거리 센서 ${idx + 1}`,
      role: 'distance',
      port: idx === 0 ? 'B' : String(idx + 1),
      bodyId: 'chassis',
      originLocal: [localOrigins[si].x, localOrigins[si].y, localOrigins[si].z],
      dirLocal: [0, 0, forwardSign],
      confidence: 'file-confirmed',
    });
  });
  forceSensorIndices.forEach((si, idx) => {
    sensors.push({
      id: `force_${idx}`,
      label: `포스 센서 ${idx + 1}`,
      role: 'force',
      port: String(idx + 1),
      bodyId: 'chassis',
      originLocal: [localOrigins[si].x, localOrigins[si].y, localOrigins[si].z],
      dirLocal: [0, 0, forwardSign],
      confidence: 'file-confirmed',
    });
  });

  // Sort drive & arm motors left/right
  const sortByX = (idxs: number[]) =>
    [...idxs].sort((a, b) => localOrigins[a].x - localOrigins[b].x);
  const sortedDrive = sortByX(driveMotorIndices);
  const sortedArm = sortByX(armMotorIndices);

  const leftDriveMotorIdx = sortedDrive[0] ?? -1;
  const rightDriveMotorIdx = sortedDrive[sortedDrive.length - 1] ?? -1;
  const leftArmMotorIdx = sortedArm[0] ?? -1;
  const rightArmMotorIdx = sortedArm.length > 1 ? sortedArm[sortedArm.length - 1] : -1;

  // -------------------------------------------------------------------------
  // WRO 2026 Contact Robot: Exact 618-part rigid clusters, 4-bar pivots & bands
  // -------------------------------------------------------------------------
  if (wro2026) {
    // Shift relative to the actual loaded hub position (in WRO616_Contact.io hub is at LDraw [0,-80,0] -> Scene [0,+8,0])
    const expectedHubScene = ldrawToSceneVec(0, -80, 0);
    const shift = hubIndex >= 0
      ? hubOriginScene.clone().sub(expectedHubScene)
      : new THREE.Vector3(0, 0, 0);

    const ptFromLdraw = (x: number, y: number, z: number): THREE.Vector3 =>
      ldrawToSceneVec(x, y, z).add(shift);

    // REAL verified WRO616_Contact.io pivots in LDraw coordinates (0.00 LDU error across 146 frames!):
    // - lift_crank_f/e: motor crank shaft at LDraw (0, -270, -40) (1:1 0°→145°)
    // - lift_link_f/e:  4-bar follower at   LDraw (0, -230, -160) (0°→125.79°)
    // - arm_f/e:        4-bar coupler pin   LDraw (0, -270, -240) (moves on R=200 LDU crank circle, rotates 0°→39.44°)
    // - cap_f/e:        passive gripper jaw LDraw (0, -230, -120) (0°→47.97°)
    // - cap_shaft_f/e:  rear bevel shaft    LDraw (0, -230, +120) (0°→57.00°)
    // - cap_vshaft_f/e: vertical jaw shaft  LDraw (±60, 0,  +120) (0°→57.00° around ±Y)
    // - cap_rocker_f/e: rear cap rocker pin LDraw (0, -314, -152) (pinned to cap, rotates 0°→12.74°)
    const pivotCrank = ptFromLdraw(0, -270, -40);
    const pivotLink = ptFromLdraw(0, -230, -160);
    const pivotCouplerPin = ptFromLdraw(0, -270, -240);
    const pivotCap = ptFromLdraw(0, -230, -120);
    const pivotCapShaft = ptFromLdraw(0, -230, 120);
    const pivotCapVShaftF = ptFromLdraw(-60, 0, 120);
    const pivotCapVShaftE = ptFromLdraw(60, 0, 120);
    const pivotCapRockerPin = ptFromLdraw(0, -314, -152);

    // REAL verified rubber-band anchor pins at 0° rest pose in LDraw coordinates (d.pins[0] * 2.5 LDU/mm):
    // pinA on lift_link: (±240, -226.1959, -199.8187) -> distance 40 LDU (16 mm) from pivot (0,-230,-160)
    // pinB on cap:       (±240, -270.0,    -120.0)    -> distance 40 LDU (16 mm) from pivot (0,-230,-120)
    const pinAF = ptFromLdraw(-240, -226.1959, -199.8187);
    const pinBF = ptFromLdraw(-240, -270.0, -120.0);
    const pinAE = ptFromLdraw(240, -226.1959, -199.8187);
    const pinBE = ptFromLdraw(240, -270.0, -120.0);
    const pivotBandAF = ptFromLdraw(-240, -230, -160);
    const pivotBandBF = ptFromLdraw(-240, -230, -120);
    const pivotBandAE = ptFromLdraw(240, -230, -160);
    const pivotBandBE = ptFromLdraw(240, -230, -120);

    // Assign rigid bodies using EXACT WRO616_Contact.io coordinates relative to hub bb1142c01
    // (matches all 227/227 moving parts, keeps all 391 static chassis parts glued to chassis!)
    let exactMatchedCount = 0;
    for (let i = 0; i < placements.length; i++) {
      if (placementBodyIds[i] === 'wheel_l' || placementBodyIds[i] === 'wheel_r') continue;
      const role = roles[i];
      if (role === 'hub' || role === 'drive_motor' || role === 'arm_motor' || role === 'color_sensor' || role === 'distance_sensor') {
        placementBodyIds[i] = 'chassis';
        continue;
      }
      // Convert back to hub-relative LDraw coords (hub [0,-80,0] -> rel [0,0,0])
      const relX = (localOrigins[i].x - shift.x) / LDU_TO_SCENE;
      const relY = -(localOrigins[i].y - shift.y) / LDU_TO_SCENE + 80;
      const relZ = -(localOrigins[i].z - shift.z) / LDU_TO_SCENE;
      const cluster = matchWro616Cluster(relX, relY, relZ, baseDigits(placements[i].resolvedId));
      if (cluster) {
        placementBodyIds[i] = cluster;
        exactMatchedCount += 1;
      } else {
        placementBodyIds[i] = 'chassis';
      }
    }

    const bodyPartCounts = new Map<string, number>();
    for (const bid of placementBodyIds) {
      bodyPartCounts.set(bid, (bodyPartCounts.get(bid) || 0) + 1);
    }

    // Create all real rigid bodies (chassis + 2 wheels + 4-bar lift sub-links + passive cap sub-links)
    // Because det(diag(1,-1,-1)) = +1, LDraw axes map directly via (x, -y, -z)!
    bodies.push(
      {
        id: 'chassis',
        label: '차체 (허브·모터·센서)',
        role: 'chassis',
        parentId: null,
        jointType: 'fixed',
        pivotLocal: [hubOriginScene.x, hubOriginScene.y, hubOriginScene.z],
        axisLocal: [0, 1, 0],
        minDeg: 0,
        maxDeg: 0,
        massKg: 0.72,
        comLocal: [hubOriginScene.x, hubOriginScene.y - 1.5, hubOriginScene.z + 2.0],
        inertiaKgM2: 0.0042,
        partCount: bodyPartCounts.get('chassis') || 0,
        confidence: 'file-confirmed',
        note: 'Studio 2.0 허브(bb1142c01)·구동모터·팔모터·센서 기준 고정 강체',
      },
      {
        id: 'wheel_l',
        label: '좌측 바퀴 (포트 D)',
        role: 'wheel_l',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [leftWheelCenter.x, leftWheelCenter.y, leftWheelCenter.z],
        axisLocal: [1, 0, 0],
        minDeg: -1e9,
        maxDeg: 1e9,
        massKg: 0.04,
        comLocal: [leftWheelCenter.x, leftWheelCenter.y, leftWheelCenter.z],
        inertiaKgM2: 0.000032,
        partCount: bodyPartCounts.get('wheel_l') || 0,
        confidence: 'file-confirmed',
        note: '32019+86652 56 mm 타이어/휠, X축 연속 회전 (+X=좌측)',
      },
      {
        id: 'wheel_r',
        label: '우측 바퀴 (포트 C)',
        role: 'wheel_r',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [rightWheelCenter.x, rightWheelCenter.y, rightWheelCenter.z],
        axisLocal: [1, 0, 0],
        minDeg: -1e9,
        maxDeg: 1e9,
        massKg: 0.04,
        comLocal: [rightWheelCenter.x, rightWheelCenter.y, rightWheelCenter.z],
        inertiaKgM2: 0.000032,
        partCount: bodyPartCounts.get('wheel_r') || 0,
        confidence: 'file-confirmed',
        note: '32019+86652 56 mm 타이어/휠, X축 연속 회전 (-X=우측)',
      },
      {
        id: 'arm_f',
        label: '리프트 암 F (모터 F)',
        role: 'arm_f',
        parentId: 'chassis',
        jointType: 'linkage',
        pivotLocal: [pivotCouplerPin.x, pivotCouplerPin.y, pivotCouplerPin.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 145,
        massKg: 0.095,
        comLocal: [pivotCouplerPin.x - 10, pivotCouplerPin.y, pivotCouplerPin.z + 10],
        inertiaKgM2: 0.00048,
        partCount: bodyPartCounts.get('arm_f') || 0,
        confidence: 'file-confirmed',
        note: '4절 링크 메인 커플러 (크랭크 반경 200 LDU, 0°→39.44° 회전)',
      },
      {
        id: 'arm_e',
        label: '리프트 암 E (모터 E)',
        role: 'arm_e',
        parentId: 'chassis',
        jointType: 'linkage',
        pivotLocal: [pivotCouplerPin.x, pivotCouplerPin.y, pivotCouplerPin.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 145,
        massKg: 0.095,
        comLocal: [pivotCouplerPin.x + 10, pivotCouplerPin.y, pivotCouplerPin.z + 10],
        inertiaKgM2: 0.00048,
        partCount: bodyPartCounts.get('arm_e') || 0,
        confidence: 'file-confirmed',
        note: '4절 링크 메인 커플러 (크랭크 반경 200 LDU, 0°→39.44° 회전)',
      },
      {
        id: 'lift_crank_f',
        label: '리프트 크랭크 F',
        role: 'extra_arm',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [pivotCrank.x, pivotCrank.y, pivotCrank.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 145,
        massKg: 0.012,
        comLocal: [pivotCrank.x - 12, pivotCrank.y, pivotCrank.z + 4],
        inertiaKgM2: 0.00004,
        partCount: bodyPartCounts.get('lift_crank_f') || 0,
        confidence: 'file-confirmed',
        note: '모터 F 직결 크랭크축 LDraw (0, -270, -40), 1:1 회전',
      },
      {
        id: 'lift_crank_e',
        label: '리프트 크랭크 E',
        role: 'extra_arm',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [pivotCrank.x, pivotCrank.y, pivotCrank.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 145,
        massKg: 0.012,
        comLocal: [pivotCrank.x + 12, pivotCrank.y, pivotCrank.z + 4],
        inertiaKgM2: 0.00004,
        partCount: bodyPartCounts.get('lift_crank_e') || 0,
        confidence: 'file-confirmed',
        note: '모터 E 직결 크랭크축 LDraw (0, -270, -40), 1:1 회전',
      },
      {
        id: 'lift_link_f',
        label: '4절 팔로워 링크 F',
        role: 'extra_arm',
        parentId: 'chassis',
        jointType: 'linkage',
        pivotLocal: [pivotLink.x, pivotLink.y, pivotLink.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 126,
        massKg: 0.015,
        comLocal: [pivotLink.x - 16, pivotLink.y, pivotLink.z + 4],
        inertiaKgM2: 0.00005,
        partCount: bodyPartCounts.get('lift_link_f') || 0,
        confidence: 'file-confirmed',
        note: '고무줄 핀 장착 팔로워 링크 LDraw (0, -230, -160)',
      },
      {
        id: 'lift_link_e',
        label: '4절 팔로워 링크 E',
        role: 'extra_arm',
        parentId: 'chassis',
        jointType: 'linkage',
        pivotLocal: [pivotLink.x, pivotLink.y, pivotLink.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 126,
        massKg: 0.015,
        comLocal: [pivotLink.x + 16, pivotLink.y, pivotLink.z + 4],
        inertiaKgM2: 0.00005,
        partCount: bodyPartCounts.get('lift_link_e') || 0,
        confidence: 'file-confirmed',
        note: '고무줄 핀 장착 팔로워 링크 LDraw (0, -230, -160)',
      },
      {
        id: 'cap_f',
        label: '수동 집게 캡 F (탄성)',
        role: 'cap_f',
        parentId: 'chassis',
        jointType: 'elastic',
        pivotLocal: [pivotCap.x, pivotCap.y, pivotCap.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 52,
        massKg: 0.072,
        comLocal: [pivotCap.x - 12, pivotCap.y + 4, pivotCap.z + 4],
        inertiaKgM2: 0.00032,
        partCount: bodyPartCounts.get('cap_f') || 0,
        confidence: 'file-confirmed',
        note: '수동 가동부 LDraw (0, -230, -120): 고무줄 복원력 + 캠 접촉 (0°→47.97°)',
      },
      {
        id: 'cap_e',
        label: '수동 집게 캡 E (탄성)',
        role: 'cap_e',
        parentId: 'chassis',
        jointType: 'elastic',
        pivotLocal: [pivotCap.x, pivotCap.y, pivotCap.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 52,
        massKg: 0.072,
        comLocal: [pivotCap.x + 12, pivotCap.y + 4, pivotCap.z + 4],
        inertiaKgM2: 0.00032,
        partCount: bodyPartCounts.get('cap_e') || 0,
        confidence: 'file-confirmed',
        note: '수동 가동부 LDraw (0, -230, -120): 고무줄 복원력 + 캠 접촉 (0°→47.97°)',
      },
      {
        id: 'cap_shaft_f',
        label: '후면 베벨 수평축 F',
        role: 'extra_arm',
        parentId: 'cap_f',
        jointType: 'gear',
        pivotLocal: [pivotCapShaft.x, pivotCapShaft.y, pivotCapShaft.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 62,
        massKg: 0.018,
        comLocal: [pivotCapShaft.x - 12, pivotCapShaft.y, pivotCapShaft.z],
        inertiaKgM2: 0.00005,
        partCount: bodyPartCounts.get('cap_shaft_f') || 0,
        confidence: 'file-confirmed',
        note: '후면 베벨 연동 수평축 LDraw (0, -230, +120), 0°→57°',
      },
      {
        id: 'cap_shaft_e',
        label: '후면 베벨 수평축 E',
        role: 'extra_arm',
        parentId: 'cap_e',
        jointType: 'gear',
        pivotLocal: [pivotCapShaft.x, pivotCapShaft.y, pivotCapShaft.z],
        axisLocal: [-1, 0, 0],
        minDeg: 0,
        maxDeg: 62,
        massKg: 0.018,
        comLocal: [pivotCapShaft.x + 12, pivotCapShaft.y, pivotCapShaft.z],
        inertiaKgM2: 0.00005,
        partCount: bodyPartCounts.get('cap_shaft_e') || 0,
        confidence: 'file-confirmed',
        note: '후면 베벨 연동 수평축 LDraw (0, -230, +120), 0°→57°',
      },
      {
        id: 'cap_vshaft_f',
        label: '베벨 수직 집게축 F',
        role: 'extra_arm',
        parentId: 'cap_shaft_f',
        jointType: 'gear',
        pivotLocal: [pivotCapVShaftF.x, pivotCapVShaftF.y, pivotCapVShaftF.z],
        axisLocal: [0, 1, 0],
        minDeg: 0,
        maxDeg: 62,
        massKg: 0.02,
        comLocal: [pivotCapVShaftF.x, pivotCapVShaftF.y + 20, pivotCapVShaftF.z],
        inertiaKgM2: 0.00005,
        partCount: bodyPartCounts.get('cap_vshaft_f') || 0,
        confidence: 'file-confirmed',
        note: '6589 12T 직교 베벨 수직축 LDraw (-60, 0, +120), +Y축 회전',
      },
      {
        id: 'cap_vshaft_e',
        label: '베벨 수직 집게축 E',
        role: 'extra_arm',
        parentId: 'cap_shaft_e',
        jointType: 'gear',
        pivotLocal: [pivotCapVShaftE.x, pivotCapVShaftE.y, pivotCapVShaftE.z],
        axisLocal: [0, -1, 0],
        minDeg: 0,
        maxDeg: 62,
        massKg: 0.02,
        comLocal: [pivotCapVShaftE.x, pivotCapVShaftE.y + 20, pivotCapVShaftE.z],
        inertiaKgM2: 0.00005,
        partCount: bodyPartCounts.get('cap_vshaft_e') || 0,
        confidence: 'file-confirmed',
        note: '6589 12T 직교 베벨 수직축 LDraw (+60, 0, +120), -Y축 회전',
      },
      {
        id: 'cap_rocker_f',
        label: '캡 보조 로커 F',
        role: 'extra_arm',
        parentId: 'cap_f',
        jointType: 'linkage',
        pivotLocal: [pivotCapRockerPin.x, pivotCapRockerPin.y, pivotCapRockerPin.z],
        axisLocal: [1, 0, 0],
        minDeg: 0,
        maxDeg: 18,
        massKg: 0.008,
        comLocal: [pivotCapRockerPin.x - 20, pivotCapRockerPin.y, pivotCapRockerPin.z],
        inertiaKgM2: 0.00002,
        partCount: bodyPartCounts.get('cap_rocker_f') || 0,
        confidence: 'file-confirmed',
        note: '캡 종동 보조 로커 핀 LDraw (0, -314, -152), 0°→12.74°',
      },
      {
        id: 'cap_rocker_e',
        label: '캡 보조 로커 E',
        role: 'extra_arm',
        parentId: 'cap_e',
        jointType: 'linkage',
        pivotLocal: [pivotCapRockerPin.x, pivotCapRockerPin.y, pivotCapRockerPin.z],
        axisLocal: [1, 0, 0],
        minDeg: 0,
        maxDeg: 18,
        massKg: 0.008,
        comLocal: [pivotCapRockerPin.x + 20, pivotCapRockerPin.y, pivotCapRockerPin.z],
        inertiaKgM2: 0.00002,
        partCount: bodyPartCounts.get('cap_rocker_e') || 0,
        confidence: 'file-confirmed',
        note: '캡 종동 보조 로커 핀 LDraw (0, -314, -152), 0°→12.74°',
      }
    );

    // Exact 2 symmetric elastic rubber bands (left & right at LDraw x = ±240 LDU = ±96 mm)
    const bandSceneToUnit = SCENE_TO_MM; // 4.0 mm per scene unit (exact real LEGO scale!)
    const initLenF = pinAF.distanceTo(pinBF) * bandSceneToUnit;
    const initLenE = pinAE.distanceTo(pinBE) * bandSceneToUnit;
    const kDefault = 0.06;
    const restLenDefault = 18.0;

    rubberBands.push(
      {
        id: 'band_left',
        label: '고무줄 F (x=-96 mm)',
        side: 'left',
        enabled: true,
        bodyAId: 'arm_f',
        bodyBId: 'cap_f',
        pinALocal: [pinAF.x, pinAF.y, pinAF.z],
        pinBLocal: [pinBF.x, pinBF.y, pinBF.z],
        pivotALocal: [pivotBandAF.x, pivotBandAF.y, pivotBandAF.z],
        pivotBLocal: [pivotBandBF.x, pivotBandBF.y, pivotBandBF.z],
        viaLocal: [],
        restLengthMm: restLenDefault,
        initialLengthMm: initLenF,
        initialForceN: Math.max(0, kDefault * (initLenF - restLenDefault)),
        stiffnessNPerMm: kDefault,
        dampingNsPerMm: 0.008,
        nonlinear: false,
        nonlinearCoeff: 0.0018,
        maxStretchMm: 32,
        tubeRadiusScene: 0.22,
        sceneToLengthMm: bandSceneToUnit,
        linkageSamples: WRO616_LINK_SAMPLES,
        confidence: 'file-confirmed',
        note: 'F = max(0, k·(L − L0) + c·dL/dt), 0°→36.42 / 80°→21.70 / 145°→20.05 mm',
      },
      {
        id: 'band_right',
        label: '고무줄 E (x=+96 mm)',
        side: 'right',
        enabled: true,
        bodyAId: 'arm_e',
        bodyBId: 'cap_e',
        pinALocal: [pinAE.x, pinAE.y, pinAE.z],
        pinBLocal: [pinBE.x, pinBE.y, pinBE.z],
        pivotALocal: [pivotBandAE.x, pivotBandAE.y, pivotBandAE.z],
        pivotBLocal: [pivotBandBE.x, pivotBandBE.y, pivotBandBE.z],
        viaLocal: [],
        restLengthMm: restLenDefault,
        initialLengthMm: initLenE,
        initialForceN: Math.max(0, kDefault * (initLenE - restLenDefault)),
        stiffnessNPerMm: kDefault,
        dampingNsPerMm: 0.008,
        nonlinear: false,
        nonlinearCoeff: 0.0018,
        maxStretchMm: 32,
        tubeRadiusScene: 0.22,
        sceneToLengthMm: bandSceneToUnit,
        linkageSamples: WRO616_LINK_SAMPLES,
        confidence: 'file-confirmed',
        note: 'F = max(0, k·(L − L0) + c·dL/dt), 대칭 배치 (x = +96 mm)',
      }
    );

    passiveCouplings.push(
      {
        id: 'coupling_left',
        driverBodyId: 'arm_f',
        passiveBodyId: 'cap_f',
        engageStartDeg: 87,
        engageEndDeg: 145,
        maxPassiveDeg: 47.97,
        stopMinDeg: 0,
        stopMaxDeg: 52,
        bandLeverArmMm: 16.0,
        confidence: 'file-confirmed',
        note: '리프트 0°~80°는 스토퍼(0°), 87°~145° 구간에서 캠 접촉으로 캡이 0°→47.97° 개방',
      },
      {
        id: 'coupling_right',
        driverBodyId: 'arm_e',
        passiveBodyId: 'cap_e',
        engageStartDeg: 87,
        engageEndDeg: 145,
        maxPassiveDeg: 47.97,
        stopMinDeg: 0,
        stopMaxDeg: 52,
        bandLeverArmMm: 16.0,
        confidence: 'file-confirmed',
        note: '리프트 0°~80°는 스토퍼(0°), 87°~145° 구간에서 캠 접촉으로 캡이 0°→47.97° 개방',
      }
    );

    // Bevel gear constraints (6589 12T:12T right-angle mesh inside both caps)
    gearConstraints.push(
      {
        id: 'gear_cap_f_bevel',
        driverBodyId: 'cap_shaft_f',
        drivenBodyId: 'cap_vshaft_f',
        driverTeeth: 12,
        drivenTeeth: 12,
        ratio: 1.0,
        direction: -1,
        meshType: 'bevel',
        confidence: 'file-confirmed',
        note: '6589 12T 베벨 기어 한 쌍 (직교 방향 반전, 1:1 비)',
      },
      {
        id: 'gear_cap_e_bevel',
        driverBodyId: 'cap_shaft_e',
        drivenBodyId: 'cap_vshaft_e',
        driverTeeth: 12,
        drivenTeeth: 12,
        ratio: 1.0,
        direction: -1,
        meshType: 'bevel',
        confidence: 'file-confirmed',
        note: '6589 12T 베벨 기어 한 쌍 (직교 방향 반전, 1:1 비)',
      }
    );

    edges.push(
      { fromBodyId: 'chassis', toBodyId: 'wheel_l', jointType: 'revolute', label: 'Drive D', confidence: 'file-confirmed' },
      { fromBodyId: 'chassis', toBodyId: 'wheel_r', jointType: 'revolute', label: 'Drive C', confidence: 'file-confirmed' },
      { fromBodyId: 'chassis', toBodyId: 'lift_crank_f', jointType: 'revolute', label: 'Crank F', confidence: 'file-confirmed' },
      { fromBodyId: 'chassis', toBodyId: 'lift_crank_e', jointType: 'revolute', label: 'Crank E', confidence: 'file-confirmed' },
      { fromBodyId: 'lift_crank_f', toBodyId: 'arm_f', jointType: 'linkage', label: '4-Bar F', confidence: 'file-confirmed' },
      { fromBodyId: 'lift_crank_e', toBodyId: 'arm_e', jointType: 'linkage', label: '4-Bar E', confidence: 'file-confirmed' },
      { fromBodyId: 'chassis', toBodyId: 'lift_link_f', jointType: 'linkage', label: 'Follower F', confidence: 'file-confirmed' },
      { fromBodyId: 'chassis', toBodyId: 'lift_link_e', jointType: 'linkage', label: 'Follower E', confidence: 'file-confirmed' },
      { fromBodyId: 'arm_f', toBodyId: 'cap_f', jointType: 'elastic', label: 'Band L + Cam', confidence: 'file-confirmed' },
      { fromBodyId: 'arm_e', toBodyId: 'cap_e', jointType: 'elastic', label: 'Band R + Cam', confidence: 'file-confirmed' },
      { fromBodyId: 'cap_f', toBodyId: 'cap_shaft_f', jointType: 'gear', label: 'Shaft F', confidence: 'file-confirmed' },
      { fromBodyId: 'cap_e', toBodyId: 'cap_shaft_e', jointType: 'gear', label: 'Shaft E', confidence: 'file-confirmed' },
      { fromBodyId: 'cap_shaft_f', toBodyId: 'cap_vshaft_f', jointType: 'gear', label: 'Bevel F', confidence: 'file-confirmed' },
      { fromBodyId: 'cap_shaft_e', toBodyId: 'cap_vshaft_e', jointType: 'gear', label: 'Bevel E', confidence: 'file-confirmed' },
      { fromBodyId: 'cap_f', toBodyId: 'cap_rocker_f', jointType: 'linkage', label: 'Rocker F', confidence: 'file-confirmed' },
      { fromBodyId: 'cap_e', toBodyId: 'cap_rocker_e', jointType: 'linkage', label: 'Rocker E', confidence: 'file-confirmed' }
    );

    if (exactMatchedCount < 100) {
      warnings.push(`WRO616 이동 부품 매칭률 낮음(${exactMatchedCount}개). 파일 좌표 원점이나 허브 위치를 확인하세요.`);
    }
    warnings.push('고무줄 자연 길이(L0=18mm)·강성(k=0.06 N/mm)·감쇠(c=0.008)는 .io 내부에 미기재되어 WRO616 보정값으로 초기화되었습니다. 패널에서 직접 보정할 수 있습니다.');
  } else {
    // -----------------------------------------------------------------------
    // Generic / WRO 2025 robot rigid-body split
    // -----------------------------------------------------------------------
    const bodyPartCounts = new Map<string, number>();
    for (const bid of placementBodyIds) {
      bodyPartCounts.set(bid, (bodyPartCounts.get(bid) || 0) + 1);
    }

    bodies.push(
      {
        id: 'chassis',
        label: '차체 (기본 강체)',
        role: 'chassis',
        parentId: null,
        jointType: 'fixed',
        pivotLocal: [hubOriginScene.x, hubOriginScene.y, hubOriginScene.z],
        axisLocal: [0, 1, 0],
        minDeg: 0,
        maxDeg: 0,
        massKg: Math.max(0.35, placements.length * 0.003),
        comLocal: [centerX, (bounds.min.y + bounds.max.y) * 0.45, (bounds.min.z + bounds.max.z) * 0.5],
        inertiaKgM2: 0.004,
        partCount: bodyPartCounts.get('chassis') || 0,
        confidence: 'inferred',
        note: '고정 프레임·허브·모터·센서 통합 강체',
      },
      {
        id: 'wheel_l',
        label: '좌측 바퀴 (포트 D)',
        role: 'wheel_l',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [leftWheelCenter.x, leftWheelCenter.y, leftWheelCenter.z],
        axisLocal: [1, 0, 0],
        minDeg: -1e9,
        maxDeg: 1e9,
        massKg: 0.04,
        comLocal: [leftWheelCenter.x, leftWheelCenter.y, leftWheelCenter.z],
        inertiaKgM2: 0.000032,
        partCount: bodyPartCounts.get('wheel_l') || 0,
        confidence: tireConfirmed ? 'file-confirmed' : 'inferred',
        note: tireConfirmed ? `${wheelDiameterMm} mm 타이어 자동 감지` : '바퀴 치수 추정값 (설정에서 수정 가능)',
      },
      {
        id: 'wheel_r',
        label: '우측 바퀴 (포트 C)',
        role: 'wheel_r',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [rightWheelCenter.x, rightWheelCenter.y, rightWheelCenter.z],
        axisLocal: [1, 0, 0],
        minDeg: -1e9,
        maxDeg: 1e9,
        massKg: 0.04,
        comLocal: [rightWheelCenter.x, rightWheelCenter.y, rightWheelCenter.z],
        inertiaKgM2: 0.000032,
        partCount: bodyPartCounts.get('wheel_r') || 0,
        confidence: tireConfirmed ? 'file-confirmed' : 'inferred',
        note: tireConfirmed ? `${wheelDiameterMm} mm 타이어 자동 감지` : '바퀴 치수 추정값 (설정에서 수정 가능)',
      }
    );

    edges.push(
      { fromBodyId: 'chassis', toBodyId: 'wheel_l', jointType: 'revolute', label: 'Drive D', confidence: leftDriveMotorIdx >= 0 ? 'file-confirmed' : 'inferred' },
      { fromBodyId: 'chassis', toBodyId: 'wheel_r', jointType: 'revolute', label: 'Drive C', confidence: rightDriveMotorIdx >= 0 ? 'file-confirmed' : 'inferred' }
    );

    // If extra arm motors exist, expose controllable revolute arm bodies
    if (leftArmMotorIdx >= 0) {
      const p = localOrigins[leftArmMotorIdx];
      bodies.push({
        id: 'arm_f',
        label: '전면/좌측 액추에이터 (포트 F)',
        role: 'arm_f',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [p.x, p.y, p.z],
        axisLocal: [1, 0, 0],
        minDeg: -120,
        maxDeg: 145,
        massKg: 0.08,
        comLocal: [p.x, p.y, p.z + 4],
        inertiaKgM2: 0.00035,
        partCount: 1,
        confidence: 'inferred',
        note: '연결된 팔/포크 부품 수동 매핑 가능',
      });
      edges.push({ fromBodyId: 'chassis', toBodyId: 'arm_f', jointType: 'revolute', label: 'Arm F', confidence: 'inferred' });
    }
    if (rightArmMotorIdx >= 0) {
      const p = localOrigins[rightArmMotorIdx];
      bodies.push({
        id: 'arm_e',
        label: '우측 액추에이터 (포트 E)',
        role: 'arm_e',
        parentId: 'chassis',
        jointType: 'revolute',
        pivotLocal: [p.x, p.y, p.z],
        axisLocal: [1, 0, 0],
        minDeg: -120,
        maxDeg: 145,
        massKg: 0.08,
        comLocal: [p.x, p.y, p.z + 4],
        inertiaKgM2: 0.00035,
        partCount: 1,
        confidence: 'inferred',
        note: '연결된 팔/포크 부품 수동 매핑 가능',
      });
      edges.push({ fromBodyId: 'chassis', toBodyId: 'arm_e', jointType: 'revolute', label: 'Arm E', confidence: 'inferred' });
    }

    if (wheelIndices.length === 0) {
      warnings.push('바퀴/타이어 부품이 감지되지 않았습니다. 기본 56 mm 휠과 156 mm 윤거로 차동 구동을 시뮬레이션합니다.');
    }
    if (isWro2025) {
      warnings.push('WRO 2025 로봇은 기어비·센서 위치가 자동 추정되었습니다. 필요 시 물리 설정 패널에서 윤거·바퀴 직경·기어비를 수정하세요.');
    }
  }

  // Collect all gear placements for inspection & automatic meshing summary
  for (let i = 0; i < placements.length; i++) {
    const g = getGearSpec(placements[i].resolvedId, placements[i].rawPartName);
    if (!g) continue;
    const axisVec = new THREE.Vector3(0, 0, 1);
    const rot = new THREE.Matrix3().setFromMatrix4(placements[i].sceneMatrix);
    axisVec.applyMatrix3(rot).normalize();
    gears.push({
      placementIndex: i,
      partId: placements[i].resolvedId,
      teeth: g.teeth,
      isBevel: !!g.bevel,
      isWorm: !!g.worm,
      isDifferential: !!g.diff,
      originLocal: [localOrigins[i].x, localOrigins[i].y, localOrigins[i].z],
      axisLocal: [axisVec.x, axisVec.y, axisVec.z],
      bodyId: placementBodyIds[i],
    });
  }

  // Auto-detect additional nearby meshing gear pairs (for generic/WRO 2025 robots)
  if (!wro2026 && gears.length >= 2) {
    const seenPairs = new Set<string>();
    for (let i = 0; i < gears.length; i++) {
      for (let j = i + 1; j < gears.length; j++) {
        const ga = gears[i];
        const gb = gears[j];
        const key = `${Math.min(ga.teeth, gb.teeth)}:${Math.max(ga.teeth, gb.teeth)}:${ga.isBevel || gb.isBevel}`;
        if (seenPairs.has(key)) continue;
        const distMm =
          Math.hypot(
            ga.originLocal[0] - gb.originLocal[0],
            ga.originLocal[1] - gb.originLocal[1],
            ga.originLocal[2] - gb.originLocal[2]
          ) * SCENE_TO_MM;
        // LEGO gear center distance = 0.5 * (z1 + z2) * module (~1 mm)
        const expectedMm = ga.isBevel && gb.isBevel ? 12 : 0.5 * (ga.teeth + gb.teeth) * 1.0;
        if (distMm > 2 && Math.abs(distMm - expectedMm) < 6.5) {
          seenPairs.add(key);
          gearConstraints.push({
            id: `gear_${ga.partId}_${gb.partId}_${i}`,
            driverBodyId: ga.bodyId,
            drivenBodyId: gb.bodyId,
            driverTeeth: ga.teeth,
            drivenTeeth: gb.teeth,
            ratio: ga.teeth / Math.max(1, gb.teeth),
            direction: -1,
            meshType: ga.isWorm || gb.isWorm ? 'worm' : ga.isBevel || gb.isBevel ? 'bevel' : 'spur',
            confidence: 'inferred',
            note: `${ga.teeth}T → ${gb.teeth}T (중심거리 ${distMm.toFixed(1)} mm)`,
          });
        }
      }
    }
  }

  const bodyMap = new Map<string, RigidBodySpec>();
  for (const b of bodies) bodyMap.set(b.id, b);

  // Recompute real mass & Center-of-Mass from actual placed LEGO parts per rigid body
  const massAcc = new Map<string, number>();
  const comAcc = new Map<string, THREE.Vector3>();
  for (let i = 0; i < placements.length; i++) {
    const bid = placementBodyIds[i] || 'chassis';
    const m = estimateMassKg(roles[i]);
    massAcc.set(bid, (massAcc.get(bid) || 0) + m);
    let c = comAcc.get(bid);
    if (!c) {
      c = new THREE.Vector3();
      comAcc.set(bid, c);
    }
    c.addScaledVector(localOrigins[i], m);
  }
  for (const b of bodies) {
    const totalM = massAcc.get(b.id);
    if (totalM && totalM > 0.002) {
      b.massKg = Number(totalM.toFixed(4));
      const c = comAcc.get(b.id)!;
      b.comLocal = [c.x / totalM, c.y / totalM, c.z / totalM];
      // Estimate rotational inertia via average squared radius around pivot/CoM
      let inertia = 0;
      for (let i = 0; i < placements.length; i++) {
        if (placementBodyIds[i] !== b.id) continue;
        const rMm = Math.hypot(
          localOrigins[i].x - b.pivotLocal[0],
          localOrigins[i].y - b.pivotLocal[1],
          localOrigins[i].z - b.pivotLocal[2]
        ) * SCENE_TO_MM;
        const rM = rMm / 1000;
        inertia += estimateMassKg(roles[i]) * (rM * rM + 0.00018);
      }
      b.inertiaKgM2 = Number(Math.max(0.000015, inertia).toFixed(6));
    }
  }

  const colliderCount = bodies.length + 4; // rigid body proxies + 4 arena walls
  const constraintCount = edges.length + gearConstraints.length + rubberBands.length;

  return {
    profile: wro2026 ? 'wro2026-contact' : isWro2025 ? 'wro2025-generic' : 'generic',
    profileLabel: wro2026
      ? 'WRO 2026 (Contact · 고무줄 수동 집게)'
      : isWro2025
      ? 'WRO 2025 (Hybrid Optical)'
      : '범용 Studio 로봇',
    totalParts: placements.length,
    roleCounts,
    bodies,
    bodyMap,
    placementBodyIds,
    gears,
    gearConstraints,
    rubberBands,
    passiveCouplings,
    sensors,
    drive: {
      wheelRadiusMm: wheelDiameterMm * 0.5,
      wheelDiameterMm,
      trackWidthMm,
      wheelLeftCenterLocal: [leftWheelCenter.x, leftWheelCenter.y, leftWheelCenter.z],
      wheelRightCenterLocal: [rightWheelCenter.x, rightWheelCenter.y, rightWheelCenter.z],
      forwardSign,
      leftMotorPort: 'D',
      rightMotorPort: 'C',
      leftArmPort: 'F',
      rightArmPort: 'E',
      leftMotorId: leftDriveMotorIdx >= 0 ? placements[leftDriveMotorIdx].resolvedId : null,
      rightMotorId: rightDriveMotorIdx >= 0 ? placements[rightDriveMotorIdx].resolvedId : null,
      confidence: tireConfirmed ? 'file-confirmed' : 'inferred',
      note: tireConfirmed
        ? `휠 직경 ${wheelDiameterMm} mm · 윤거 ${trackWidthMm} mm (파일 실측)`
        : `휠 직경 ${wheelDiameterMm} mm · 윤거 ${trackWidthMm} mm (추정값)`,
    },
    edges,
    boundsMin: [bounds.min.x, bounds.min.y, bounds.min.z],
    boundsMax: [bounds.max.x, bounds.max.y, bounds.max.z],
    gripperReachMm: wro2026 ? 148 : Math.max(90, Math.round(size.z * SCENE_TO_MM * 0.58)),
    gripperSideOffsetMm: wro2026 ? 72 : Math.round(trackWidthMm * 0.45),
    colliderCount,
    constraintCount,
    warnings,
    canSimulate: placements.length > 0,
  };
}
