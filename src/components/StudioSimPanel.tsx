import React, { useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Gamepad2,
  MapPin,
  Layers,
  Code2,
  BarChart3,
  Eye,
  Upload,
  Download,
  Square,
  ChevronRight,
} from 'lucide-react';
import { AnalyzedRobot, DataConfidence } from '../utils/robotKinematics';
import {
  ArenaPresetId,
  BatchStats,
  BrakeMode,
  SimConfig,
  SimState,
} from '../utils/robotPhysics';
import {
  PYTHON_PRESETS,
  PythonCompileResult,
} from '../utils/robotPythonRunner';

export interface DebugOverlayFlags {
  bodyTint: boolean;
  colliders: boolean;
  pivotAxes: boolean;
  comMarker: boolean;
  bandVectors: boolean;
  sensorRays: boolean;
  trail: boolean;
}

export const DEFAULT_DEBUG_FLAGS: DebugOverlayFlags = {
  bodyTint: false,
  colliders: false,
  pivotAxes: false,
  comMarker: false,
  bandVectors: false,
  sensorRays: false,
  trail: false,
};

type SimTab = 'drive' | 'arena' | 'physics' | 'structure' | 'python' | 'batch';

interface StudioSimPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  robot: AnalyzedRobot | null;
  simConfig: SimConfig | null;
  simState: SimState | null;
  simRunning: boolean;
  fps: number;
  onToggleRun: () => void;
  onReset: () => void;
  onUpdateConfig: (patch: Partial<SimConfig>) => void;
  onHoldDrive: (throttle: number, steer: number) => void;
  armFTargetDeg: number;
  armETargetDeg: number;
  linkArms: boolean;
  onToggleLinkArms: () => void;
  onSetArmTarget: (side: 'left' | 'right' | 'both', deg: number) => void;
  pythonCode: string;
  onChangePythonCode: (code: string) => void;
  pythonCompile: PythonCompileResult | null;
  pythonRunning: boolean;
  pythonActiveLine: number;
  pythonLogs: string[];
  onRunPython: () => void;
  onStopPython: () => void;
  batchStats: BatchStats | null;
  onRunBatch: (count: number, deterministic: boolean) => void;
  debugFlags: DebugOverlayFlags;
  onUpdateDebug: (patch: Partial<DebugOverlayFlags>) => void;
}

const CONF_LABEL: Record<DataConfidence, { text: string; cls: string }> = {
  'file-confirmed': { text: '파일 확인', cls: 'bg-zinc-900 text-white' },
  calibrated: { text: '보정값', cls: 'bg-zinc-200 text-zinc-900' },
  inferred: { text: '자동 추정', cls: 'bg-zinc-100 text-zinc-700 border border-zinc-300' },
  'user-override': { text: '사용자 수정', cls: 'bg-zinc-800 text-white' },
};

const TABS: Array<{ id: SimTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'drive', label: '구동', icon: Gamepad2 },
  { id: 'physics', label: '물리', icon: SlidersHorizontal },
  { id: 'arena', label: '경기장', icon: MapPin },
  { id: 'structure', label: '구조', icon: Layers },
  { id: 'python', label: '코드', icon: Code2 },
  { id: 'batch', label: '배치', icon: BarChart3 },
];

export const StudioSimPanel: React.FC<StudioSimPanelProps> = ({
  open,
  onToggleOpen,
  robot,
  simConfig,
  simState,
  simRunning,
  fps,
  onToggleRun,
  onReset,
  onUpdateConfig,
  onHoldDrive,
  armFTargetDeg,
  armETargetDeg,
  linkArms,
  onToggleLinkArms,
  onSetArmTarget,
  pythonCode,
  onChangePythonCode,
  pythonCompile,
  pythonRunning,
  pythonActiveLine,
  pythonLogs,
  onRunPython,
  onStopPython,
  batchStats,
  onRunBatch,
  debugFlags,
  onUpdateDebug,
}) => {
  const [tab, setTab] = useState<SimTab>('drive');
  const [batchCount, setBatchCount] = useState(25);
  const [batchDeterministic, setBatchDeterministic] = useState(false);
  const [showDebugMenu, setShowDebugMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="absolute top-3 right-3 z-20 px-2.5 py-1.5 bg-white border border-zinc-300 hover:bg-zinc-100 text-xs font-medium text-zinc-900 flex items-center gap-1.5 cursor-pointer"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>시뮬레이션 패널</span>
      </button>
    );
  }

  if (!robot || !simConfig || !simState) {
    return (
      <div className="absolute top-0 right-0 bottom-0 w-80 max-w-[90%] bg-white border-l border-zinc-300 z-20 flex items-center justify-center p-4 text-xs text-zinc-600">
        로봇 구조 분석 중...
      </div>
    );
  }

  const handleImportPy = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onChangePythonCode(reader.result);
    };
    reader.readAsText(f);
    e.target.value = '';
  };

  const handleExportPy = () => {
    const blob = new Blob([pythonCode], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${robot.profile}_mission.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeDebugCount = Object.values(debugFlags).filter(Boolean).length;

  return (
    <aside className="absolute top-0 right-0 bottom-0 w-[332px] max-w-[94%] bg-white border-l border-zinc-300 z-20 flex flex-col text-zinc-950 select-none">
      {/* Top Action Bar */}
      <div className="px-3 py-2 border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-black truncate">
            {robot.profileLabel}
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            t={simState.timeS.toFixed(2)}s · {Math.round(simState.xMm)}, {Math.round(simState.zMm)}mm · {simState.yawDeg.toFixed(1)}°
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleRun}
            className="p-1.5 bg-black text-white hover:bg-zinc-800 cursor-pointer"
            title={simRunning ? '일시 정지' : '실행'}
            aria-label={simRunning ? '일시 정지' : '실행'}
          >
            {simRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="p-1.5 border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer"
            title="초기 위치로 재설정"
            aria-label="초기 위치로 재설정"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleOpen}
            className="p-1.5 text-zinc-500 hover:text-black hover:bg-zinc-100 cursor-pointer"
            title="패널 접기"
            aria-label="패널 접기"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-6 border-b border-zinc-200 bg-zinc-50 shrink-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-2 text-[10px] font-medium flex flex-col items-center gap-0.5 border-b-2 transition-colors cursor-pointer ${
              tab === id
                ? 'border-black bg-white text-black font-semibold'
                : 'border-transparent text-zinc-500 hover:text-black'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {/* ================= DRIVE ================= */}
        {tab === 'drive' && (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-700">
                <span>직접 주행 (W/A/S/D · 방향키)</span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {Math.round(simState.linearVelMmS)} mm/s
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 w-36 mx-auto">
                <div />
                <button
                  type="button"
                  onPointerDown={() => onHoldDrive(0.85, 0)}
                  onPointerUp={() => onHoldDrive(0, 0)}
                  onPointerLeave={() => onHoldDrive(0, 0)}
                  onPointerCancel={() => onHoldDrive(0, 0)}
                  className="py-2 bg-zinc-100 hover:bg-zinc-200 active:bg-black active:text-white border border-zinc-300 font-mono font-bold text-xs cursor-pointer"
                >
                  W
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => onHoldDrive(0, -0.65)}
                  onPointerUp={() => onHoldDrive(0, 0)}
                  onPointerLeave={() => onHoldDrive(0, 0)}
                  onPointerCancel={() => onHoldDrive(0, 0)}
                  className="py-2 bg-zinc-100 hover:bg-zinc-200 active:bg-black active:text-white border border-zinc-300 font-mono font-bold text-xs cursor-pointer"
                >
                  A
                </button>
                <button
                  type="button"
                  onPointerDown={() => onHoldDrive(-0.75, 0)}
                  onPointerUp={() => onHoldDrive(0, 0)}
                  onPointerLeave={() => onHoldDrive(0, 0)}
                  onPointerCancel={() => onHoldDrive(0, 0)}
                  className="py-2 bg-zinc-100 hover:bg-zinc-200 active:bg-black active:text-white border border-zinc-300 font-mono font-bold text-xs cursor-pointer"
                >
                  S
                </button>
                <button
                  type="button"
                  onPointerDown={() => onHoldDrive(0, 0.65)}
                  onPointerUp={() => onHoldDrive(0, 0)}
                  onPointerLeave={() => onHoldDrive(0, 0)}
                  onPointerCancel={() => onHoldDrive(0, 0)}
                  className="py-2 bg-zinc-100 hover:bg-zinc-200 active:bg-black active:text-white border border-zinc-300 font-mono font-bold text-xs cursor-pointer"
                >
                  D
                </button>
              </div>
            </div>

            {/* Arm / Gripper Controls */}
            <div className="border-t border-zinc-200 pt-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-black">팔 / 집게 모터 제어</span>
                <button
                  type="button"
                  onClick={onToggleLinkArms}
                  className={`px-1.5 py-0.5 text-[10px] border cursor-pointer ${
                    linkArms
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-zinc-700 border-zinc-300'
                  }`}
                >
                  {linkArms ? '좌우 연동' : '개별 제어'}
                </button>
              </div>
              <div className="flex gap-1">
                {[0, 75, 110, 145].map((ang) => (
                  <button
                    key={ang}
                    type="button"
                    onClick={() => onSetArmTarget('both', ang)}
                    className="flex-1 py-1 text-[10px] font-mono border border-zinc-300 bg-zinc-50 hover:bg-zinc-200 cursor-pointer"
                  >
                    {ang === 0 ? '닫힘 0°' : ang === 145 ? '완전개방' : `${ang}°`}
                  </button>
                ))}
              </div>
              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono text-zinc-600">
                  <span>리프트 F ({robot.drive.leftArmPort})</span>
                  <span>목표 {Math.round(armFTargetDeg)}° · 실제 {simState.motors.armF.angleDeg.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  min={robot.bodyMap.get('arm_f')?.minDeg ?? -90}
                  max={robot.bodyMap.get('arm_f')?.maxDeg ?? 145}
                  value={armFTargetDeg}
                  onChange={(e) => onSetArmTarget(linkArms ? 'both' : 'left', Number(e.target.value))}
                  className="w-full accent-black cursor-pointer"
                />
              </label>
              {!linkArms && (
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-zinc-600">
                    <span>리프트 E ({robot.drive.rightArmPort})</span>
                    <span>목표 {Math.round(armETargetDeg)}° · 실제 {simState.motors.armE.angleDeg.toFixed(1)}°</span>
                  </div>
                  <input
                    type="range"
                    min={robot.bodyMap.get('arm_e')?.minDeg ?? -90}
                    max={robot.bodyMap.get('arm_e')?.maxDeg ?? 145}
                    value={armETargetDeg}
                    onChange={(e) => onSetArmTarget('right', Number(e.target.value))}
                    className="w-full accent-black cursor-pointer"
                  />
                </label>
              )}

              {/* Passive elastic caps & live rubber band readout */}
              {simState.bands.length > 0 && (
                <div className="bg-zinc-50 border border-zinc-200 p-2 space-y-1 text-[10px] font-mono">
                  <div className="flex justify-between text-zinc-700 font-semibold">
                    <span>수동 캡 / 고무줄 장력</span>
                    <span>{simConfig.bandEnabled ? `k=${simConfig.bandStiffnessNPerMm.toFixed(3)}` : '해제됨'}</span>
                  </div>
                  {simState.bands.map((b, idx) => (
                    <div key={b.id} className="flex justify-between text-zinc-600">
                      <span>{idx === 0 ? 'L' : 'R'} 캡 {(idx === 0 ? simState.capFAngleDeg : simState.capEAngleDeg).toFixed(1)}°</span>
                      <span>
                        L={b.lengthMm.toFixed(1)}mm ·{' '}
                        <strong className={b.slack ? 'text-zinc-400' : 'text-black'}>
                          {b.tensionN.toFixed(2)}N
                        </strong>
                        {b.slack ? ' (이완)' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Motor Encoders / Torque / Stall */}
            <div className="border-t border-zinc-200 pt-2.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-black">모터 상태 / 엔코더</div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                {[simState.motors.leftDrive, simState.motors.rightDrive, simState.motors.armF, simState.motors.armE].map((m) => (
                  <div key={m.port} className="p-1.5 border border-zinc-200 bg-zinc-50">
                    <div className="flex justify-between font-bold text-black">
                      <span>포트 {m.port}</span>
                      <span>{m.stalled ? 'STALL' : `${Math.round(m.loadPct)}%`}</span>
                    </div>
                    <div className="text-zinc-600">{Math.round(m.angleDeg)}° · {Math.round(m.angularVelDegS)}°/s</div>
                    <div className="text-zinc-500">τ={m.torqueNm.toFixed(3)} N·m</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Sensors */}
            {simState.sensors.length > 0 && (
              <div className="border-t border-zinc-200 pt-2.5 space-y-1.5">
                <div className="text-[11px] font-semibold text-black">실시간 센서</div>
                <div className="space-y-1 font-mono text-[10px]">
                  {simState.sensors.map((s) => (
                    <div key={s.id} className="flex items-center justify-between px-2 py-1 border border-zinc-200 bg-white">
                      <span className="truncate">{s.label} ({s.port})</span>
                      {s.role === 'color' && (
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span className="w-2.5 h-2.5 border border-zinc-400" style={{ backgroundColor: s.colorHex }} />
                          <span>{s.colorName} {s.reflectionPct}%</span>
                        </span>
                      )}
                      {s.role === 'distance' && <span>{Math.round(s.distanceMm)} mm</span>}
                      {s.role === 'force' && <span>{s.pressed ? `접촉 ${s.forceN.toFixed(1)}N` : '해제'}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[10px] font-mono text-zinc-500 pt-1 border-t border-zinc-200">
              상태: {simState.lastEvent}
            </div>
          </>
        )}

        {/* ================= PHYSICS ================= */}
        {tab === 'physics' && (
          <div className="space-y-3">
            {/* Rubber Band Physics */}
            <div className="border border-zinc-300 p-2.5 space-y-2 bg-zinc-50">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-black">고무줄 탄성 모델</span>
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ bandEnabled: !simConfig.bandEnabled })}
                  className={`px-2 py-0.5 text-[10px] border cursor-pointer ${
                    simConfig.bandEnabled
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-zinc-700 border-zinc-300'
                  }`}
                >
                  {simConfig.bandEnabled ? '고무줄 장착' : '고무줄 제거'}
                </button>
              </div>
              <p className="text-[10px] font-mono text-zinc-600">
                F = max(0, k·(L − L0) + c·dL/dt) · 이완 시 압축력 0
              </p>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>탄성 계수 k (N/mm)</span>
                  <span>{simConfig.bandStiffnessNPerMm.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min={0.01}
                  max={0.25}
                  step={0.005}
                  value={simConfig.bandStiffnessNPerMm}
                  onChange={(e) => onUpdateConfig({ bandStiffnessNPerMm: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>자연 길이 L0 (mm)</span>
                  <span>{simConfig.bandRestLengthMm.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={42}
                  step={0.5}
                  value={simConfig.bandRestLengthMm}
                  onChange={(e) => onUpdateConfig({ bandRestLengthMm: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>감쇠 계수 c (N·s/mm)</span>
                  <span>{simConfig.bandDampingNsPerMm.toFixed(4)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.04}
                  step={0.001}
                  value={simConfig.bandDampingNsPerMm}
                  onChange={(e) => onUpdateConfig({ bandDampingNsPerMm: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between text-[10px] pt-1 cursor-pointer">
                <span>비선형 탄성 (고신장 경화 곡선)</span>
                <input
                  type="checkbox"
                  checked={simConfig.bandNonlinear}
                  onChange={(e) => onUpdateConfig({ bandNonlinear: e.target.checked })}
                  className="accent-black"
                />
              </label>
            </div>

            {/* Friction & Drive */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-black">마찰 · 기어비 · 모터</div>
              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>바퀴-매트 마찰 계수 μ</span>
                  <span>{simConfig.floorFrictionMu.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1.2}
                  step={0.05}
                  value={simConfig.floorFrictionMu}
                  onChange={(e) => onUpdateConfig({ floorFrictionMu: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>집게-타워 파지 마찰 μ_grip</span>
                  <span>{simConfig.gripFrictionMu.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.2}
                  step={0.05}
                  value={simConfig.gripFrictionMu}
                  onChange={(e) => onUpdateConfig({ gripFrictionMu: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>구동 기어비 (감속비)</span>
                  <span>{simConfig.driveGearRatio.toFixed(2)} : 1</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={4.0}
                  step={0.1}
                  value={simConfig.driveGearRatio}
                  onChange={(e) => onUpdateConfig({ driveGearRatio: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>바퀴 직경 (mm)</span>
                  <span>{simConfig.wheelDiameterMm.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={0.5}
                  value={simConfig.wheelDiameterMm}
                  onChange={(e) => onUpdateConfig({ wheelDiameterMm: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono">
                  <span>윤거 (좌우 바퀴 간격 mm)</span>
                  <span>{simConfig.trackWidthMm.toFixed(0)}</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={240}
                  step={2}
                  value={simConfig.trackWidthMm}
                  onChange={(e) => onUpdateConfig({ trackWidthMm: Number(e.target.value) })}
                  className="w-full accent-black cursor-pointer"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[10px] font-mono text-zinc-600">정지 제동 모드</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['coast', 'brake', 'hold'] as BrakeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateConfig({ brakeMode: mode })}
                      className={`py-1 text-[10px] font-mono border cursor-pointer ${
                        simConfig.brakeMode === mode
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-zinc-700 border-zinc-300'
                      }`}
                    >
                      {mode.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= ARENA ================= */}
        {tab === 'arena' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-black">경기장 프리셋</div>
              <div className="grid grid-cols-3 gap-1">
                {([
                  ['wro2026', 'WRO 2026'],
                  ['wro2025', 'WRO 2025'],
                  ['empty', '빈 바닥'],
                ] as Array<[ArenaPresetId, string]>).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateConfig({ arenaPreset: id })}
                    className={`py-1.5 text-[10px] font-medium border cursor-pointer ${
                      simConfig.arenaPreset === id
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-zinc-700 border-zinc-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {simConfig.arenaPreset === 'wro2026' && (
              <div className="border border-zinc-200 p-2.5 space-y-2 bg-zinc-50">
                <div className="text-[11px] font-semibold text-black">타워 배치 / 치수</div>
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono">
                    <span>타워 폭 (mm)</span>
                    <span>{simConfig.towerWidthMm}</span>
                  </div>
                  <input
                    type="range"
                    min={44}
                    max={84}
                    step={2}
                    value={simConfig.towerWidthMm}
                    onChange={(e) => onUpdateConfig({ towerWidthMm: Number(e.target.value) })}
                    className="w-full accent-black cursor-pointer"
                  />
                </label>
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono">
                    <span>초기 X 오프셋 (mm)</span>
                    <span>{simConfig.towerOffsetMm}</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={2}
                    value={simConfig.towerOffsetMm}
                    onChange={(e) => onUpdateConfig({ towerOffsetMm: Number(e.target.value) })}
                    className="w-full accent-black cursor-pointer"
                  />
                </label>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-black">물체 상태 ({simState.blocks.length})</div>
              {simState.blocks.length === 0 ? (
                <p className="text-[11px] text-zinc-500">배치된 물체가 없습니다.</p>
              ) : (
                simState.blocks.map((blk) => (
                  <div key={blk.id} className="p-2 border border-zinc-200 bg-white text-[10px] font-mono space-y-0.5">
                    <div className="flex items-center justify-between font-bold text-black">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 border border-zinc-400" style={{ backgroundColor: blk.colorHex }} />
                        {blk.label}
                      </span>
                      <span>
                        {blk.grippedBy
                          ? `파지(${blk.grippedBy === 'left' ? 'L' : 'R'})`
                          : blk.inZone
                          ? '구역 안'
                          : blk.dropped
                          ? '드롭됨'
                          : '자유'}
                      </span>
                    </div>
                    <div className="text-zinc-600">
                      위치 ({Math.round(blk.xMm)}, {Math.round(blk.zMm)})mm · y={Math.round(blk.yMm)}mm
                    </div>
                    <div className="text-zinc-500">
                      협지력 F_n={blk.clampForceN.toFixed(2)}N · 마찰 여유={blk.gripRatio.toFixed(2)}×
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
              <div className="p-1.5 bg-zinc-50 border border-zinc-200">
                <div className="text-zinc-500">드롭</div>
                <div className="font-bold text-black">{simState.dropCount}</div>
              </div>
              <div className="p-1.5 bg-zinc-50 border border-zinc-200">
                <div className="text-zinc-500">벽 충돌</div>
                <div className="font-bold text-black">{simState.wallHitCount}</div>
              </div>
              <div className="p-1.5 bg-zinc-50 border border-zinc-200">
                <div className="text-zinc-500">밀림</div>
                <div className="font-bold text-black">{simState.blockPushCount}</div>
              </div>
            </div>
          </div>
        )}

        {/* ================= STRUCTURE ================= */}
        {tab === 'structure' && (
          <div className="space-y-3">
            {robot.warnings.length > 0 && (
              <div className="p-2 bg-zinc-100 border border-zinc-300 text-[10px] text-zinc-800 space-y-1">
                {robot.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-black">분리된 강체 ({robot.bodies.length})</div>
              {robot.bodies.map((b) => {
                const badge = CONF_LABEL[b.confidence];
                return (
                  <div key={b.id} className="p-2 border border-zinc-200 bg-white space-y-0.5 text-[10px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-black truncate">{b.label}</span>
                      <span className={`px-1 py-0.5 text-[9px] font-mono shrink-0 ${badge.cls}`}>{badge.text}</span>
                    </div>
                    <div className="font-mono text-zinc-600">
                      {b.partCount} 부품 · {b.massKg.toFixed(3)} kg · {b.jointType}
                    </div>
                    <div className="text-zinc-500 leading-snug">{b.note}</div>
                  </div>
                );
              })}
            </div>

            {robot.gearConstraints.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-black">기어 맞물림 ({robot.gearConstraints.length})</div>
                {robot.gearConstraints.map((g) => (
                  <div key={g.id} className="p-2 border border-zinc-200 bg-zinc-50 text-[10px] font-mono">
                    <div className="font-bold text-black">
                      {g.driverTeeth}T : {g.drivenTeeth}T ({g.meshType}, 비 {g.ratio.toFixed(2)})
                    </div>
                    <div className="text-zinc-600">{g.note}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= PYTHON ================= */}
        {tab === 'python' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              {(Object.entries(PYTHON_PRESETS) as Array<[keyof typeof PYTHON_PRESETS, { label: string; code: string }]>).map(([k, p]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onChangePythonCode(p.code)}
                  className="px-2 py-1 text-[10px] border border-zinc-300 bg-zinc-50 hover:bg-zinc-200 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <textarea
              value={pythonCode}
              onChange={(e) => onChangePythonCode(e.target.value)}
              spellCheck={false}
              rows={11}
              className="w-full p-2 font-mono text-[10px] leading-relaxed border border-zinc-300 bg-zinc-950 text-zinc-100 focus:outline-none focus:border-black"
              aria-label="Python / Pybricks 코드 편집기"
            />

            <div className="flex items-center gap-1.5">
              {pythonRunning ? (
                <button
                  type="button"
                  onClick={onStopPython}
                  className="flex-1 py-1.5 bg-zinc-800 text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  <span>정지</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRunPython}
                  className="flex-1 py-1.5 bg-black hover:bg-zinc-800 text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>코드 실행</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 border border-zinc-300 hover:bg-zinc-100 cursor-pointer"
                title=".py 불러오기"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleExportPy}
                className="p-1.5 border border-zinc-300 hover:bg-zinc-100 cursor-pointer"
                title=".py 내보내기"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <input ref={fileInputRef} type="file" accept=".py,.txt" className="hidden" onChange={handleImportPy} />
            </div>

            {pythonActiveLine > 0 && (
              <div className="text-[10px] font-mono text-zinc-700">
                실행 중: {pythonActiveLine}행
              </div>
            )}

            {pythonCompile && pythonCompile.errors.length > 0 && (
              <div className="p-2 border border-red-300 bg-red-50 text-red-900 text-[10px] font-mono space-y-0.5">
                {pythonCompile.errors.slice(0, 6).map((err, idx) => (
                  <div key={idx}>{err}</div>
                ))}
              </div>
            )}

            {pythonLogs.length > 0 && (
              <div className="p-2 border border-zinc-200 bg-zinc-50 font-mono text-[10px] text-zinc-700 max-h-24 overflow-y-auto space-y-0.5">
                {pythonLogs.slice(-8).map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= BATCH MONTE CARLO ================= */}
        {tab === 'batch' && (
          <div className="space-y-3">
            <div className="space-y-2 border border-zinc-200 p-2.5 bg-zinc-50">
              <div className="text-[11px] font-bold text-black">헤드리스 몬테카를로 검증</div>
              <div className="flex flex-wrap gap-1">
                {[1, 10, 25, 50, 100].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setBatchCount(n)}
                    className={`px-2 py-1 text-[10px] font-mono border cursor-pointer ${
                      batchCount === n ? 'bg-black text-white border-black' : 'bg-white text-zinc-700 border-zinc-300'
                    }`}
                  >
                    {n}회
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between text-[10px] cursor-pointer">
                <span>결정론적 실행 (오차·노이즈 제거)</span>
                <input
                  type="checkbox"
                  checked={batchDeterministic}
                  onChange={(e) => setBatchDeterministic(e.target.checked)}
                  className="accent-black"
                />
              </label>
              <button
                type="button"
                onClick={() => onRunBatch(batchCount, batchDeterministic)}
                className="w-full py-1.5 bg-black hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer"
              >
                현재 코드로 {batchCount}회 실행
              </button>
            </div>

            {batchStats && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                  <div className="p-2 border border-zinc-200 bg-white">
                    <div className="text-zinc-500">성공률</div>
                    <div className="text-sm font-bold text-black">{batchStats.successRatePct.toFixed(1)}%</div>
                    <div className="text-zinc-500">{batchStats.successCount}/{batchStats.totalRuns}</div>
                  </div>
                  <div className="p-2 border border-zinc-200 bg-white">
                    <div className="text-zinc-500">평균 오차</div>
                    <div className="text-sm font-bold text-black">{batchStats.meanErrorMm.toFixed(1)}mm</div>
                    <div className="text-zinc-500">
                      {batchStats.minErrorMm.toFixed(0)}~{batchStats.maxErrorMm.toFixed(0)}mm
                    </div>
                  </div>
                  <div className="p-1.5 border border-zinc-200 bg-zinc-50">
                    드롭 합계: <strong>{batchStats.totalDrops}</strong>
                  </div>
                  <div className="p-1.5 border border-zinc-200 bg-zinc-50">
                    벽 충돌: <strong>{batchStats.totalWallHits}</strong>
                  </div>
                </div>

                {/* Inline SVG Trajectory Comparison Overlay */}
                <div className="border border-zinc-200 bg-white p-1.5">
                  <div className="text-[10px] font-mono text-zinc-500 mb-1">궤적 비교 (탑뷰)</div>
                  <svg viewBox="-320 -260 640 520" className="w-full h-36 bg-zinc-50 border border-zinc-100">
                    <line x1="-320" y1="0" x2="320" y2="0" stroke="#e4e4e7" strokeWidth="1" />
                    <line x1="0" y1="-260" x2="0" y2="260" stroke="#e4e4e7" strokeWidth="1" />
                    {batchStats.runs.slice(0, 50).map((run) => {
                      const pts = run.trajectory.map(([x, z]) => `${x.toFixed(1)},${(-z).toFixed(1)}`).join(' ');
                      return (
                        <polyline
                          key={run.runIndex}
                          fill="none"
                          stroke={run.success ? '#18181b' : '#dc2626'}
                          strokeOpacity={batchStats.totalRuns > 10 ? 0.32 : 0.85}
                          strokeWidth={batchStats.totalRuns > 10 ? 1.5 : 2.5}
                          points={pts}
                        />
                      );
                    })}
                    <circle cx="0" cy="0" r="5" fill="#18181b" />
                  </svg>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Real-Time Debug Diagnostics & 3D Overlays Footer (All 3D overlays OFF by default) */}
      <div className="border-t border-zinc-200 bg-zinc-50 shrink-0">
        <button
          type="button"
          onClick={() => setShowDebugMenu((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-[10px] font-mono text-zinc-700 hover:text-black cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            <span>디버그 모드 · 오버레이 ({activeDebugCount}/7)</span>
            {simState && simState.nanGuardHits > 0 && (
              <span className="px-1 bg-red-600 text-white text-[9px]">NaN {simState.nanGuardHits}</span>
            )}
          </span>
          <span>{showDebugMenu ? '접기' : '펼치기'}</span>
        </button>
        {showDebugMenu && (
          <div className="px-3 pb-2.5 space-y-2 text-[10px] max-h-64 overflow-y-auto">
            {/* Real-time diagnostics grid */}
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 p-2 bg-white border border-zinc-200 font-mono text-[9.5px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-zinc-500">FPS</span>
                <span className="text-zinc-900">{fps > 0 ? fps.toFixed(0) : '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">물리 연산</span>
                <span className="text-zinc-900">{simState ? `${simState.physicsMs.toFixed(2)} ms` : '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">강체/충돌체</span>
                <span className="text-zinc-900">
                  {robot ? `${robot.bodies.length}/${robot.colliderCount}` : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">제약조건</span>
                <span className="text-zinc-900">{robot ? robot.constraintCount : '-'}</span>
              </div>
              <div className="flex justify-between col-span-2">
                <span className="text-zinc-500">위치/회전</span>
                <span className="text-zinc-900">
                  {simState
                    ? `X ${simState.xMm.toFixed(1)} · Z ${simState.zMm.toFixed(1)}mm · ${simState.yawDeg.toFixed(1)}°`
                    : '-'}
                </span>
              </div>
              <div className="flex justify-between col-span-2">
                <span className="text-zinc-500">바퀴 속도</span>
                <span className="text-zinc-900">
                  {simState
                    ? `L ${simState.wheelLVelDegS.toFixed(0)} · R ${simState.wheelRVelDegS.toFixed(0)}°/s`
                    : '-'}
                </span>
              </div>
              {simState && (
                <>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">모터 L</span>
                    <span className="text-zinc-900">
                      {(simState.motors.leftDrive.angularVelDegS / 6).toFixed(0)}RPM · {simState.motors.leftDrive.torqueNm.toFixed(2)}Nm
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">모터 R</span>
                    <span className="text-zinc-900">
                      {(simState.motors.rightDrive.angularVelDegS / 6).toFixed(0)}RPM · {simState.motors.rightDrive.torqueNm.toFixed(2)}Nm
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">팔 F</span>
                    <span className="text-zinc-900">
                      {(simState.motors.armF.angularVelDegS / 6).toFixed(0)}RPM · {simState.motors.armF.torqueNm.toFixed(2)}Nm
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">팔 E</span>
                    <span className="text-zinc-900">
                      {(simState.motors.armE.angularVelDegS / 6).toFixed(0)}RPM · {simState.motors.armE.torqueNm.toFixed(2)}Nm
                    </span>
                  </div>
                  {simState.bands.map((b) => (
                    <div key={b.id} className="flex justify-between col-span-2">
                      <span className="text-zinc-500">{b.label}</span>
                      <span className={b.overStretched ? 'text-red-600' : 'text-zinc-900'}>
                        L {b.lengthMm.toFixed(2)}mm · F {b.tensionN.toFixed(3)}N{b.slack ? ' (느슨)' : ''}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between col-span-2 pt-0.5 border-t border-zinc-100">
                    <span className="text-zinc-500">충돌 상태</span>
                    <span className="text-zinc-900">
                      벽 {simState.wallColliding ? '충돌' : '없음'}({simState.wallHitCount}) · 블록{' '}
                      {simState.blockColliding ? '접촉' : '없음'} · NaN {simState.nanGuardHits}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* 3D Debug Overlay Checkboxes (All OFF by default) */}
            <div className="grid grid-cols-2 gap-1">
              {([
                ['bodyTint', '강체 구분 표시'],
                ['colliders', '충돌체 박스'],
                ['pivotAxes', '회전축/연결점'],
                ['comMarker', '질량 중심(CoM)'],
                ['bandVectors', '고무줄 힘 방향'],
                ['sensorRays', '센서 빔'],
                ['trail', '주행 궤적선'],
              ] as Array<[keyof DebugOverlayFlags, string]>).map(([key, label]) => (
                <label key={key} className="flex items-center gap-1.5 cursor-pointer text-zinc-700">
                  <input
                    type="checkbox"
                    checked={debugFlags[key]}
                    onChange={(e) => onUpdateDebug({ [key]: e.target.checked })}
                    className="accent-black"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Error Log */}
            {simState && simState.errorLog.length > 0 && (
              <div className="p-1.5 bg-red-50 border border-red-200 text-red-800 font-mono text-[9px] space-y-0.5">
                {simState.errorLog.slice(-6).map((line, i) => (
                  <div key={i} className="truncate">{line}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
