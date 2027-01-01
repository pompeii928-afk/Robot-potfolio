import { DriveInputs, SimState } from './robotPhysics';

/**
 * Python / Pybricks Live Script Compiler & Physics Executor.
 *
 * Compiles familiar WRO Python/Pybricks syntax (`DriveBase`, `Motor`, `straight`,
 * `turn`, `move`, `arm`, `wait`, `for`, `print`, comments) into a sequence of
 * real-time physics drive commands that run through the 480 Hz physics solver.
 * Unsupported instructions produce clear, explicit Korean error messages with
 * line numbers — never silently ignored!
 */

export type SimCommand =
  | { kind: 'straight'; distanceMm: number; speedPct: number; line: number }
  | { kind: 'turn'; angleDeg: number; speedPct: number; line: number }
  | { kind: 'arm'; targetDeg: number; sides: 'both' | 'left' | 'right'; line: number }
  | { kind: 'drive_speed'; leftPct: number; rightPct: number; durationS: number; line: number }
  | { kind: 'wait'; seconds: number; line: number }
  | { kind: 'stop'; line: number }
  | { kind: 'print'; message: string; line: number };

export interface PythonCompileResult {
  ok: boolean;
  commands: SimCommand[];
  errors: string[];
  warnings: string[];
}

export const PYTHON_PRESETS: Record<'wro2026_mission' | 'wro2025_square' | 'band_test', { label: string; code: string }> = {
  wro2026_mission: {
    label: 'WRO 2026 타워 파지·운반',
    code: `# WRO 2026 Contact — 고무줄 수동 집게 타워 운반 시퀀스
from pybricks.robotics import DriveBase
from pybricks.pupdevices import Motor
from pybricks.parameters import Port

# 1. 집게 열기 (리프트 140° -> 캠 접촉으로 수동 캡 48° 개방)
arm.run_target(140)
wait(750)

# 2. 타워(z=268mm) 전진 접근 (집게 포켓 도달 120mm)
robot.straight(120)
wait(250)

# 3. 집게 닫기 (고무줄 복원력으로 타워 협지)
arm.run_target(0)
wait(700)

# 4. 녹색 구역(z=-12mm)까지 후진 운반
robot.straight(-280)
wait(300)

# 5. 집게 열어 타워 내려놓기
arm.run_target(135)
wait(700)
robot.stop()
`,
  },
  wro2025_square: {
    label: 'WRO 2025 사각 주행·회전',
    code: `# WRO 2025 Hybrid Optical — 정밀 사각 주행 테스트
for i in range(4):
    robot.straight(220)
    wait(200)
    robot.turn(90)
    wait(200)
robot.stop()
`,
  },
  band_test: {
    label: '고무줄 탄성·개폐 테스트',
    code: `# 고무줄 탄성 복원력 및 수동 캡 개폐 반복 테스트
for i in range(3):
    arm.run_target(145)
    wait(650)
    arm.run_target(0)
    wait(650)
robot.stop()
`,
  },
};

export function compilePythonProgram(source: string): PythonCompileResult {
  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const commands: SimCommand[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  const parseNum = (expr: string, lineNo: number): number | null => {
    const cleaned = expr.trim().replace(/^[+]/, '');
    const n = Number(cleaned);
    if (!Number.isFinite(n)) {
      errors.push(`${lineNo}행: 숫자 값을 해석할 수 없습니다 ("${expr.trim()}")`);
      return null;
    }
    return n;
  };

  const compileBodyLine = (trimmed: string, lineNo: number, out: SimCommand[]) => {
    if (!trimmed || trimmed.startsWith('#')) return;
    // Standard imports / declarations accepted as no-ops
    if (/^(from\s+\S+\s+import|import\s+\S+)/.test(trimmed)) return;
    if (/^(hub|robot|drive|left_motor|right_motor|arm_l|arm_r|arm|color_sensor|dist_sensor)\s*=\s*(PrimeHub|DriveBase|Motor|ColorSensor|UltrasonicSensor)\(/.test(trimmed)) {
      return;
    }
    if (/\.reset_angle\(|hub\.imu\.reset_heading\(/.test(trimmed)) {
      warnings.push(`${lineNo}행: ${trimmed} (시뮬레이션 시작 시 자동 초기화됨)`);
      return;
    }

    // straight / move forward
    let m = trimmed.match(/^(?:robot|drive|drivebase)\.straight\(\s*([^,)]+)(?:\s*,\s*([^)]+))?\)/i);
    if (m) {
      const dist = parseNum(m[1], lineNo);
      if (dist !== null) out.push({ kind: 'straight', distanceMm: dist, speedPct: 58, line: lineNo });
      return;
    }
    m = trimmed.match(/^move\(\s*([^,)]+)(?:\s*,\s*([^)]+))?\)/i);
    if (m) {
      const dist = parseNum(m[1], lineNo);
      const spd = m[2] ? parseNum(m[2], lineNo) ?? 58 : 58;
      if (dist !== null) out.push({ kind: 'straight', distanceMm: dist, speedPct: Math.max(15, Math.min(100, Math.abs(spd))), line: lineNo });
      return;
    }

    // turn
    m = trimmed.match(/^(?:robot|drive|drivebase)\.turn\(\s*([^,)]+)(?:\s*,\s*([^)]+))?\)/i)
      || trimmed.match(/^turn\(\s*([^,)]+)(?:\s*,\s*([^)]+))?\)/i);
    if (m) {
      const ang = parseNum(m[1], lineNo);
      if (ang !== null) out.push({ kind: 'turn', angleDeg: ang, speedPct: 48, line: lineNo });
      return;
    }

    // arm / motor target angle
    m = trimmed.match(/^(arm|arm_f|arm_e|arm_l|arm_r|left_arm|right_arm)\.(?:run_target|target)\(\s*(?:[^,)]+,\s*)?([^,)]+)\)/i)
      || trimmed.match(/^arm\(\s*([^,)]+)(?:\s*,\s*['"]?(both|left|right)['"]?)?\)/i);
    if (m) {
      if (trimmed.toLowerCase().startsWith('arm(')) {
        const deg = parseNum(m[1], lineNo);
        const sideToken = (m[2] || 'both').toLowerCase() as 'both' | 'left' | 'right';
        if (deg !== null) out.push({ kind: 'arm', targetDeg: deg, sides: sideToken, line: lineNo });
      } else {
        const id = m[1].toLowerCase();
        const deg = parseNum(m[2], lineNo);
        const sides: 'both' | 'left' | 'right' =
          id.endsWith('_f') || id.endsWith('_l') || id.includes('left')
            ? 'left'
            : id.endsWith('_e') || id.endsWith('_r') || id.includes('right')
            ? 'right'
            : 'both';
        if (deg !== null) out.push({ kind: 'arm', targetDeg: deg, sides, line: lineNo });
      }
      return;
    }

    // drive_speed(leftPct, rightPct, durationS)
    m = trimmed.match(/^(?:robot\.)?drive\(\s*([^,)]+),\s*([^,)]+)(?:,\s*([^)]+))?\)/i);
    if (m) {
      const l = parseNum(m[1], lineNo);
      const r = parseNum(m[2], lineNo);
      const dur = m[3] ? parseNum(m[3], lineNo) ?? 0.5 : 0.5;
      if (l !== null && r !== null) {
        out.push({ kind: 'drive_speed', leftPct: Math.max(-100, Math.min(100, l)), rightPct: Math.max(-100, Math.min(100, r)), durationS: Math.max(0.05, dur), line: lineNo });
      }
      return;
    }

    // wait (ms)
    m = trimmed.match(/^(?:wait|time\.sleep_ms)\(\s*([^)]+)\)/i);
    if (m) {
      const ms = parseNum(m[1], lineNo);
      if (ms !== null) out.push({ kind: 'wait', seconds: Math.max(0, ms / 1000), line: lineNo });
      return;
    }
    m = trimmed.match(/^(?:sleep|time\.sleep)\(\s*([^)]+)\)/i);
    if (m) {
      const s = parseNum(m[1], lineNo);
      if (s !== null) out.push({ kind: 'wait', seconds: Math.max(0, s), line: lineNo });
      return;
    }

    // stop
    if (/^(?:robot|drive|drivebase)\.stop\(\)|^stop\(\)/i.test(trimmed)) {
      out.push({ kind: 'stop', line: lineNo });
      return;
    }

    // print
    m = trimmed.match(/^print\((.*)\)$/);
    if (m) {
      out.push({ kind: 'print', message: m[1].trim().replace(/^['"]|['"]$/g, ''), line: lineNo });
      return;
    }

    // Explicitly flag unsupported instructions so users know exactly what isn't supported yet
    errors.push(`${lineNo}행: 아직 지원되지 않는 Python/Pybricks 명령입니다 → "${trimmed}"`);
  };

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const trimmed = raw.trim();
    const lineNo = i + 1;
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Support bounded `for i in range(N):` loops cleanly
    const forMatch = trimmed.match(/^for\s+\w+\s+in\s+range\(\s*(\d+)\s*\):$/);
    if (forMatch) {
      const count = Math.min(20, Math.max(0, parseInt(forMatch[1], 10)));
      const baseIndent = raw.search(/\S/);
      const body: Array<{ text: string; lineNo: number }> = [];
      let j = i + 1;
      while (j < rawLines.length) {
        const nextRaw = rawLines[j];
        const nextTrim = nextRaw.trim();
        if (!nextTrim || nextTrim.startsWith('#')) {
          j++;
          continue;
        }
        const indent = nextRaw.search(/\S/);
        if (indent > baseIndent) {
          body.push({ text: nextTrim, lineNo: j + 1 });
          j++;
        } else {
          break;
        }
      }
      if (body.length === 0) {
        errors.push(`${lineNo}행: for 반복문 본문이 비어 있습니다.`);
      } else {
        for (let iter = 0; iter < count; iter++) {
          for (const bl of body) compileBodyLine(bl.text, bl.lineNo, commands);
        }
      }
      i = j - 1;
      continue;
    }

    compileBodyLine(trimmed, lineNo, commands);
  }

  return {
    ok: errors.length === 0 && commands.length > 0,
    commands,
    errors,
    warnings,
  };
}

export interface PythonRunnerState {
  running: boolean;
  finished: boolean;
  cmdIndex: number;
  activeLine: number;
  cmdElapsedS: number;
  startXMm: number;
  startZMm: number;
  startYawDeg: number;
  armFTargetDeg: number;
  armETargetDeg: number;
  logs: string[];
  error: string | null;
}

export function createPythonRunnerState(): PythonRunnerState {
  return {
    running: false,
    finished: false,
    cmdIndex: 0,
    activeLine: 0,
    cmdElapsedS: 0,
    startXMm: 0,
    startZMm: 0,
    startYawDeg: 0,
    armFTargetDeg: 0,
    armETargetDeg: 0,
    logs: [],
    error: null,
  };
}

/**
 * Evaluates the current Python command against live physics state and returns
 * motor commands to feed into the 480 Hz physics engine.
 */
export function tickPythonRunner(
  runner: PythonRunnerState,
  commands: SimCommand[],
  state: SimState,
  dt: number
): DriveInputs {
  const baseInputs: DriveInputs = {
    throttle: 0,
    steer: 0,
    leftMotorPct: 0,
    rightMotorPct: 0,
    armFTargetDeg: runner.armFTargetDeg,
    armETargetDeg: runner.armETargetDeg,
    armFSpeedPct: 0,
    armESpeedPct: 0,
  };

  if (!runner.running || runner.finished) return baseInputs;

  if (runner.cmdIndex >= commands.length) {
    runner.running = false;
    runner.finished = true;
    runner.activeLine = 0;
    runner.logs.push(`[${state.timeS.toFixed(2)}s] 프로그램 완료`);
    return baseInputs;
  }

  const cmd = commands[runner.cmdIndex];
  runner.activeLine = cmd.line;

  const advance = () => {
    runner.cmdIndex += 1;
    runner.cmdElapsedS = 0;
    runner.startXMm = state.xMm;
    runner.startZMm = state.zMm;
    runner.startYawDeg = state.yawDeg;
  };

  if (runner.cmdElapsedS === 0) {
    runner.startXMm = state.xMm;
    runner.startZMm = state.zMm;
    runner.startYawDeg = state.yawDeg;
  }
  runner.cmdElapsedS += dt;

  switch (cmd.kind) {
    case 'straight': {
      const dx = state.xMm - runner.startXMm;
      const dz = state.zMm - runner.startZMm;
      const rad = (runner.startYawDeg * Math.PI) / 180;
      const traveled = dx * Math.sin(rad) + dz * Math.cos(rad);
      const remain = cmd.distanceMm - traveled;
      if (Math.abs(remain) <= 3.0 || runner.cmdElapsedS > Math.max(2.5, Math.abs(cmd.distanceMm) / 45 + 1.5)) {
        advance();
      } else {
        const dir = remain >= 0 ? 1 : -1;
        const ramp = Math.min(1, Math.max(0.28, Math.abs(remain) / 45));
        const pct = dir * cmd.speedPct * ramp;
        baseInputs.leftMotorPct = pct;
        baseInputs.rightMotorPct = pct;
      }
      break;
    }
    case 'turn': {
      // Standard Pybricks convention: +angleDeg = clockwise (right turn, -yawDeg in Three.js Y-up)
      const turned = -(state.yawDeg - runner.startYawDeg);
      const remain = cmd.angleDeg - turned;
      if (Math.abs(remain) <= 1.2 || runner.cmdElapsedS > 4.0) {
        advance();
      } else {
        const dir = remain >= 0 ? 1 : -1;
        const ramp = Math.min(1, Math.max(0.28, Math.abs(remain) / 28));
        const pct = dir * cmd.speedPct * ramp;
        baseInputs.leftMotorPct = pct;
        baseInputs.rightMotorPct = -pct;
      }
      break;
    }
    case 'arm': {
      if (cmd.sides === 'both' || cmd.sides === 'left') runner.armFTargetDeg = cmd.targetDeg;
      if (cmd.sides === 'both' || cmd.sides === 'right') runner.armETargetDeg = cmd.targetDeg;
      baseInputs.armFTargetDeg = runner.armFTargetDeg;
      baseInputs.armETargetDeg = runner.armETargetDeg;
      advance();
      break;
    }
    case 'drive_speed': {
      baseInputs.leftMotorPct = cmd.leftPct;
      baseInputs.rightMotorPct = cmd.rightPct;
      if (runner.cmdElapsedS >= cmd.durationS) advance();
      break;
    }
    case 'wait': {
      if (runner.cmdElapsedS >= cmd.seconds) advance();
      break;
    }
    case 'print': {
      runner.logs.push(`[${state.timeS.toFixed(2)}s] ${cmd.message}`);
      advance();
      break;
    }
    case 'stop': {
      runner.running = false;
      runner.finished = true;
      runner.logs.push(`[${state.timeS.toFixed(2)}s] robot.stop()`);
      break;
    }
  }

  return baseInputs;
}

/**
 * Generates a deterministic/stochastic batch controller function for Monte Carlo runs
 * matching the currently compiled Python commands.
 */
export function buildBatchControllerFromCommands(commands: SimCommand[]) {
  return {
    durationS: Math.max(
      4,
      commands.reduce((acc, c) => {
        if (c.kind === 'wait') return acc + c.seconds;
        if (c.kind === 'straight') return acc + Math.max(0.8, Math.abs(c.distanceMm) / 145);
        if (c.kind === 'turn') return acc + Math.max(0.6, Math.abs(c.angleDeg) / 90);
        if (c.kind === 'drive_speed') return acc + c.durationS;
        return acc + 0.15;
      }, 0) + 1.0
    ),
    createController: () => {
      const runner = createPythonRunnerState();
      runner.running = true;
      return (_t: number, state: SimState) => tickPythonRunner(runner, commands, state, 1 / 60);
    },
  };
}
