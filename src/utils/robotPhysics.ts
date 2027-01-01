import * as THREE from 'three';
import {
  AnalyzedRobot,
  MM_TO_SCENE,
  RubberBandSpec,
} from './robotKinematics';
import {
  sampleCurve,
  WRO616_CAP_ROCKER_SAMPLES,
  WRO616_CAP_SHAFT_SAMPLES,
  WRO616_COUPLER_SAMPLES,
  WRO616_LINK_SAMPLES,
} from './wro616Clusters';

/**
 * Pure-TypeScript Fixed-Timestep Multi-Body Physics Engine (480 Hz internal substeps).
 *
 * Zero DOM / WebGL dependency so it runs identically in both the live 3D viewer
 * AND headless Monte Carlo batch testing (1..100+ runs synchronously).
 *
 * Physical features:
 * - Differential-drive wheel motors with RPM, torque, back-EMF, acceleration limits,
 *   brake/coast/hold modes, stall detection, encoder counts, and Coulomb tire slip.
 * - Real unilateral elastic rubber bands: F = max(0, k*(L - L0) + c*dL/dt) with optional
 *   nonlinear stiffening curve. Zero compression force when slack (L <= L0).
 * - Passive cap rigid-body dynamics: gravity torque, damping, lower mechanical stop (0°),
 *   cam/contact opening from driven lift arm, and live clamping normal force.
 * - Real arena objects (WRO 2026 towers, blocks, walls, floor color mat & drop zones):
 *   contact push, Coulomb grip/carry (`F_grip = mu_grip * F_n`), slip & drop when
 *   accelerating too fast or spring stiffness/friction is insufficient — NEVER forced snap!
 * - Live simulated sensors (color/reflection/RGB, distance raycast, gyro, force, encoders).
 */

export type BrakeMode = 'coast' | 'brake' | 'hold';
export type ArenaPresetId = 'wro2026' | 'wro2025' | 'empty';

export interface SimConfig {
  arenaPreset: ArenaPresetId;
  /** Wheel outer diameter (mm). */
  wheelDiameterMm: number;
  /** Track width between left & right tire contact centers (mm). */
  trackWidthMm: number;
  /** Drive gear ratio (motor rev / wheel rev). */
  driveGearRatio: number;
  /** Arm gear ratio (motor rev / arm rev). */
  armGearRatio: number;
  /** Maximum motor torque (N*m). */
  motorMaxTorqueNm: number;
  /** Maximum drive motor no-load speed (RPM). */
  motorMaxRpm: number;
  /** Tire-to-mat static/kinetic friction coefficient. */
  floorFrictionMu: number;
  /** Gripper-to-tower Coulomb friction coefficient. */
  gripFrictionMu: number;
  /** Enable elastic rubber bands. */
  bandEnabled: boolean;
  /** Rubber band stiffness k (N/mm). */
  bandStiffnessNPerMm: number;
  /** Rubber band free/natural length L0 (mm). */
  bandRestLengthMm: number;
  /** Rubber band viscous damping c (N*s/mm). */
  bandDampingNsPerMm: number;
  /** Nonlinear hyperelastic stiffening tail. */
  bandNonlinear: boolean;
  /** Braking behavior when target speed = 0. */
  brakeMode: BrakeMode;
  /** Gravity acceleration (m/s^2). */
  gravityMs2: number;
  /** Stochastic noise settings (used when seed != null in Monte Carlo). */
  noiseEnabled: boolean;
  noiseWheelSlipStd: number;
  noiseBandStiffnessPct: number;
  noiseFrictionPct: number;
  noiseStartPoseMm: number;
  noiseStartYawDeg: number;
  /** Tower geometry / placement offset for WRO 2026 testing. */
  towerWidthMm: number;
  towerOffsetMm: number;
  towerInitialZMm: number;
  /** Fixed simulation outer tick (s). */
  dt: number;
  /** Physics substeps per tick (default 4 -> 480 Hz when dt = 1/120). */
  substeps: number;
}

export interface MotorChannelState {
  port: string;
  label: string;
  /** Target command in % (-100..100) for speed control or target angle (deg). */
  targetSpeedPct: number;
  targetAngleDeg: number | null;
  angleDeg: number;
  angularVelDegS: number;
  torqueNm: number;
  loadPct: number;
  stalled: boolean;
  stallTimeS: number;
}

export interface RubberBandState {
  id: string;
  label: string;
  enabled: boolean;
  /** Current world/local endpoints in modelGroup space (scene units). */
  pinAModel: [number, number, number];
  pinBModel: [number, number, number];
  lengthMm: number;
  prevLengthMm: number;
  stretchMm: number;
  lengthRateMmS: number;
  tensionN: number;
  torqueOnCapNmm: number;
  slack: boolean;
  overStretched: boolean;
}

export interface ArenaBlockState {
  id: string;
  label: string;
  colorHex: string;
  /** Center position in arena space (mm). */
  xMm: number;
  zMm: number;
  /** Bottom height above floor (mm). */
  yMm: number;
  vyMmS: number;
  vxMmS: number;
  vzMmS: number;
  yawDeg: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  massKg: number;
  /** Which gripper side is currently clamping this block via friction (null if free). */
  grippedBy: 'left' | 'right' | null;
  /** Current clamping normal force (N) from passive cap + rubber band. */
  clampForceN: number;
  /** Friction slip margin (>1 means holding firmly; <=1 means slipping/dropping). */
  gripRatio: number;
  /** True if block dropped unexpectedly during transport. */
  dropped: boolean;
  /** True if currently inside any target drop zone. */
  inZone: boolean;
  targetZoneId: string | null;
}

export interface ArenaZoneSpec {
  id: string;
  label: string;
  xMm: number;
  zMm: number;
  widthMm: number;
  depthMm: number;
  colorHex: string;
}

export interface ArenaLineSpec {
  id: string;
  points: Array<[number, number]>; // [xMm, zMm]
  widthMm: number;
  colorHex: string;
}

export interface ArenaWallSpec {
  xMm: number;
  zMm: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export interface SensorReading {
  id: string;
  label: string;
  role: 'color' | 'distance' | 'force';
  port: string;
  colorName: string;
  colorHex: string;
  reflectionPct: number;
  distanceMm: number;
  forceN: number;
  pressed: boolean;
}

export interface DriveInputs {
  /** Manual drive commands (-1..1). */
  throttle: number;
  steer: number;
  /** Direct motor speed overrides (-100..100). null = use throttle/steer or Python. */
  leftMotorPct: number | null;
  rightMotorPct: number | null;
  /** Target angles (deg) for left/right lift arms (null = manual speed). */
  armFTargetDeg: number | null;
  armETargetDeg: number | null;
  /** Direct arm speed overrides (-100..100). */
  armFSpeedPct: number;
  armESpeedPct: number;
}

export interface SimState {
  timeS: number;
  /** Robot arena pose (mm, yaw deg: 0 = +Z forward, +yaw = turn left/CCW from above in Three.js Y-up). */
  xMm: number;
  zMm: number;
  yawDeg: number;
  linearVelMmS: number;
  yawRateDegS: number;
  wheelLAngleDeg: number;
  wheelRAngleDeg: number;
  wheelLVelDegS: number;
  wheelRVelDegS: number;
  tireSlipL: number;
  tireSlipR: number;
  /** Passive gripper cap angles (deg) and angular velocities (deg/s). */
  capFAngleDeg: number;
  capEAngleDeg: number;
  capFVelDegS: number;
  capEVelDegS: number;
  capFBlocked: boolean;
  capEBlocked: boolean;
  motors: {
    leftDrive: MotorChannelState;
    rightDrive: MotorChannelState;
    armF: MotorChannelState;
    armE: MotorChannelState;
  };
  bands: RubberBandState[];
  blocks: ArenaBlockState[];
  zones: ArenaZoneSpec[];
  lines: ArenaLineSpec[];
  walls: ArenaWallSpec[];
  arenaWidthMm: number;
  arenaDepthMm: number;
  sensors: SensorReading[];
  /** Compact trail history [[xMm, zMm], ...] for path & trajectory plots. */
  trail: Array<[number, number]>;
  /** Counters for drops & collisions. */
  dropCount: number;
  wallHitCount: number;
  blockPushCount: number;
  wallColliding: boolean;
  blockColliding: boolean;
  /** Numerical stability watchdog telemetry. */
  nanGuardHits: number;
  physicsMs: number;
  errorLog: string[];
  lastEvent: string;
}

export interface BatchRunSummary {
  runIndex: number;
  seed: number;
  success: boolean;
  deliveredCount: number;
  totalBlocks: number;
  dropCount: number;
  wallHitCount: number;
  meanErrorMm: number;
  finalXMm: number;
  finalZMm: number;
  finalYawDeg: number;
  durationS: number;
  maxBandForceN: number;
  trajectory: Array<[number, number]>;
}

export interface BatchStats {
  totalRuns: number;
  deterministic: boolean;
  successCount: number;
  successRatePct: number;
  meanErrorMm: number;
  minErrorMm: number;
  maxErrorMm: number;
  totalDrops: number;
  totalWallHits: number;
  runs: BatchRunSummary[];
}

// Fast deterministic PRNG (Mulberry32)
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianRand(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createDefaultSimConfig(robot: AnalyzedRobot): SimConfig {
  const firstBand = robot.rubberBands[0];
  const isWro2026 = robot.profile === 'wro2026-contact';
  const isWro2025 = robot.profile === 'wro2025-generic';
  return {
    arenaPreset: isWro2026 ? 'wro2026' : isWro2025 ? 'wro2025' : 'wro2026',
    wheelDiameterMm: robot.drive.wheelDiameterMm || 56,
    trackWidthMm: robot.drive.trackWidthMm || 156,
    driveGearRatio: 1.0,
    armGearRatio: 1.0,
    motorMaxTorqueNm: 0.18,
    motorMaxRpm: 165,
    floorFrictionMu: 0.65,
    gripFrictionMu: 0.55,
    bandEnabled: true,
    bandStiffnessNPerMm: firstBand?.stiffnessNPerMm ?? 0.06,
    bandRestLengthMm: firstBand?.restLengthMm ?? 18.0,
    bandDampingNsPerMm: firstBand?.dampingNsPerMm ?? 0.008,
    bandNonlinear: false,
    brakeMode: 'hold',
    gravityMs2: 9.81,
    noiseEnabled: false,
    noiseWheelSlipStd: 0.04,
    noiseBandStiffnessPct: 8,
    noiseFrictionPct: 10,
    noiseStartPoseMm: 2.5,
    noiseStartYawDeg: 1.2,
    towerWidthMm: 64,
    towerOffsetMm: 0,
    towerInitialZMm: 268,
    dt: 1 / 120,
    substeps: 4,
  };
}

function buildArena(preset: ArenaPresetId, cfg: SimConfig, sideOffsetMm: number) {
  const arenaWidthMm = 2362;
  const arenaDepthMm = 1143;
  const walls: ArenaWallSpec[] = [
    { xMm: 0, zMm: arenaDepthMm * 0.5 + 10, widthMm: arenaWidthMm + 40, depthMm: 20, heightMm: 70 },
    { xMm: 0, zMm: -arenaDepthMm * 0.5 - 10, widthMm: arenaWidthMm + 40, depthMm: 20, heightMm: 70 },
    { xMm: -arenaWidthMm * 0.5 - 10, zMm: 0, widthMm: 20, depthMm: arenaDepthMm + 40, heightMm: 70 },
    { xMm: arenaWidthMm * 0.5 + 10, zMm: 0, widthMm: 20, depthMm: arenaDepthMm + 40, heightMm: 70 },
  ];

  if (preset === 'empty') {
    return { arenaWidthMm, arenaDepthMm, walls, zones: [], lines: [], blocks: [] };
  }

  if (preset === 'wro2025') {
    const zones: ArenaZoneSpec[] = [
      { id: 'zone_start', label: '출발 구역', xMm: 0, zMm: 0, widthMm: 220, depthMm: 220, colorHex: '#e4e4e7' },
      { id: 'zone_a', label: '목표 구역 A', xMm: -260, zMm: 240, widthMm: 140, depthMm: 140, colorHex: '#16a34a' },
      { id: 'zone_b', label: '목표 구역 B', xMm: 260, zMm: 240, widthMm: 140, depthMm: 140, colorHex: '#2563eb' },
    ];
    const lines: ArenaLineSpec[] = [
      { id: 'line_main', points: [[0, -280], [0, 320]], widthMm: 20, colorHex: '#18181b' },
      { id: 'line_cross', points: [[-520, 120], [520, 120]], widthMm: 20, colorHex: '#18181b' },
      { id: 'line_box', points: [[-360, 120], [-360, 360], [360, 360], [360, 120]], widthMm: 16, colorHex: '#18181b' },
    ];
    const blocks: ArenaBlockState[] = [
      {
        id: 'block_green',
        label: '미션 블록 (녹)',
        colorHex: '#16a34a',
        xMm: -65,
        zMm: 160,
        yMm: 0,
        vyMmS: 0,
        vxMmS: 0,
        vzMmS: 0,
        yawDeg: 0,
        widthMm: 50,
        depthMm: 50,
        heightMm: 50,
        massKg: 0.045,
        grippedBy: null,
        clampForceN: 0,
        gripRatio: 0,
        dropped: false,
        inZone: false,
        targetZoneId: 'zone_a',
      },
      {
        id: 'block_blue',
        label: '미션 블록 (청)',
        colorHex: '#2563eb',
        xMm: 65,
        zMm: 160,
        yMm: 0,
        vyMmS: 0,
        vxMmS: 0,
        vzMmS: 0,
        yawDeg: 0,
        widthMm: 50,
        depthMm: 50,
        heightMm: 50,
        massKg: 0.045,
        grippedBy: null,
        clampForceN: 0,
        gripRatio: 0,
        dropped: false,
        inZone: false,
        targetZoneId: 'zone_b',
      },
    ];
    return { arenaWidthMm, arenaDepthMm, walls, zones, lines, blocks };
  }

  // Default: WRO 2026 Contact arena (two 64x64x115 red towers, two 79x79 green drop zones)
  const w = clamp(cfg.towerWidthMm, 40, 88);
  const zones: ArenaZoneSpec[] = [
    { id: 'zone_l', label: '배치 구역 (좌)', xMm: -76, zMm: -12, widthMm: 79, depthMm: 79, colorHex: '#22c55e' },
    { id: 'zone_r', label: '배치 구역 (우)', xMm: 76, zMm: -12, widthMm: 79, depthMm: 79, colorHex: '#22c55e' },
  ];
  const lines: ArenaLineSpec[] = [
    { id: 'line_center', points: [[0, -450], [0, 450]], widthMm: 20, colorHex: '#18181b' },
    { id: 'line_cross', points: [[-650, -12], [650, -12]], widthMm: 20, colorHex: '#18181b' },
  ];
  const blocks: ArenaBlockState[] = [-1, 1].map((sign, idx) => ({
    id: sign < 0 ? 'tower_l' : 'tower_r',
    label: sign < 0 ? '레드 타워 (좌)' : '레드 타워 (우)',
    colorHex: '#dc2626',
    xMm: sign * sideOffsetMm + cfg.towerOffsetMm,
    zMm: cfg.towerInitialZMm,
    yMm: 0,
    vyMmS: 0,
    vxMmS: 0,
    vzMmS: 0,
    yawDeg: 0,
    widthMm: w,
    depthMm: w,
    heightMm: 115,
    massKg: 0.068,
    grippedBy: null,
    clampForceN: 0,
    gripRatio: 0,
    dropped: false,
    inZone: false,
    targetZoneId: idx === 0 ? 'zone_l' : 'zone_r',
  }));
  return { arenaWidthMm, arenaDepthMm, walls, zones, lines, blocks };
}

function rotatePointAroundAxis(
  pt: THREE.Vector3,
  pivot: THREE.Vector3,
  axis: THREE.Vector3,
  angleRad: number,
  out: THREE.Vector3
): THREE.Vector3 {
  out.copy(pt).sub(pivot).applyAxisAngle(axis, angleRad).add(pivot);
  return out;
}

const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _pivA = new THREE.Vector3();
const _pivB = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _rotA = new THREE.Vector3();
const _rotB = new THREE.Vector3();

function interpolateLinkageDeg(samples: Array<[number, number]> | undefined, cmdDeg: number): number {
  if (!samples || samples.length < 2) return cmdDeg;
  if (cmdDeg <= samples[0][0]) return samples[0][1];
  const last = samples[samples.length - 1];
  if (cmdDeg >= last[0]) return last[1];
  for (let i = 0; i < samples.length - 1; i++) {
    const [x0, y0] = samples[i];
    const [x1, y1] = samples[i + 1];
    if (cmdDeg >= x0 && cmdDeg <= x1) {
      const t = (cmdDeg - x0) / Math.max(1e-6, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return cmdDeg;
}

function computeBandLength(
  spec: RubberBandSpec,
  robot: AnalyzedRobot,
  bodyAnglesDeg: Record<string, number>,
  outA: THREE.Vector3,
  outB: THREE.Vector3
): number {
  const bA = robot.bodyMap.get(spec.bodyAId);
  const bB = robot.bodyMap.get(spec.bodyBId);
  _pA.set(spec.pinALocal[0], spec.pinALocal[1], spec.pinALocal[2]);
  _pB.set(spec.pinBLocal[0], spec.pinBLocal[1], spec.pinBLocal[2]);

  if (bA || spec.pivotALocal) {
    if (spec.pivotALocal) {
      _pivA.set(spec.pivotALocal[0], spec.pivotALocal[1], spec.pivotALocal[2]);
    } else {
      _pivA.set(bA!.pivotLocal[0], bA!.pivotLocal[1], bA!.pivotLocal[2]);
    }
    if (bA) {
      _axis.set(bA.axisLocal[0], bA.axisLocal[1], bA.axisLocal[2]).normalize();
    } else {
      _axis.set(-1, 0, 0);
    }
    const rawA = bA ? bodyAnglesDeg[bA.id] || 0 : 0;
    const effA = spec.linkageSamples ? interpolateLinkageDeg(spec.linkageSamples, rawA) : rawA;
    rotatePointAroundAxis(_pA, _pivA, _axis, (effA * Math.PI) / 180, outA);
  } else {
    outA.copy(_pA);
  }
  if (bB || spec.pivotBLocal) {
    if (spec.pivotBLocal) {
      _pivB.set(spec.pivotBLocal[0], spec.pivotBLocal[1], spec.pivotBLocal[2]);
    } else {
      _pivB.set(bB!.pivotLocal[0], bB!.pivotLocal[1], bB!.pivotLocal[2]);
    }
    if (bB) {
      _axis.set(bB.axisLocal[0], bB.axisLocal[1], bB.axisLocal[2]).normalize();
    } else {
      _axis.set(-1, 0, 0);
    }
    rotatePointAroundAxis(_pB, _pivB, _axis, ((bB ? bodyAnglesDeg[bB.id] || 0 : 0) * Math.PI) / 180, outB);
  } else {
    outB.copy(_pB);
  }

  if (spec.viaLocal.length === 0) {
    return outA.distanceTo(outB) * spec.sceneToLengthMm;
  }
  let total = 0;
  let prev = outA;
  for (const v of spec.viaLocal) {
    const vp = new THREE.Vector3(v[0], v[1], v[2]);
    total += prev.distanceTo(vp);
    prev = vp;
  }
  total += prev.distanceTo(outB);
  return total * spec.sceneToLengthMm;
}

export function evaluateBandForceN(
  lengthMm: number,
  lengthRateMmS: number,
  restLengthMm: number,
  stiffnessNPerMm: number,
  dampingNsPerMm: number,
  enabled: boolean,
  nonlinear: boolean,
  nonlinearCoeff = 0.0018
): number {
  if (!enabled) return 0;
  const stretch = lengthMm - restLengthMm;
  // Unilateral constraint: slack rubber band NEVER produces compression force.
  if (stretch <= 0) return 0;
  const elastic = nonlinear
    ? stiffnessNPerMm * (stretch + nonlinearCoeff * stretch * stretch * stretch)
    : stiffnessNPerMm * stretch;
  const damp = dampingNsPerMm * lengthRateMmS;
  return Math.max(0, elastic + damp);
}

export function createInitialSimState(
  robot: AnalyzedRobot,
  cfg: SimConfig,
  seed?: number
): SimState {
  const rng = seed !== undefined && cfg.noiseEnabled ? mulberry32(seed) : null;
  const startX = rng ? gaussianRand(rng) * cfg.noiseStartPoseMm : 0;
  const startZ = rng ? gaussianRand(rng) * cfg.noiseStartPoseMm : 0;
  const startYaw = rng ? gaussianRand(rng) * cfg.noiseStartYawDeg : 0;

  const arena = buildArena(cfg.arenaPreset, cfg, robot.gripperSideOffsetMm);
  const bodyAngles: Record<string, number> = { arm_f: 0, arm_e: 0, cap_f: 0, cap_e: 0 };

  const bands: RubberBandState[] = robot.rubberBands.map((spec) => {
    const len = computeBandLength(spec, robot, bodyAngles, _rotA, _rotB);
    const force = evaluateBandForceN(
      len,
      0,
      cfg.bandRestLengthMm,
      cfg.bandStiffnessNPerMm,
      cfg.bandDampingNsPerMm,
      cfg.bandEnabled && spec.enabled,
      cfg.bandNonlinear,
      spec.nonlinearCoeff
    );
    return {
      id: spec.id,
      label: spec.label,
      enabled: cfg.bandEnabled && spec.enabled,
      pinAModel: [_rotA.x, _rotA.y, _rotA.z],
      pinBModel: [_rotB.x, _rotB.y, _rotB.z],
      lengthMm: len,
      prevLengthMm: len,
      stretchMm: Math.max(0, len - cfg.bandRestLengthMm),
      lengthRateMmS: 0,
      tensionN: force,
      torqueOnCapNmm: force * 16.0,
      slack: len <= cfg.bandRestLengthMm,
      overStretched: len - cfg.bandRestLengthMm > spec.maxStretchMm,
    };
  });

  const sensors: SensorReading[] = robot.sensors.map((s) => ({
    id: s.id,
    label: s.label,
    role: s.role,
    port: s.port,
    colorName: '백색',
    colorHex: '#f4f4f5',
    reflectionPct: 92,
    distanceMm: 600,
    forceN: 0,
    pressed: false,
  }));

  const state: SimState = {
    timeS: 0,
    xMm: startX,
    zMm: startZ,
    yawDeg: startYaw,
    linearVelMmS: 0,
    yawRateDegS: 0,
    wheelLAngleDeg: 0,
    wheelRAngleDeg: 0,
    wheelLVelDegS: 0,
    wheelRVelDegS: 0,
    tireSlipL: 0,
    tireSlipR: 0,
    capFAngleDeg: 0,
    capEAngleDeg: 0,
    capFVelDegS: 0,
    capEVelDegS: 0,
    capFBlocked: false,
    capEBlocked: false,
    motors: {
      leftDrive: {
        port: robot.drive.leftMotorPort,
        label: '좌측 구동 모터',
        targetSpeedPct: 0,
        targetAngleDeg: null,
        angleDeg: 0,
        angularVelDegS: 0,
        torqueNm: 0,
        loadPct: 0,
        stalled: false,
        stallTimeS: 0,
      },
      rightDrive: {
        port: robot.drive.rightMotorPort,
        label: '우측 구동 모터',
        targetSpeedPct: 0,
        targetAngleDeg: null,
        angleDeg: 0,
        angularVelDegS: 0,
        torqueNm: 0,
        loadPct: 0,
        stalled: false,
        stallTimeS: 0,
      },
      armF: {
        port: robot.drive.leftArmPort,
        label: '좌측 암 모터',
        targetSpeedPct: 0,
        targetAngleDeg: 0,
        angleDeg: 0,
        angularVelDegS: 0,
        torqueNm: 0,
        loadPct: 0,
        stalled: false,
        stallTimeS: 0,
      },
      armE: {
        port: robot.drive.rightArmPort,
        label: '우측 암 모터',
        targetSpeedPct: 0,
        targetAngleDeg: 0,
        angleDeg: 0,
        angularVelDegS: 0,
        torqueNm: 0,
        loadPct: 0,
        stalled: false,
        stallTimeS: 0,
      },
    },
    bands,
    blocks: arena.blocks,
    zones: arena.zones,
    lines: arena.lines,
    walls: arena.walls,
    arenaWidthMm: arena.arenaWidthMm,
    arenaDepthMm: arena.arenaDepthMm,
    sensors,
    trail: [[startX, startZ]],
    dropCount: 0,
    wallHitCount: 0,
    blockPushCount: 0,
    wallColliding: false,
    blockColliding: false,
    nanGuardHits: 0,
    physicsMs: 0,
    errorLog: [],
    lastEvent: '시뮬레이션 준비 완료',
  };

  updateSensors(state, robot);
  return state;
}

/** True whenever any body, wheel, arm, cap, or falling block still has physical motion. */
export function isSimStateActive(state: SimState): boolean {
  if (Math.abs(state.linearVelMmS) > 0.5 || Math.abs(state.yawRateDegS) > 0.25) return true;
  if (Math.abs(state.motors.armF.angularVelDegS) > 0.5 || Math.abs(state.motors.armE.angularVelDegS) > 0.5) return true;
  if (Math.abs(state.capFVelDegS) > 0.5 || Math.abs(state.capEVelDegS) > 0.5) return true;
  for (const b of state.blocks) {
    if (b.yMm > 0.2 || Math.abs(b.vyMmS) > 1 || Math.abs(b.vxMmS) > 1 || Math.abs(b.vzMmS) > 1) return true;
  }
  return false;
}

/** Transforms an arena point (mm) into the robot's local frame (mm). */
export function worldToRobotLocal(
  state: SimState,
  xMm: number,
  zMm: number
): [number, number] {
  const dx = xMm - state.xMm;
  const dz = zMm - state.zMm;
  const rad = (state.yawDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c * dx - s * dz, s * dx + c * dz];
}

/** Transforms a robot-local point (mm) into arena space (mm). */
export function robotLocalToWorld(
  state: SimState,
  lxMm: number,
  lzMm: number
): [number, number] {
  const rad = (state.yawDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [state.xMm + c * lxMm + s * lzMm, state.zMm - s * lxMm + c * lzMm];
}

function updateSensors(state: SimState, robot: AnalyzedRobot) {
  for (let i = 0; i < state.sensors.length; i++) {
    const sr = state.sensors[i];
    const spec = robot.sensors[i];
    if (!spec) continue;
    const lxMm = spec.originLocal[0] / MM_TO_SCENE;
    const lzMm = spec.originLocal[2] / MM_TO_SCENE;
    const [wx, wz] = robotLocalToWorld(state, lxMm, lzMm);

    if (sr.role === 'color') {
      // Check drop zones first, then black tape lines, then white mat
      let hitColor = '#f4f4f5';
      let hitName = '백색 (매트)';
      let refl = 92;

      for (const z of state.zones) {
        if (Math.abs(wx - z.xMm) <= z.widthMm * 0.5 && Math.abs(wz - z.zMm) <= z.depthMm * 0.5) {
          hitColor = z.colorHex;
          hitName = z.colorHex === '#2563eb' ? '청색 (구역)' : z.colorHex === '#e4e4e7' ? '회색 (출발)' : '녹색 (구역)';
          refl = z.colorHex === '#2563eb' ? 28 : z.colorHex === '#e4e4e7' ? 78 : 42;
          break;
        }
      }
      if (refl > 70) {
        for (const line of state.lines) {
          for (let p = 0; p < line.points.length - 1; p++) {
            const [x1, z1] = line.points[p];
            const [x2, z2] = line.points[p + 1];
            const dx = x2 - x1;
            const dz = z2 - z1;
            const lenSq = Math.max(1e-6, dx * dx + dz * dz);
            const t = clamp(((wx - x1) * dx + (wz - z1) * dz) / lenSq, 0, 1);
            const px = x1 + t * dx;
            const pz = z1 + t * dz;
            if (Math.hypot(wx - px, wz - pz) <= line.widthMm * 0.65) {
              hitColor = '#18181b';
              hitName = '흑색 (라인)';
              refl = 8;
              break;
            }
          }
          if (refl < 20) break;
        }
      }
      sr.colorHex = hitColor;
      sr.colorName = hitName;
      sr.reflectionPct = refl;
    } else if (sr.role === 'distance') {
      // Forward raycast to walls & arena blocks
      const rad = (state.yawDeg * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dz = Math.cos(rad);
      let best = 2000;

      // Walls
      const hw = state.arenaWidthMm * 0.5;
      const hd = state.arenaDepthMm * 0.5;
      if (dx > 1e-4) best = Math.min(best, (hw - wx) / dx);
      if (dx < -1e-4) best = Math.min(best, (-hw - wx) / dx);
      if (dz > 1e-4) best = Math.min(best, (hd - wz) / dz);
      if (dz < -1e-4) best = Math.min(best, (-hd - wz) / dz);

      // Blocks
      for (const b of state.blocks) {
        const t = (b.xMm - wx) * dx + (b.zMm - wz) * dz;
        if (t > 0 && t < best) {
          const perp = Math.abs(-(b.xMm - wx) * dz + (b.zMm - wz) * dx);
          if (perp <= b.widthMm * 0.58) {
            best = Math.max(0, t - b.depthMm * 0.5);
          }
        }
      }
      sr.distanceMm = clamp(best, 0, 2000);
    } else if (sr.role === 'force') {
      const clamped = state.blocks.some((b) => b.grippedBy !== null);
      sr.forceN = clamped ? 3.2 : 0;
      sr.pressed = clamped;
    }
  }
}

function stepMotorChannel(
  motor: MotorChannelState,
  targetSpeedPct: number,
  targetAngleDeg: number | null,
  maxRpm: number,
  maxTorqueNm: number,
  loadTorqueNm: number,
  gearRatio: number,
  minDeg: number,
  maxDeg: number,
  brakeMode: BrakeMode,
  dt: number
) {
  const maxMotorDegS = (maxRpm / 60) * 360;
  let desiredDegS = 0;

  if (targetAngleDeg !== null) {
    const err = targetAngleDeg - motor.angleDeg;
    const kp = 9.5;
    desiredDegS = clamp(err * kp, -maxMotorDegS * 0.85, maxMotorDegS * 0.85);
    if (Math.abs(err) < 0.35 && Math.abs(motor.angularVelDegS) < 8) {
      desiredDegS = 0;
    }
  } else {
    desiredDegS = (clamp(targetSpeedPct, -100, 100) / 100) * maxMotorDegS;
  }

  // Back-EMF + torque limit model (with gravity/band load feedforward in closed-loop position mode)
  const speedErr = desiredDegS - motor.angularVelDegS;
  const commandedTorque =
    targetAngleDeg !== null
      ? clamp(speedErr * 0.0045 + loadTorqueNm * 0.92, -maxTorqueNm, maxTorqueNm)
      : clamp(speedErr * 0.0022, -maxTorqueNm, maxTorqueNm);
  const netTorque = commandedTorque - loadTorqueNm;
  const effInertia = Math.max(0.00018, 0.00022 * Math.max(0.5, gearRatio));
  const maxAccelDegS2 = 2200 / Math.max(0.5, Math.sqrt(gearRatio));

  if (desiredDegS === 0 && targetAngleDeg === null) {
    if (brakeMode === 'coast') {
      motor.angularVelDegS *= Math.exp(-3.2 * dt);
    } else if (brakeMode === 'brake') {
      motor.angularVelDegS *= Math.exp(-16 * dt);
    } else {
      motor.angularVelDegS *= Math.exp(-26 * dt);
    }
  } else {
    const alphaDegS2 = clamp((netTorque / effInertia) * (180 / Math.PI) * 0.035, -maxAccelDegS2, maxAccelDegS2);
    motor.angularVelDegS += alphaDegS2 * dt;
    // Clamp velocity to achievable command with slight back-EMF droop under heavy load
    const maxAchievable = maxMotorDegS * (1 - clamp(Math.abs(loadTorqueNm) / (maxTorqueNm * 1.4), 0, 0.55));
    motor.angularVelDegS = clamp(motor.angularVelDegS, -maxAchievable, maxAchievable);
    if (Math.abs(desiredDegS) > 0 && Math.abs(speedErr) < Math.abs(alphaDegS2 * dt) * 1.5) {
      motor.angularVelDegS = desiredDegS;
    }
  }

  motor.angleDeg += motor.angularVelDegS * dt;
  if (motor.angleDeg < minDeg) {
    motor.angleDeg = minDeg;
    if (motor.angularVelDegS < 0) motor.angularVelDegS = 0;
  } else if (motor.angleDeg > maxDeg) {
    motor.angleDeg = maxDeg;
    if (motor.angularVelDegS > 0) motor.angularVelDegS = 0;
  }

  motor.torqueNm = commandedTorque;
  motor.loadPct = clamp((Math.abs(commandedTorque) / Math.max(0.01, maxTorqueNm)) * 100, 0, 100);

  // Stall detection: high commanded torque with near-zero output speed
  if (Math.abs(desiredDegS) > 25 && Math.abs(motor.angularVelDegS) < 4) {
    motor.stallTimeS += dt;
    motor.stalled = motor.stallTimeS > 0.25;
  } else {
    motor.stallTimeS = Math.max(0, motor.stallTimeS - dt * 2);
    motor.stalled = false;
  }
}

/**
 * Advances the entire multi-body physics simulation by one outer tick (`cfg.dt`),
 * executing `cfg.substeps` fixed substeps (default 4 -> 480 Hz).
 */
export function stepSimulation(
  state: SimState,
  robot: AnalyzedRobot,
  cfg: SimConfig,
  inputs: DriveInputs,
  rng?: (() => number) | null
): void {
  const tStart = typeof performance !== 'undefined' ? performance.now() : 0;
  const substeps = Math.max(1, Math.min(8, Math.round(cfg.substeps)));
  const h = cfg.dt / substeps;
  const wasWallColliding = state.wallColliding;
  let hitWallThisTick = false;
  let hitBlockThisTick = false;

  // Per-run stochastic scaling (only active when rng is passed)
  const kNoise = rng && cfg.noiseEnabled ? 1 + gaussianRand(rng) * (cfg.noiseBandStiffnessPct / 100) * 0.15 : 1;
  const muNoise = rng && cfg.noiseEnabled ? 1 + gaussianRand(rng) * (cfg.noiseFrictionPct / 100) * 0.15 : 1;
  const effectiveMuFloor = clamp(cfg.floorFrictionMu * muNoise, 0.1, 1.5);
  const effectiveMuGrip = clamp(cfg.gripFrictionMu * muNoise, 0.05, 1.5);
  const effectiveK = Math.max(0, cfg.bandStiffnessNPerMm * kNoise);

  const prevLinVel = state.linearVelMmS;
  const prevYawRate = state.yawRateDegS;

  for (let step = 0; step < substeps; step++) {
    state.timeS += h;

    // 1. Resolve differential-drive motor commands
    const cmdLeft =
      inputs.leftMotorPct !== null
        ? inputs.leftMotorPct
        : clamp((inputs.throttle + inputs.steer) * 100, -100, 100);
    const cmdRight =
      inputs.rightMotorPct !== null
        ? inputs.rightMotorPct
        : clamp((inputs.throttle - inputs.steer) * 100, -100, 100);

    state.motors.leftDrive.targetSpeedPct = cmdLeft;
    state.motors.rightDrive.targetSpeedPct = cmdRight;
    state.motors.armF.targetAngleDeg = inputs.armFTargetDeg;
    state.motors.armE.targetAngleDeg = inputs.armETargetDeg;

    // Calculate arm load torque from gravity + rubber band tension
    const bodyAnglesDeg: Record<string, number> = {
      arm_f: state.motors.armF.angleDeg,
      arm_e: state.motors.armE.angleDeg,
      cap_f: state.capFAngleDeg,
      cap_e: state.capEAngleDeg,
    };

    const gTorqueF = 0.032 * (cfg.gravityMs2 / 9.81) * Math.sin((bodyAnglesDeg.arm_f * Math.PI) / 180);
    const gTorqueE = 0.032 * (cfg.gravityMs2 / 9.81) * Math.sin((bodyAnglesDeg.arm_e * Math.PI) / 180);

    // 2. Step drive & arm motors with real torque/back-EMF/gear-ratio limits
    const driveGear = Math.max(0.2, cfg.driveGearRatio);
    const armGear = Math.max(0.2, cfg.armGearRatio);

    stepMotorChannel(
      state.motors.leftDrive,
      cmdLeft,
      null,
      cfg.motorMaxRpm,
      cfg.motorMaxTorqueNm * driveGear,
      0.012,
      driveGear,
      -1e9,
      1e9,
      cfg.brakeMode,
      h
    );
    stepMotorChannel(
      state.motors.rightDrive,
      cmdRight,
      null,
      cfg.motorMaxRpm,
      cfg.motorMaxTorqueNm * driveGear,
      0.012,
      driveGear,
      -1e9,
      1e9,
      cfg.brakeMode,
      h
    );

    stepMotorChannel(
      state.motors.armF,
      inputs.armFSpeedPct,
      inputs.armFTargetDeg,
      120,
      cfg.motorMaxTorqueNm * armGear,
      gTorqueF,
      armGear,
      robot.bodyMap.get('arm_f')?.minDeg ?? -120,
      robot.bodyMap.get('arm_f')?.maxDeg ?? 145,
      'hold',
      h
    );
    stepMotorChannel(
      state.motors.armE,
      inputs.armESpeedPct,
      inputs.armETargetDeg,
      120,
      cfg.motorMaxTorqueNm * armGear,
      gTorqueE,
      armGear,
      robot.bodyMap.get('arm_e')?.minDeg ?? -120,
      robot.bodyMap.get('arm_e')?.maxDeg ?? 145,
      'hold',
      h
    );

    // 3. Wheel rotation through drive gear ratio + Coulomb tire traction / slip
    const wheelLTargetDegS = state.motors.leftDrive.angularVelDegS / driveGear;
    const wheelRTargetDegS = state.motors.rightDrive.angularVelDegS / driveGear;
    const wheelRadiusMm = Math.max(10, cfg.wheelDiameterMm * 0.5);
    const trackMm = Math.max(40, cfg.trackWidthMm);

    const vLIdeal = (wheelLTargetDegS * Math.PI / 180) * wheelRadiusMm;
    const vRIdeal = (wheelRTargetDegS * Math.PI / 180) * wheelRadiusMm;

    const slipFactor = rng && cfg.noiseEnabled ? gaussianRand(rng) * cfg.noiseWheelSlipStd : 0;
    const maxAccelFloorMmS2 = effectiveMuFloor * cfg.gravityMs2 * 1000 * 0.55; // tire traction cap

    const desiredLinVel = (vLIdeal + vRIdeal) * 0.5 * (1 + slipFactor * 0.25);
    // In Three.js (+Y up, +Z forward, +X left): vR > vL turns LEFT (CCW from above) => +yawDeg!
    const desiredYawRate = (((vRIdeal - vLIdeal) / trackMm) * (180 / Math.PI)) * (1 + slipFactor * 0.35);

    const dV = clamp(desiredLinVel - state.linearVelMmS, -maxAccelFloorMmS2 * h, maxAccelFloorMmS2 * h);
    state.linearVelMmS += dV;
    const maxYawAccel = (maxAccelFloorMmS2 / (trackMm * 0.5)) * (180 / Math.PI);
    const dW = clamp(desiredYawRate - state.yawRateDegS, -maxYawAccel * h, maxYawAccel * h);
    state.yawRateDegS += dW;

    state.tireSlipL = clamp(Math.abs(vLIdeal - state.linearVelMmS) / 300, 0, 1);
    state.tireSlipR = clamp(Math.abs(vRIdeal - state.linearVelMmS) / 300, 0, 1);
    state.wheelLVelDegS = wheelLTargetDegS;
    state.wheelRVelDegS = wheelRTargetDegS;
    state.wheelLAngleDeg += state.wheelLVelDegS * h;
    state.wheelRAngleDeg += state.wheelRVelDegS * h;

    // Integrate robot pose from actual wheel velocities (NO teleporting)
    state.yawDeg += state.yawRateDegS * h;
    const rad = (state.yawDeg * Math.PI) / 180;
    state.xMm += Math.sin(rad) * state.linearVelMmS * h;
    state.zMm += Math.cos(rad) * state.linearVelMmS * h;

    // 4. Arena wall collision impulse (rising-edge counting prevents repeated count spam)
    const wallMargin = Math.max(85, trackMm * 0.55);
    const halfW = state.arenaWidthMm * 0.5 - wallMargin;
    const halfD = state.arenaDepthMm * 0.5 - wallMargin;
    if (state.xMm < -halfW) {
      state.xMm = -halfW;
      hitWallThisTick = true;
      state.linearVelMmS *= -0.15;
    } else if (state.xMm > halfW) {
      state.xMm = halfW;
      hitWallThisTick = true;
      state.linearVelMmS *= -0.15;
    }
    if (state.zMm < -halfD) {
      state.zMm = -halfD;
      hitWallThisTick = true;
      state.linearVelMmS *= -0.15;
    } else if (state.zMm > halfD) {
      state.zMm = halfD;
      hitWallThisTick = true;
      state.linearVelMmS *= -0.15;
    }

    // 5. Evaluate REAL elastic rubber bands & passive gripper cap dynamics
    bodyAnglesDeg.arm_f = state.motors.armF.angleDeg;
    bodyAnglesDeg.arm_e = state.motors.armE.angleDeg;
    bodyAnglesDeg.cap_f = state.capFAngleDeg;
    bodyAnglesDeg.cap_e = state.capEAngleDeg;

    for (let bi = 0; bi < robot.rubberBands.length; bi++) {
      const spec = robot.rubberBands[bi];
      const bs = state.bands[bi];
      if (!bs) continue;
      const newLen = computeBandLength(spec, robot, bodyAnglesDeg, _rotA, _rotB);
      const rate = (newLen - bs.lengthMm) / Math.max(1e-6, h);
      const enabledNow = cfg.bandEnabled && spec.enabled;
      const force = evaluateBandForceN(
        newLen,
        rate,
        cfg.bandRestLengthMm,
        effectiveK,
        cfg.bandDampingNsPerMm,
        enabledNow,
        cfg.bandNonlinear,
        spec.nonlinearCoeff
      );
      bs.enabled = enabledNow;
      bs.pinAModel = [_rotA.x, _rotA.y, _rotA.z];
      bs.pinBModel = [_rotB.x, _rotB.y, _rotB.z];
      bs.prevLengthMm = bs.lengthMm;
      bs.lengthMm = newLen;
      bs.stretchMm = Math.max(0, newLen - cfg.bandRestLengthMm);
      bs.lengthRateMmS = rate;
      bs.tensionN = force;
      bs.torqueOnCapNmm = force * 16.0;
      bs.slack = newLen <= cfg.bandRestLengthMm;
      bs.overStretched = bs.stretchMm > spec.maxStretchMm;
    }

    // Step passive caps (only driven by elastic rubber band tension, gravity, damping, stop & cam contact!)
    const stepPassiveCap = (
      side: 'left' | 'right',
      couplingIdx: number,
      liftDeg: number,
      capDeg: number,
      capVel: number
    ): { angle: number; vel: number; blocked: boolean; clampN: number } => {
      const coupling = robot.passiveCouplings[couplingIdx];
      const bs = state.bands[couplingIdx];
      const minDeg = coupling?.stopMinDeg ?? 0;
      const maxDeg = coupling?.stopMaxDeg ?? 52;
      const engageStart = coupling?.engageStartDeg ?? 87;
      const engageEnd = coupling?.engageEndDeg ?? 145;
      const maxPassive = coupling?.maxPassiveDeg ?? 48;
      const leverMm = coupling?.bandLeverArmMm ?? 16;

      // Cam contact target when lift sweeps past engageStartDeg
      const camTargetDeg =
        liftDeg <= engageStart
          ? 0
          : clamp((liftDeg - engageStart) / Math.max(1, engageEnd - engageStart), 0, 1) * maxPassive;

      // Rubber band pulls cap CLOSED (towards 0° stop) ONLY when enabled & stretched!
      const bandForceN = bs && bs.enabled ? bs.tensionN : 0;
      const springCloseAccel = -bandForceN * leverMm * 52.0; // deg/s^2 restoring torque toward 0°
      // Gravity gently resists opening when cap points upward
      const gravityAccel = -22.0 * (cfg.gravityMs2 / 9.81) * Math.sin(((capDeg + 15) * Math.PI) / 180);
      // Viscous hinge damping
      const dampAccel = -14.0 * capVel;

      // Check if an arena block lies inside the jaw pocket (physical stop prevents full closure -> clamping normal force!)
      let blockStopDeg = minDeg;
      let blocked = false;
      const sideSign = side === 'left' ? -1 : 1;
      for (const blk of state.blocks) {
        const [lx, lz] = worldToRobotLocal(state, blk.xMm, blk.zMm);
        const sLx = lx * sideSign;
        const inFrontPocket = sLx > 15 && sLx < 125 && lz > 75 && lz < 210 && blk.yMm < 60;
        if (inFrontPocket && liftDeg < 88) {
          // Physical contact angle increases with tower width
          blockStopDeg = Math.max(blockStopDeg, clamp((blk.widthMm - 48) * 0.42, 2, 18));
          blocked = true;
        }
      }

      let nextVel = capVel + (springCloseAccel + gravityAccel + dampAccel) * h;
      let nextAngle = capDeg + nextVel * h;

      // Cam contact pushes cap open smoothly when lift passes engageStartDeg
      if (nextAngle < camTargetDeg) {
        nextAngle = camTargetDeg;
        nextVel = Math.max(nextVel, (camTargetDeg - capDeg) / Math.max(1e-6, h));
      }

      // Hard mechanical stop (or physical block clamping surface)
      const effectiveStop = Math.max(minDeg, blocked ? blockStopDeg : minDeg);
      if (nextAngle <= effectiveStop) {
        nextAngle = effectiveStop;
        if (nextVel < 0) nextVel = 0;
      }
      if (nextAngle >= maxDeg) {
        nextAngle = maxDeg;
        if (nextVel > 0) nextVel = 0;
      }

      // Real clamping normal force (N) exerted on the tower = rubber band force * leverage ratio when closed on block
      const clampN = blocked && liftDeg < 88 && nextAngle <= effectiveStop + 1.5
        ? bandForceN * 2.15 + (cfg.bandEnabled ? 0.0 : 0.0)
        : 0;

      return { angle: nextAngle, vel: nextVel, blocked, clampN };
    };

    if (robot.passiveCouplings.length >= 2) {
      const lRes = stepPassiveCap('left', 0, state.motors.armF.angleDeg, state.capFAngleDeg, state.capFVelDegS);
      state.capFAngleDeg = lRes.angle;
      state.capFVelDegS = lRes.vel;
      state.capFBlocked = lRes.blocked;

      const rRes = stepPassiveCap('right', 1, state.motors.armE.angleDeg, state.capEAngleDeg, state.capEVelDegS);
      state.capEAngleDeg = rRes.angle;
      state.capEVelDegS = rRes.vel;
      state.capEBlocked = rRes.blocked;

      // 6. Arena block contact, Coulomb friction grip/carry, slip & drop physics (NO forced attachment!)
      const linAccelMmS2 = Math.abs(state.linearVelMmS - prevLinVel) / Math.max(1e-4, cfg.dt);
      const yawAccelRadS2 = (Math.abs(state.yawRateDegS - prevYawRate) * Math.PI) / 180 / Math.max(1e-4, cfg.dt);

      for (const blk of state.blocks) {
        const [lx, lz] = worldToRobotLocal(state, blk.xMm, blk.zMm);
        const side: 'left' | 'right' = lx < 0 ? 'left' : 'right';
        const capClampN = side === 'left' ? lRes.clampN : rRes.clampN;
        const armDeg = side === 'left' ? state.motors.armF.angleDeg : state.motors.armE.angleDeg;
        const capDeg = side === 'left' ? state.capFAngleDeg : state.capEAngleDeg;

        // Required tangential friction force to carry/accelerate block without slipping
        const rArmMm = Math.hypot(lx, lz);
        const inertialForceN = blk.massKg * ((linAccelMmS2 + yawAccelRadS2 * rArmMm) / 1000);
        const weightForceN = blk.massKg * cfg.gravityMs2;
        const maxGripForceN = effectiveMuGrip * capClampN * 2.0; // two jaw contact faces

        const canHold =
          capClampN > 0.05 &&
          armDeg < 88 &&
          capDeg < 22 &&
          maxGripForceN >= weightForceN * 0.28 + inertialForceN * 0.9;

        blk.clampForceN = capClampN;
        blk.gripRatio = maxGripForceN / Math.max(0.05, weightForceN * 0.28 + inertialForceN);

        if (canHold) {
          // Real friction coupling holds the block cleanly at the pocket position
          const targetLx = side === 'left' ? -robot.gripperSideOffsetMm : robot.gripperSideOffsetMm;
          const targetLz = robot.gripperReachMm;
          const [wx, wz] = robotLocalToWorld(state, targetLx, targetLz);
          blk.xMm += (wx - blk.xMm) * Math.min(1, 22 * h);
          blk.zMm += (wz - blk.zMm) * Math.min(1, 22 * h);
          blk.yawDeg = state.yawDeg;
          blk.yMm = clamp(armDeg * 0.6, 0, 48);
          blk.vyMmS = 0;
          blk.grippedBy = side;
        } else {
          if (blk.grippedBy !== null) {
            const armMotor = side === 'left' ? state.motors.armF : state.motors.armE;
            const intentionalRelease =
              armDeg >= 88 ||
              (armMotor.targetAngleDeg !== null && armMotor.targetAngleDeg >= 88) ||
              capDeg >= 15;
            if (!intentionalRelease) {
              // Unintended slip/drop while jaws were supposed to hold (low k, low friction, band off, excess accel)
              blk.dropped = true;
              state.dropCount += 1;
              state.lastEvent = `${blk.label} 이탈/드롭 (F_n=${capClampN.toFixed(2)}N, μ=${effectiveMuGrip.toFixed(2)})`;
            } else {
              // Intentional release via lift arm opening
              state.lastEvent = `${blk.label} 정상 내려놓기 완료`;
            }
            const radDrop = (state.yawDeg * Math.PI) / 180;
            blk.vxMmS = Math.sin(radDrop) * state.linearVelMmS * 0.6;
            blk.vzMmS = Math.cos(radDrop) * state.linearVelMmS * 0.6;
            blk.grippedBy = null;
          }
          // Free gravity fall & floor friction damping
          if (blk.yMm > 0 || blk.vyMmS !== 0) {
            blk.vyMmS -= cfg.gravityMs2 * 1000 * h;
            blk.yMm += blk.vyMmS * h;
            if (blk.yMm <= 0) {
              blk.yMm = 0;
              blk.vyMmS = 0;
            }
          }
          blk.xMm += blk.vxMmS * h;
          blk.zMm += blk.vzMmS * h;
          const floorDamp = Math.exp(-effectiveMuFloor * 12 * h);
          blk.vxMmS *= floorDamp;
          blk.vzMmS *= floorDamp;

          // Simple bumper push collision if robot chassis drives into a free block
          const pushHalf = blk.widthMm * 0.5 + 52;
          if (Math.abs(lx) < pushHalf && lz > 35 && lz < blk.depthMm * 0.5 + 108 && blk.yMm < 35) {
            const radP = (state.yawDeg * Math.PI) / 180;
            const pushDist = blk.depthMm * 0.5 + 108 - lz;
            blk.xMm += Math.sin(radP) * pushDist * 0.55;
            blk.zMm += Math.cos(radP) * pushDist * 0.55;
            hitBlockThisTick = true;
            if (step === 0 && Math.abs(state.linearVelMmS) > 30) state.blockPushCount += 1;
          }
        }

        // Check drop zone containment
        blk.inZone = state.zones.some(
          (z) =>
            Math.abs(blk.xMm - z.xMm) <= z.widthMm * 0.5 &&
            Math.abs(blk.zMm - z.zMm) <= z.depthMm * 0.5
        );
      }
    } else {
      // Generic / WRO 2025 bumper push on blocks
      for (const blk of state.blocks) {
        const [lx, lz] = worldToRobotLocal(state, blk.xMm, blk.zMm);
        const pushHalf = blk.widthMm * 0.5 + 65;
        if (Math.abs(lx) < pushHalf && lz > 20 && lz < blk.depthMm * 0.5 + 115) {
          const radP = (state.yawDeg * Math.PI) / 180;
          const pushDist = blk.depthMm * 0.5 + 115 - lz;
          blk.xMm += Math.sin(radP) * pushDist * 0.6;
          blk.zMm += Math.cos(radP) * pushDist * 0.6;
          hitBlockThisTick = true;
          if (step === 0 && Math.abs(state.linearVelMmS) > 25) state.blockPushCount += 1;
        }
        blk.inZone = state.zones.some(
          (z) =>
            Math.abs(blk.xMm - z.xMm) <= z.widthMm * 0.5 &&
            Math.abs(blk.zMm - z.zMm) <= z.depthMm * 0.5
        );
      }
    }

    // 7. Block-to-block separation & arena wall containment (prevents interpenetration)
    for (let i = 0; i < state.blocks.length; i++) {
      const a = state.blocks[i];
      const hwA = state.arenaWidthMm * 0.5 - a.widthMm * 0.5 - 4;
      const hdA = state.arenaDepthMm * 0.5 - a.depthMm * 0.5 - 4;
      if (a.xMm < -hwA) { a.xMm = -hwA; a.vxMmS *= -0.2; }
      if (a.xMm > hwA) { a.xMm = hwA; a.vxMmS *= -0.2; }
      if (a.zMm < -hdA) { a.zMm = -hdA; a.vzMmS *= -0.2; }
      if (a.zMm > hdA) { a.zMm = hdA; a.vzMmS *= -0.2; }
      for (let j = i + 1; j < state.blocks.length; j++) {
        const b = state.blocks[j];
        if (Math.abs(a.yMm - b.yMm) > Math.max(a.heightMm, b.heightMm)) continue;
        const minX = (a.widthMm + b.widthMm) * 0.5;
        const minZ = (a.depthMm + b.depthMm) * 0.5;
        const dx = b.xMm - a.xMm;
        const dz = b.zMm - a.zMm;
        const ovX = minX - Math.abs(dx);
        const ovZ = minZ - Math.abs(dz);
        if (ovX > 0 && ovZ > 0) {
          hitBlockThisTick = true;
          if (ovX < ovZ) {
            const s = dx >= 0 ? 1 : -1;
            a.xMm -= s * ovX * 0.5;
            b.xMm += s * ovX * 0.5;
          } else {
            const s = dz >= 0 ? 1 : -1;
            a.zMm -= s * ovZ * 0.5;
            b.zMm += s * ovZ * 0.5;
          }
        }
      }
    }
  }

  // Keep small 1.5mm contact hysteresis so micro-bounce under sustained throttle doesn't double-count
  const wallMarginEnd = Math.max(85, cfg.trackWidthMm * 0.55);
  const halfWEnd = state.arenaWidthMm * 0.5 - wallMarginEnd;
  const halfDEnd = state.arenaDepthMm * 0.5 - wallMarginEnd;
  const nearWall =
    Math.abs(state.xMm) >= halfWEnd - 1.5 || Math.abs(state.zMm) >= halfDEnd - 1.5;
  state.wallColliding = hitWallThisTick || (wasWallColliding && nearWall);
  state.blockColliding = hitBlockThisTick;
  if (state.wallColliding && !wasWallColliding) {
    state.wallHitCount += 1;
    state.lastEvent = '경기장 벽 충돌';
  }

  // Numerical stability watchdog (detect & log NaN / Infinity without crashing)
  const checkFinite = (val: number, label: string, fallback: number): number => {
    if (!Number.isFinite(val)) {
      state.nanGuardHits += 1;
      if (state.errorLog.length < 20) {
        state.errorLog.push(`[${state.timeS.toFixed(2)}s] 수치 이상(${label}): ${val} -> ${fallback}`);
      }
      return fallback;
    }
    return val;
  };
  state.xMm = checkFinite(state.xMm, 'xMm', 0);
  state.zMm = checkFinite(state.zMm, 'zMm', 0);
  state.yawDeg = checkFinite(state.yawDeg, 'yawDeg', 0);
  state.linearVelMmS = checkFinite(state.linearVelMmS, 'linearVelMmS', 0);
  state.yawRateDegS = checkFinite(state.yawRateDegS, 'yawRateDegS', 0);
  state.capFAngleDeg = checkFinite(state.capFAngleDeg, 'capFAngleDeg', 0);
  state.capEAngleDeg = checkFinite(state.capEAngleDeg, 'capEAngleDeg', 0);
  state.capFVelDegS = checkFinite(state.capFVelDegS, 'capFVelDegS', 0);
  state.capEVelDegS = checkFinite(state.capEVelDegS, 'capEVelDegS', 0);

  // Record driving trail every ~15 mm
  const lastTrail = state.trail[state.trail.length - 1];
  if (!lastTrail || Math.hypot(state.xMm - lastTrail[0], state.zMm - lastTrail[1]) >= 15) {
    state.trail.push([state.xMm, state.zMm]);
    if (state.trail.length > 420) state.trail.shift();
  }

  updateSensors(state, robot);
  state.physicsMs = typeof performance !== 'undefined' ? performance.now() - tStart : 0;
}

/**
 * Computes rigid-body transform matrices (in modelGroup local space) for each body ID.
 * Applied directly to existing InstancedMesh matrices — zero geometry regeneration!
 */
export function computeBodyLocalTransforms(
  robot: AnalyzedRobot,
  state: SimState
): Map<string, THREE.Matrix4> {
  const out = new Map<string, THREE.Matrix4>();
  const armF = state.motors.armF.angleDeg;
  const armE = state.motors.armE.angleDeg;
  const capF = state.capFAngleDeg;
  const capE = state.capEAngleDeg;

  const angles: Record<string, number> = {
    chassis: 0,
    wheel_l: state.wheelLAngleDeg,
    wheel_r: state.wheelRAngleDeg,
    arm_f: armF,
    arm_e: armE,
    cap_f: capF,
    cap_e: capE,
  };

  if (robot.profile === 'wro2026-contact') {
    const capBodyF = robot.bodyMap.get('cap_f');
    const capBodyE = robot.bodyMap.get('cap_e');
    const crankBodyF = robot.bodyMap.get('lift_crank_f');
    const crankBodyE = robot.bodyMap.get('lift_crank_e');

    for (const body of robot.bodies) {
      const mat = new THREE.Matrix4();
      const piv = new THREE.Vector3(body.pivotLocal[0], body.pivotLocal[1], body.pivotLocal[2]);
      const axis = new THREE.Vector3(body.axisLocal[0], body.axisLocal[1], body.axisLocal[2]).normalize();

      if (body.id === 'arm_f' || body.id === 'arm_e') {
        // Exact analytical 4-bar main coupler transform:
        // pin (LDraw 0,-270,-240) orbits crank pivot (LDraw 0,-270,-40) with R=200 LDU (20 scene units)
        // while coupler rotates around [-1,0,0] by WRO616_COUPLER_SAMPLES(armDeg).
        const armDeg = body.id === 'arm_f' ? armF : armE;
        const crankBody = body.id === 'arm_f' ? crankBodyF : crankBodyE;
        const crankPiv = crankBody
          ? new THREE.Vector3(crankBody.pivotLocal[0], crankBody.pivotLocal[1], crankBody.pivotLocal[2])
          : new THREE.Vector3(piv.x, piv.y, piv.z - 20);
        const movedPin = piv.clone();
        rotatePointAroundAxis(piv, crankPiv, new THREE.Vector3(-1, 0, 0), (armDeg * Math.PI) / 180, movedPin);
        const coupDeg = sampleCurve(WRO616_COUPLER_SAMPLES, armDeg);
        const t1 = new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z);
        const r = new THREE.Matrix4().makeRotationAxis(axis, (coupDeg * Math.PI) / 180);
        const t2 = new THREE.Matrix4().makeTranslation(movedPin.x, movedPin.y, movedPin.z);
        mat.multiplyMatrices(t2, r).multiply(t1);
        out.set(body.id, mat);
        continue;
      }

      if (body.id === 'cap_rocker_f' || body.id === 'cap_rocker_e') {
        // Rear cap rocker pin (LDraw 0,-314,-152) follows cap rotation around cap pivot (LDraw 0,-230,-120)
        // and rotates around [+1,0,0] by WRO616_CAP_ROCKER_SAMPLES(capDeg).
        const capDeg = body.id === 'cap_rocker_f' ? capF : capE;
        const capBody = body.id === 'cap_rocker_f' ? capBodyF : capBodyE;
        const capPiv = capBody
          ? new THREE.Vector3(capBody.pivotLocal[0], capBody.pivotLocal[1], capBody.pivotLocal[2])
          : piv;
        const movedPin = piv.clone();
        rotatePointAroundAxis(piv, capPiv, new THREE.Vector3(-1, 0, 0), (capDeg * Math.PI) / 180, movedPin);
        const rockDeg = sampleCurve(WRO616_CAP_ROCKER_SAMPLES, capDeg);
        const t1 = new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z);
        const r = new THREE.Matrix4().makeRotationAxis(axis, (rockDeg * Math.PI) / 180);
        const t2 = new THREE.Matrix4().makeTranslation(movedPin.x, movedPin.y, movedPin.z);
        mat.multiplyMatrices(t2, r).multiply(t1);
        out.set(body.id, mat);
        continue;
      }

      let deg = angles[body.id] ?? 0;
      if (body.id === 'lift_crank_f') deg = armF;
      else if (body.id === 'lift_crank_e') deg = armE;
      else if (body.id === 'lift_link_f') deg = sampleCurve(WRO616_LINK_SAMPLES, armF);
      else if (body.id === 'lift_link_e') deg = sampleCurve(WRO616_LINK_SAMPLES, armE);
      else if (body.id === 'cap_shaft_f' || body.id === 'cap_vshaft_f') deg = sampleCurve(WRO616_CAP_SHAFT_SAMPLES, capF);
      else if (body.id === 'cap_shaft_e' || body.id === 'cap_vshaft_e') deg = sampleCurve(WRO616_CAP_SHAFT_SAMPLES, capE);

      if (Math.abs(deg) > 1e-4) {
        const t1 = new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z);
        const r = new THREE.Matrix4().makeRotationAxis(axis, (deg * Math.PI) / 180);
        const t2 = new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z);
        mat.multiplyMatrices(t2, r).multiply(t1);
      }
      out.set(body.id, mat);
    }
    return out;
  }

  for (const body of robot.bodies) {
    const deg = angles[body.id] ?? 0;
    const mat = new THREE.Matrix4();
    if (Math.abs(deg) > 1e-4) {
      const piv = new THREE.Vector3(body.pivotLocal[0], body.pivotLocal[1], body.pivotLocal[2]);
      const axis = new THREE.Vector3(body.axisLocal[0], body.axisLocal[1], body.axisLocal[2]).normalize();
      const t1 = new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z);
      const r = new THREE.Matrix4().makeRotationAxis(axis, (deg * Math.PI) / 180);
      const t2 = new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z);
      mat.multiplyMatrices(t2, r).multiply(t1);
    }
    out.set(body.id, mat);
  }
  return out;
}

export interface HeadlessBatchScript {
  /** Factory returning a fresh drive controller per run (prevents state leakage between Monte Carlo runs). */
  createController: () => (t: number, state: SimState) => DriveInputs;
  durationS: number;
}

/**
 * Runs `runCount` full physics simulations synchronously (no WebGL/DOM required!)
 * for Monte Carlo reliability, drift, and rubber-band sensitivity analysis.
 */
export function runHeadlessBatch(
  robot: AnalyzedRobot,
  baseCfg: SimConfig,
  runCount: number,
  deterministic: boolean,
  script: HeadlessBatchScript
): BatchStats {
  const clampedRuns = Math.max(1, Math.min(200, Math.round(runCount)));
  const runs: BatchRunSummary[] = [];
  let successCount = 0;
  let totalDrops = 0;
  let totalWallHits = 0;
  let minErr = Infinity;
  let maxErr = 0;
  let sumErr = 0;

  const tickDt = 1 / 60;
  const maxSteps = Math.ceil(script.durationS / tickDt);
  const simCfg: SimConfig = {
    ...baseCfg,
    dt: tickDt,
    substeps: 2,
    noiseEnabled: !deterministic,
  };

  for (let i = 0; i < clampedRuns; i++) {
    const seed = 202600 + i * 97;
    const rng = deterministic ? null : mulberry32(seed);
    const state = createInitialSimState(robot, simCfg, deterministic ? undefined : seed);
    const controller = script.createController();
    let maxBandF = 0;

    for (let s = 0; s < maxSteps; s++) {
      const inp = controller(state.timeS, state);
      stepSimulation(state, robot, simCfg, inp, rng);
      for (const b of state.bands) {
        if (b.tensionN > maxBandF) maxBandF = b.tensionN;
      }
    }

    let delivered = 0;
    let errAccum = 0;
    for (const blk of state.blocks) {
      if (blk.inZone) delivered += 1;
      const target = state.zones.find((z) => z.id === blk.targetZoneId) || state.zones[0];
      if (target) {
        errAccum += Math.hypot(blk.xMm - target.xMm, blk.zMm - target.zMm);
      }
    }
    const meanErr = state.blocks.length > 0 ? errAccum / state.blocks.length : 0;
    const success =
      state.blocks.length > 0
        ? delivered === state.blocks.length && state.dropCount === 0
        : state.wallHitCount === 0;

    if (success) successCount += 1;
    totalDrops += state.dropCount;
    totalWallHits += state.wallHitCount;
    minErr = Math.min(minErr, meanErr);
    maxErr = Math.max(maxErr, meanErr);
    sumErr += meanErr;

    runs.push({
      runIndex: i + 1,
      seed,
      success,
      deliveredCount: delivered,
      totalBlocks: state.blocks.length,
      dropCount: state.dropCount,
      wallHitCount: state.wallHitCount,
      meanErrorMm: meanErr,
      finalXMm: state.xMm,
      finalZMm: state.zMm,
      finalYawDeg: state.yawDeg,
      durationS: state.timeS,
      maxBandForceN: maxBandF,
      trajectory: state.trail.filter((_, idx) => idx % 2 === 0 || idx === state.trail.length - 1),
    });
  }

  return {
    totalRuns: clampedRuns,
    deterministic,
    successCount,
    successRatePct: (successCount / clampedRuns) * 100,
    meanErrorMm: sumErr / clampedRuns,
    minErrorMm: minErr === Infinity ? 0 : minErr,
    maxErrorMm: maxErr,
    totalDrops,
    totalWallHits,
    runs,
  };
}
