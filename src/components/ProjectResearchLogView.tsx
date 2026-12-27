import React, { useState } from 'react';
import { Plus, Copy, Check, X } from 'lucide-react';
import { ProjectItem, ProjectResearchLog } from '../types';
import { useToast } from './Toast';

interface ProjectResearchLogViewProps {
  project: ProjectItem;
  isAdmin?: boolean;
  onUpdateProject?: (updated: ProjectItem) => Promise<void>;
  theme?: 'light' | 'dark';
}

const CATEGORY_LABELS: Record<string, string> = {
  CALIBRATION: '캘리브레이션',
  ALGORITHM: '알고리즘',
  TROUBLESHOOTING: '트러블슈팅',
  TEST_RUN: '주행 검증',
  HARDWARE: '하드웨어',
};

const STATUS_LABELS: Record<string, string> = {
  COMPLETED: '완료',
  IN_PROGRESS: '진행 중',
  PENDING: '대기',
};

const getCategoryLabel = (cat?: string) => {
  if (!cat) return '기타';
  return CATEGORY_LABELS[cat.toUpperCase()] || cat;
};

const getStatusLabel = (status?: string) => {
  if (!status) return '대기';
  return STATUS_LABELS[status.toUpperCase()] || status;
};

export const ProjectResearchLogView: React.FC<ProjectResearchLogViewProps> = ({
  project,
  isAdmin = false,
  onUpdateProject,
}) => {
  const { showToast } = useToast();
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('ALL');

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logFormData, setLogFormData] = useState<Partial<ProjectResearchLog>>({
    date: new Date().toISOString().slice(0, 10),
    title: '',
    category: 'CALIBRATION',
    status: 'COMPLETED',
    author: 'K.F.C. Code Chaser',
    objective: '',
    process: '',
    results: '',
    nextAction: '',
    metrics: [],
    codeSnippet: '',
    codeLanguage: 'python',
  });

  const [metricLabel, setMetricLabel] = useState('');
  const [metricValue, setMetricValue] = useState('');
  const [metricUnit, setMetricUnit] = useState('');

  const [logToDelete, setLogToDelete] = useState<ProjectResearchLog | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const logs: ProjectResearchLog[] = project.researchLogs || [];

  const filteredLogs = logs.filter((log) => {
    if (activeCategoryFilter === 'ALL') return true;
    return (log.category || '').toUpperCase() === activeCategoryFilter;
  });

  const handleCopyCode = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCodeId(id);
      showToast('코드가 클립보드에 복사되었습니다.', 'success', '복사 완료');
      setTimeout(() => setCopiedCodeId(null), 2000);
    } catch {
      showToast('코드 복사에 실패했습니다.', 'error', '오류');
    }
  };

  const openNewLogModal = () => {
    setEditingLogId(null);
    setLogFormData({
      id: `log-odom-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      title: '',
      category: 'CALIBRATION',
      status: 'COMPLETED',
      author: 'K.F.C. Code Chaser',
      objective: '',
      process: '',
      results: '',
      nextAction: '',
      metrics: [],
      codeSnippet: '',
      codeLanguage: 'python',
    });
    setMetricLabel('');
    setMetricValue('');
    setMetricUnit('');
    setIsEditorOpen(true);
  };

  const openEditLogModal = (log: ProjectResearchLog) => {
    setEditingLogId(log.id);
    setLogFormData({
      ...log,
      metrics: log.metrics ? [...log.metrics] : [],
    });
    setMetricLabel('');
    setMetricValue('');
    setMetricUnit('');
    setIsEditorOpen(true);
  };

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProject) return;
    if (!logFormData.title?.trim() || !logFormData.objective?.trim()) {
      showToast('제목과 연구 목적을 입력해주세요.', 'info', '필수 입력 누락');
      return;
    }

    setIsSaving(true);
    try {
      const targetId = editingLogId || logFormData.id || `log-odom-${Date.now()}`;
      const updatedLog: ProjectResearchLog = {
        id: targetId,
        date: logFormData.date || new Date().toISOString().slice(0, 10),
        title: logFormData.title.trim(),
        category: logFormData.category || 'CALIBRATION',
        status: (logFormData.status as any) || 'COMPLETED',
        author: logFormData.author?.trim() || 'K.F.C. Code Chaser',
        objective: logFormData.objective.trim(),
        process: logFormData.process?.trim() || '',
        results: logFormData.results?.trim() || '',
        nextAction: logFormData.nextAction?.trim() || '',
        metrics: logFormData.metrics || [],
        codeSnippet: logFormData.codeSnippet?.trim() || '',
        codeLanguage: logFormData.codeLanguage || 'python',
        updatedAt: new Date().toISOString(),
      };

      const newLogs = editingLogId
        ? logs.map((l) => (l.id === editingLogId ? updatedLog : l))
        : [updatedLog, ...logs];

      newLogs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      const updatedProject: ProjectItem = {
        ...project,
        projectType: 'research-log',
        researchLogs: newLogs,
        updatedAt: new Date().toISOString(),
      };

      await onUpdateProject(updatedProject);
      setIsEditorOpen(false);
      showToast(
        editingLogId ? '연구 일지가 수정되었습니다.' : '새 연구 일지가 등록되었습니다.',
        'success',
        '저장 완료'
      );
    } catch (err) {
      console.error(err);
      showToast('연구 일지 저장에 실패했습니다.', 'error', '오류');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    if (!onUpdateProject) return;
    setIsSaving(true);
    try {
      const newLogs = logs.filter((l) => l.id !== logId);
      const updatedProject: ProjectItem = {
        ...project,
        researchLogs: newLogs,
        updatedAt: new Date().toISOString(),
      };

      await onUpdateProject(updatedProject);
      setLogToDelete(null);
      showToast('연구 일지가 삭제되었습니다.', 'info', '삭제 완료');
    } catch (err) {
      console.error(err);
      showToast('연구 일지 삭제에 실패했습니다.', 'error', '오류');
    } finally {
      setIsSaving(false);
    }
  };

  const addMetricRow = () => {
    if (!metricLabel.trim() || !metricValue.trim()) return;
    setLogFormData((prev) => ({
      ...prev,
      metrics: [
        ...(prev.metrics || []),
        { label: metricLabel.trim(), value: metricValue.trim(), unit: metricUnit.trim() },
      ],
    }));
    setMetricLabel('');
    setMetricValue('');
    setMetricUnit('');
  };

  const removeMetricRow = (index: number) => {
    setLogFormData((prev) => ({
      ...prev,
      metrics: (prev.metrics || []).filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="pb-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-black font-sans">
            {project.title}
          </h3>
          {project.summary && (
            <p className="text-xs sm:text-sm text-zinc-600 max-w-2xl leading-relaxed">
              {project.summary}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs font-mono text-zinc-500">
            <span>{logs.length}개 기록</span>
            <span aria-hidden="true">·</span>
            <span>최근 {logs[0]?.date || '-'}</span>
            {project.status && (
              <>
                <span aria-hidden="true">·</span>
                <span>{getStatusLabel(project.status)}</span>
              </>
            )}
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openNewLogModal}
            id="admin-add-research-log-btn"
            className="px-3.5 py-2 bg-black text-white hover:bg-zinc-800 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>새 기록</span>
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-zinc-200 text-xs">
        <button
          type="button"
          onClick={() => setActiveCategoryFilter('ALL')}
          className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
            activeCategoryFilter === 'ALL'
              ? 'border-black text-black font-semibold'
              : 'border-transparent text-zinc-500 hover:text-black font-normal'
          }`}
        >
          전체 ({logs.length})
        </button>
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
          const count = logs.filter((l) => (l.category || '').toUpperCase() === key).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCategoryFilter(key)}
              className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                activeCategoryFilter === key
                  ? 'border-black text-black font-semibold'
                  : 'border-transparent text-zinc-500 hover:text-black font-normal'
              }`}
            >
              {label}
              {count > 0 && <span className="ml-1 font-mono text-[11px]">({count})</span>}
            </button>
          );
        })}
      </div>

      {/* Entries */}
      {filteredLogs.length === 0 ? (
        <div className="py-12 px-6 text-center border border-dashed border-zinc-300 bg-zinc-50 space-y-3">
          <p className="text-sm font-medium text-zinc-900">
            {activeCategoryFilter === 'ALL'
              ? '작성된 연구 일지가 없습니다.'
              : '해당 분류의 연구 일지가 없습니다.'}
          </p>
          <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
            실험 목적, 진행 과정, 측정 수치와 코드를 날짜별로 기록할 수 있습니다.
          </p>
          {isAdmin && (
            <div className="pt-2">
              <button
                type="button"
                onClick={openNewLogModal}
                className="px-4 py-2 bg-black text-white text-xs font-medium hover:bg-zinc-800 transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>첫 기록 작성</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="divide-y divide-zinc-200">
          {filteredLogs.map((log) => (
            <article key={log.id} className="py-6 first:pt-2 space-y-4">
              {/* Quiet Meta Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-zinc-600">
                  <span className="font-mono text-zinc-900">{log.date}</span>
                  <span className="text-zinc-300" aria-hidden="true">/</span>
                  <span>{getCategoryLabel(log.category)}</span>
                  <span className="text-zinc-300" aria-hidden="true">/</span>
                  <span className={log.status === 'COMPLETED' ? 'text-black font-medium' : 'text-zinc-600'}>
                    {getStatusLabel(log.status)}
                  </span>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => openEditLogModal(log)}
                      className="text-zinc-600 hover:text-black underline-offset-4 hover:underline cursor-pointer"
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogToDelete(log)}
                      className="text-zinc-500 hover:text-black underline-offset-4 hover:underline cursor-pointer"
                    >
                      삭제
                    </button>
                  </div>
                )}
              </div>

              {/* Title & Author */}
              <div className="space-y-1">
                <h4 className="text-base sm:text-lg font-bold text-black tracking-tight">
                  {log.title}
                </h4>
                {log.author && (
                  <p className="text-xs text-zinc-500">{log.author}</p>
                )}
              </div>

              {/* Structured Body */}
              <div className="space-y-4 text-xs sm:text-sm leading-relaxed text-zinc-800">
                <div className="grid grid-cols-1 sm:grid-cols-[88px_1fr] gap-1 sm:gap-4">
                  <span className="text-xs font-semibold text-black pt-0.5">목적</span>
                  <p className="text-zinc-700 whitespace-pre-line">{log.objective}</p>
                </div>

                {log.process && (
                  <div className="grid grid-cols-1 sm:grid-cols-[88px_1fr] gap-1 sm:gap-4">
                    <span className="text-xs font-semibold text-black pt-0.5">과정</span>
                    <p className="text-zinc-700 whitespace-pre-line">{log.process}</p>
                  </div>
                )}

                {log.results && (
                  <div className="grid grid-cols-1 sm:grid-cols-[88px_1fr] gap-1 sm:gap-4">
                    <span className="text-xs font-semibold text-black pt-0.5">결과</span>
                    <p className="text-zinc-700 whitespace-pre-line">{log.results}</p>
                  </div>
                )}

                {log.nextAction && (
                  <div className="grid grid-cols-1 sm:grid-cols-[88px_1fr] gap-1 sm:gap-4">
                    <span className="text-xs font-semibold text-black pt-0.5">후속 조치</span>
                    <p className="text-zinc-700 whitespace-pre-line">{log.nextAction}</p>
                  </div>
                )}
              </div>

              {/* Metrics */}
              {log.metrics && log.metrics.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 py-3 border-t border-b border-zinc-200">
                  {log.metrics.map((m, mIdx) => (
                    <div key={mIdx} className="min-w-0">
                      <span className="block text-[11px] text-zinc-500 truncate">{m.label}</span>
                      <span className="text-sm sm:text-base font-bold font-mono text-black">
                        {m.value}
                        {m.unit ? <span className="text-xs font-normal text-zinc-500 ml-1">{m.unit}</span> : null}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Code Snippet */}
              {log.codeSnippet && (
                <div className="border border-zinc-200 bg-zinc-950 text-zinc-100 overflow-hidden">
                  <div className="px-3.5 py-2 bg-black border-b border-zinc-800 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span>{log.codeLanguage || 'code'}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(log.id, log.codeSnippet || '')}
                      className="text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCodeId === log.id ? (
                        <>
                          <Check className="w-3 h-3" /> 복사됨
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> 복사
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3.5 font-mono text-xs overflow-x-auto text-zinc-200 leading-relaxed max-h-60">
                    <code>{log.codeSnippet}</code>
                  </pre>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Admin Log Editor Modal */}
      {isEditorOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setIsEditorOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-2xl max-h-[92vh] flex flex-col border border-zinc-300 bg-white text-zinc-900 overflow-hidden focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <h3 className="font-sans font-bold text-base text-black">
                {editingLogId ? '연구 일지 수정' : '새 연구 일지 작성'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 text-zinc-500 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveLog}
              className="p-6 overflow-y-auto space-y-4 max-h-[calc(92vh-120px)]"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    일자 *
                  </label>
                  <input
                    type="date"
                    required
                    value={logFormData.date}
                    onChange={(e) => setLogFormData({ ...logFormData, date: e.target.value })}
                    className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs font-mono text-black focus:outline-none focus:border-black"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    제목 *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: 휠 직경 오차 측정 및 엔코더 펄스 보정"
                    value={logFormData.title}
                    onChange={(e) => setLogFormData({ ...logFormData, title: e.target.value })}
                    className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">분류</label>
                  <select
                    value={logFormData.category}
                    onChange={(e) => setLogFormData({ ...logFormData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black"
                  >
                    <option value="CALIBRATION">캘리브레이션</option>
                    <option value="ALGORITHM">알고리즘</option>
                    <option value="TROUBLESHOOTING">트러블슈팅</option>
                    <option value="TEST_RUN">주행 검증</option>
                    <option value="HARDWARE">하드웨어</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">상태</label>
                  <select
                    value={logFormData.status}
                    onChange={(e) => setLogFormData({ ...logFormData, status: e.target.value as any })}
                    className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black"
                  >
                    <option value="COMPLETED">완료</option>
                    <option value="IN_PROGRESS">진행 중</option>
                    <option value="PENDING">대기</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">작성자</label>
                  <input
                    type="text"
                    placeholder="예: 배지훈"
                    value={logFormData.author}
                    onChange={(e) => setLogFormData({ ...logFormData, author: e.target.value })}
                    className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">목적 *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="실험을 진행한 이유와 목표를 입력하세요."
                  value={logFormData.objective}
                  onChange={(e) => setLogFormData({ ...logFormData, objective: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">과정</label>
                <textarea
                  rows={3}
                  placeholder="실험 절차, 센서 설정, 적용한 로직을 입력하세요."
                  value={logFormData.process}
                  onChange={(e) => setLogFormData({ ...logFormData, process: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">결과</label>
                <textarea
                  rows={2}
                  placeholder="측정 수치나 기존 방식 대비 변화 내용을 입력하세요."
                  value={logFormData.results}
                  onChange={(e) => setLogFormData({ ...logFormData, results: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black resize-none"
                />
              </div>

              <div className="p-3.5 border border-zinc-200 bg-zinc-50 space-y-2.5">
                <span className="block text-xs font-medium text-zinc-800">측정 수치 추가</span>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="text"
                    placeholder="항목 (예: 10m 누적 오차)"
                    value={metricLabel}
                    onChange={(e) => setMetricLabel(e.target.value)}
                    className="flex-1 min-w-[140px] px-3 py-1.5 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="수치 (예: 1.8)"
                    value={metricValue}
                    onChange={(e) => setMetricValue(e.target.value)}
                    className="w-24 px-3 py-1.5 border border-zinc-300 bg-white text-xs font-mono text-black focus:outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="단위"
                    value={metricUnit}
                    onChange={(e) => setMetricUnit(e.target.value)}
                    className="w-16 px-2.5 py-1.5 border border-zinc-300 bg-white text-xs font-mono text-black focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={addMetricRow}
                    className="px-3 py-1.5 bg-black text-white text-xs font-medium hover:bg-zinc-800 cursor-pointer shrink-0"
                  >
                    추가
                  </button>
                </div>
                {logFormData.metrics && logFormData.metrics.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {logFormData.metrics.map((m, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 border border-zinc-300 bg-white text-xs font-mono flex items-center gap-1.5 text-black"
                      >
                        <span className="text-zinc-600">{m.label}:</span>
                        <span className="font-semibold">
                          {m.value}
                          {m.unit ? ` ${m.unit}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeMetricRow(idx)}
                          className="text-zinc-400 hover:text-black ml-1 cursor-pointer"
                          aria-label="Remove metric"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-zinc-700">코드 / 로그 (선택)</label>
                  <select
                    value={logFormData.codeLanguage}
                    onChange={(e) => setLogFormData({ ...logFormData, codeLanguage: e.target.value })}
                    className="text-[11px] font-mono px-2 py-0.5 border border-zinc-300 bg-white text-black"
                  >
                    <option value="python">Python</option>
                    <option value="cpp">C++</option>
                    <option value="arduino">Arduino</option>
                    <option value="bash">Bash</option>
                    <option value="json">JSON</option>
                  </select>
                </div>
                <textarea
                  rows={4}
                  placeholder="핵심 코드 또는 로그 내용을 붙여넣으세요."
                  value={logFormData.codeSnippet}
                  onChange={(e) => setLogFormData({ ...logFormData, codeSnippet: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-300 bg-zinc-950 text-zinc-100 text-xs font-mono focus:outline-none focus:border-black resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">후속 조치</label>
                <input
                  type="text"
                  placeholder="다음 실험이나 개선할 내용을 입력하세요."
                  value={logFormData.nextAction}
                  onChange={(e) => setLogFormData({ ...logFormData, nextAction: e.target.value })}
                  className="w-full px-3 py-2 border border-zinc-300 bg-white text-xs text-black focus:outline-none focus:border-black"
                />
              </div>

              <div className="pt-4 border-t border-zinc-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2 border border-zinc-300 bg-white text-zinc-800 text-xs font-medium hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-black text-white text-xs font-medium hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? '저장 중...' : editingLogId ? '저장' : '등록'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {logToDelete && (
        <div
          className="fixed inset-0 z-[130] bg-black/70 flex items-center justify-center p-4"
          onClick={() => setLogToDelete(null)}
        >
          <div
            className="w-full max-w-sm p-6 border border-zinc-300 bg-white text-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-sans font-bold text-base text-black mb-2">연구 일지 삭제</h4>
            <p className="text-xs text-zinc-600 mb-5 leading-relaxed">
              <span className="font-semibold text-black">"{logToDelete.title}"</span> 일지를 삭제합니다. 삭제 후에는 복구할 수 없습니다.
            </p>
            <div className="flex items-center justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setLogToDelete(null)}
                className="px-3.5 py-1.5 border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => handleDeleteLog(logToDelete.id)}
                disabled={isSaving}
                className="px-4 py-1.5 bg-black text-white font-medium hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? '삭제 중...' : '삭제'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
