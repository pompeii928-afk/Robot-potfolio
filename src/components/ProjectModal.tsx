import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  CheckCircle2,
  Cpu,
  Wrench,
  Layers,
  FileCode,
  Download,
  Copy,
  Check,
  Code2,
  ChevronUp,
  Terminal,
  FlaskConical,
  Box,
} from 'lucide-react';
import { ProjectItem, ProjectStudioFile } from '../types';
import { useLanguage } from '../context/ThemeContext';
import { getLocalizedProject } from '../utils/translationHelper';
import { PROJECTS_DATA } from '../data/portfolioData';
import { resolveAssetUrl } from '../utils/assetHelper';
import {
  downloadCodeFile,
  formatFileSize,
  getLanguageLabel,
} from '../utils/codeFileHelper';
import { useToast } from './Toast';
import { ProjectResearchLogView } from './ProjectResearchLogView';
import { StudioViewerModal } from './StudioViewerModal';
import { StudioFileUploader } from './StudioFileUploader';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
  isAdmin?: boolean;
  onSaveProject?: (project: ProjectItem) => Promise<void>;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  project: rawProject,
  onClose,
  isAdmin = false,
  onSaveProject,
}) => {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [expandedCodeId, setExpandedCodeId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'research-logs' | 'overview' | 'code' | 'studio'>('overview');
  const [activeStudioFile, setActiveStudioFile] = useState<ProjectStudioFile | null>(null);

  const modalContainerRef = useRef<HTMLDivElement>(null);
  const modalBodyRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  const project = rawProject ? getLocalizedProject(rawProject, lang) : null;

  useEffect(() => {
    if (project) {
      previousActiveElementRef.current = document.activeElement as HTMLElement | null;
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.body.classList.add('modal-open');

      const timer = setTimeout(() => {
        if (closeButtonRef.current) {
          closeButtonRef.current.focus();
        } else if (modalContainerRef.current) {
          modalContainerRef.current.focus();
        }
        if (modalBodyRef.current) {
          modalBodyRef.current.scrollTop = 0;
        }
      }, 30);

      const handleKeyDown = (e: KeyboardEvent) => {
        // Let StudioViewerModal handle Escape first when open
        if (activeStudioFile) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
          return;
        }

        if (e.key === 'Tab' && modalContainerRef.current) {
          const focusableElements = modalContainerRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (focusableElements.length === 0) return;

          const firstElement = focusableElements[0];
          const lastElement = focusableElements[focusableElements.length - 1];

          if (e.shiftKey) {
            if (document.activeElement === firstElement || document.activeElement === modalContainerRef.current) {
              e.preventDefault();
              lastElement.focus();
            }
          } else {
            if (document.activeElement === lastElement) {
              e.preventDefault();
              firstElement.focus();
            }
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);

      return () => {
        clearTimeout(timer);
        document.body.style.overflow = originalOverflow;
        document.body.classList.remove('modal-open');
        window.removeEventListener('keydown', handleKeyDown);
        if (previousActiveElementRef.current && typeof previousActiveElementRef.current.focus === 'function') {
          previousActiveElementRef.current.focus();
        }
      };
    }
  }, [project, onClose, activeStudioFile]);

  const defaultProj = project ? PROJECTS_DATA.find((p) => p.id === project.id) : null;
  const effectiveCodeFiles =
    project?.codeFiles && project.codeFiles.length > 0
      ? project.codeFiles
      : defaultProj?.codeFiles || [];

  const effectiveResearchLogs =
    project?.researchLogs && project.researchLogs.length > 0
      ? project.researchLogs
      : defaultProj?.researchLogs || [];
  const researchLogsCount = effectiveResearchLogs.length;

  const effectiveStudioFiles = rawProject?.studioFiles || project?.studioFiles || [];

  const isResearchLogProject =
    project?.projectType === 'research-log' ||
    project?.title?.toUpperCase().includes('ODOM') ||
    project?.tags?.some((tag) => tag.toUpperCase().includes('ODOM'));

  useEffect(() => {
    if (project) {
      if (
        project.projectType === 'research-log' ||
        project.title?.toUpperCase().includes('ODOM') ||
        project.tags?.some((tag) => tag.toUpperCase().includes('ODOM')) ||
        researchLogsCount > 0
      ) {
        setActiveTab('research-logs');
      } else {
        setActiveTab('overview');
      }
      setActiveStudioFile(null);
    }
  }, [project?.id, project?.projectType, researchLogsCount]);

  if (!project || project.status === 'AWAITING') return null;

  const handleCopyCode = async (id: string, codeContent: string) => {
    try {
      await navigator.clipboard.writeText(codeContent);
      setCopiedCodeId(id);
      showToast(t('projects.copied', '복사되었습니다.'), 'success', t('projects.copyCode', '코드 복사'));
      setTimeout(() => setCopiedCodeId(null), 2500);
    } catch (err) {
      console.error('Clipboard copy error:', err);
      showToast(t('toast.copyFailed', '복사에 실패했습니다.'), 'error', t('toast.error', '오류'));
    }
  };

  const handleStudioFilesChange = async (updatedFiles: ProjectStudioFile[]) => {
    if (!rawProject || !onSaveProject) return;
    try {
      await onSaveProject({ ...rawProject, studioFiles: updatedFiles });
      showToast(
        lang === 'ko'
          ? 'Studio 2.0 파일 목록이 저장되었습니다.'
          : lang === 'ja'
          ? 'Studio 2.0ファイル一覧を保存しました。'
          : lang === 'zh'
          ? '已保存 Studio 2.0 文件列表。'
          : lang === 'es'
          ? 'Lista de archivos de Studio 2.0 guardada.'
          : lang === 'de'
          ? 'Studio 2.0-Dateiliste gespeichert.'
          : lang === 'fr'
          ? 'Liste des fichiers Studio 2.0 enregistrée.'
          : 'Studio 2.0 file list saved.',
        'success',
        t('studio.tab', 'Studio 2.0')
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장 중 오류가 발생했습니다.'), 'error', t('toast.error', '오류'));
    }
  };

  const renderCodeFileList = () => (
    <div className="space-y-2.5">
      {effectiveCodeFiles.map((file) => {
        const label = getLanguageLabel(file.language);
        const isExpanded = expandedCodeId === file.id;
        const isCopied = copiedCodeId === file.id;

        return (
          <div
            key={file.id}
            className="rounded-xl border border-zinc-200 bg-zinc-50 overflow-hidden"
          >
            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 shrink-0">
                  <FileCode className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-black truncate">
                      {file.name}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold border border-zinc-300 bg-white text-zinc-800">
                      {label}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500">
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                  {file.description && (
                    <p className="text-xs mt-1 leading-snug line-clamp-2 text-zinc-600">
                      {file.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                {file.content && (
                  <button
                    type="button"
                    onClick={() => setExpandedCodeId(isExpanded ? null : file.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isExpanded
                        ? 'bg-black border-black text-white'
                        : 'bg-white hover:bg-zinc-100 border-zinc-300 text-zinc-800'
                    }`}
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>{t('projects.collapseCode', '접기')}</span>
                      </>
                    ) : (
                      <>
                        <Code2 className="w-3.5 h-3.5" />
                        <span>{t('projects.viewCode', '코드 보기')}</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => downloadCodeFile(file)}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono font-medium border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-800 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('projects.downloadFile', '다운로드')}</span>
                </button>
              </div>
            </div>

            {isExpanded && file.content && (
              <div className="border-t border-zinc-200 bg-zinc-950 text-zinc-100">
                <div className="px-4 py-2.5 bg-black border-b border-zinc-800 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-zinc-300 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    <span className="font-semibold">{file.name}</span>
                    <span className="text-zinc-500">({file.content.split('\n').length} lines)</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => handleCopyCode(file.id, file.content!)}
                    className="px-2.5 py-1 rounded text-xs font-mono bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span className="font-semibold">{t('projects.copied', '복사됨')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t('projects.copyCode', '코드 복사')}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="p-4 overflow-x-auto max-h-96 font-mono text-xs leading-relaxed">
                  <table className="w-full border-collapse">
                    <tbody>
                      {file.content.split('\n').map((line, lIdx) => (
                        <tr key={lIdx} className="hover:bg-white/[0.04]">
                          <td className="pr-4 select-none text-right text-zinc-600 text-[11px] font-mono w-10">
                            {lIdx + 1}
                          </td>
                          <td className="text-zinc-100 whitespace-pre font-mono">
                            {line || ' '}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <div
        id="project-modal-backdrop"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          ref={modalContainerRef}
          id="project-modal-container"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          tabIndex={-1}
          className="relative w-full max-w-4xl max-h-[90vh] flex flex-col border border-zinc-300 bg-white text-zinc-900 overflow-hidden focus:outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="px-6 sm:px-8 py-4 border-b border-zinc-200 flex items-center justify-between gap-4 shrink-0 bg-white">
            <div className="min-w-0">
              {project.projectId && (
                <div className="font-mono text-[11px] uppercase tracking-wide text-zinc-500 truncate">
                  {project.projectId.replace(/^PROJECT_ID:\s*/i, '')}
                </div>
              )}
              <h3
                id="project-modal-title"
                className="font-sans text-lg sm:text-xl font-bold tracking-tight text-black truncate"
              >
                {project.title}
              </h3>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              className="p-2 text-zinc-600 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
              aria-label={t('studio.closePartInfo', 'Close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Editorial Underline Tabs */}
          <div className="px-6 sm:px-8 border-b border-zinc-200 bg-white flex items-center gap-6 overflow-x-auto no-scrollbar text-xs font-sans shrink-0">
            {(isResearchLogProject || researchLogsCount > 0) && (
              <button
                onClick={() => setActiveTab('research-logs')}
                className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'research-logs'
                    ? 'border-black text-black font-semibold'
                    : 'border-transparent text-zinc-500 hover:text-black font-medium'
                }`}
              >
                <span>{t('projects.researchLogs', '연구 일지')}</span>
                {researchLogsCount > 0 && (
                  <span className="ml-1 font-mono text-[11px] text-zinc-500">{researchLogsCount}</span>
                )}
              </button>
            )}

            <button
              onClick={() => setActiveTab('overview')}
              className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'border-black text-black font-semibold'
                  : 'border-transparent text-zinc-500 hover:text-black font-medium'
              }`}
            >
              <span>{t('modal.overview', '개요 & 스펙')}</span>
            </button>

            {(effectiveStudioFiles.length > 0 || isAdmin) && (
              <button
                onClick={() => setActiveTab('studio')}
                className={`py-3 border-b transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'studio'
                    ? 'border-zinc-950 text-zinc-950 font-semibold'
                    : 'border-transparent text-zinc-600 hover:text-zinc-950 font-medium'
                }`}
              >
                <Box className="w-3.5 h-3.5 text-zinc-950" />
                <span>{t('studio.tab', 'Studio 2.0')} (3D)</span>
                {effectiveStudioFiles.length > 0 && (
                  <span className="ml-0.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                    {effectiveStudioFiles.length}
                  </span>
                )}
              </button>
            )}

            {effectiveCodeFiles.length > 0 && (
              <button
                onClick={() => setActiveTab('code')}
                className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'code'
                    ? 'border-black text-black font-semibold'
                    : 'border-transparent text-zinc-500 hover:text-black font-medium'
                }`}
              >
                <span>{t('projects.codeTab', '소스 코드')}</span>
                <span className="ml-1 font-mono text-[11px] text-zinc-500">
                  {effectiveCodeFiles.length}
                </span>
              </button>
            )}
          </div>

          {/* Modal Body */}
          <div
            ref={modalBodyRef}
            tabIndex={0}
            className="p-6 sm:p-8 overflow-y-auto space-y-6 max-h-[calc(90vh-175px)]"
          >
            {activeTab === 'research-logs' ? (
              <ProjectResearchLogView
                project={{
                  ...(rawProject || project),
                  researchLogs: effectiveResearchLogs,
                }}
                isAdmin={isAdmin}
                onUpdateProject={onSaveProject}
                theme="light"
              />
            ) : activeTab === 'studio' ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Box className="w-4 h-4 text-black" />
                    <h4 className="text-sm font-bold text-black">
                      {t('studio.tab', 'Studio 2.0')}
                    </h4>
                  </div>
                  <span className="text-xs font-mono text-zinc-500">
                    {effectiveStudioFiles.length} .io / .ldr / .mpd
                  </span>
                </div>

                {effectiveStudioFiles.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {effectiveStudioFiles.map((file) => (
                      <div
                        key={file.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveStudioFile(file)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveStudioFile(file);
                          }
                        }}
                        className="group rounded-xl border border-zinc-200 hover:border-black bg-white overflow-hidden cursor-pointer transition-colors"
                      >
                        <div className="aspect-[4/3] bg-zinc-100 border-b border-zinc-200 flex items-center justify-center overflow-hidden p-3">
                          {file.thumbnailUrl ? (
                            <img
                              src={file.thumbnailUrl}
                              alt={file.name}
                              className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          ) : (
                            <div className="text-center space-y-2 text-zinc-500">
                              <Box className="w-10 h-10 mx-auto stroke-[1.5]" />
                              <span className="text-[11px] font-mono block">
                                {t('studio.openViewer', '클릭하여 보기')}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-bold text-black truncate">
                              {file.name}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                              {file.partCount ? `${file.partCount} ${t('studio.parts', '개 부품')} · ` : ''}
                              {formatFileSize(file.size)}
                            </p>
                          </div>
                          <span className="text-[11px] font-sans font-semibold text-black border border-zinc-300 group-hover:bg-black group-hover:text-white px-2.5 py-1 rounded shrink-0 transition-colors">
                            {t('studio.openViewer', '열기')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-center text-xs text-zinc-600">
                    {t('studio.empty', '등록된 Studio 2.0 파일이 없습니다.')}
                  </div>
                )}

                {isAdmin && onSaveProject && (
                  <div className="pt-4 border-t border-zinc-200">
                    <StudioFileUploader
                      files={effectiveStudioFiles}
                      onChange={handleStudioFilesChange}
                      onPreview={(file) => setActiveStudioFile(file)}
                    />
                  </div>
                )}
              </div>
            ) : activeTab === 'overview' ? (
              <>
                {researchLogsCount > 0 && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveTab('research-logs')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveTab('research-logs');
                      }
                    }}
                    className="p-4 rounded-xl border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <FlaskConical className="w-4 h-4 text-black shrink-0" />
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-black">
                          {researchLogsCount} {t('modal.researchLogsSummary', '개의 연구 일지가 등록되어 있습니다.')}
                        </h4>
                        <p className="text-[11px] text-zinc-600 font-mono">
                          {t('modal.researchLogsHint', '실험 과정, 측정 수치 및 분석 일지 확인')}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-black shrink-0">
                      {t('modal.viewAction', '보기')} →
                    </span>
                  </div>
                )}

                {effectiveStudioFiles.length > 0 && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveStudioFile(effectiveStudioFiles[0])}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveStudioFile(effectiveStudioFiles[0]);
                      }
                    }}
                    className="group p-5 sm:p-6 bg-zinc-950 hover:bg-zinc-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <Box className="w-5 h-5 text-zinc-200 shrink-0" />
                      <div>
                        <h4 className="text-sm sm:text-base font-display font-semibold text-white">
                          {t('studio.viewerTitle', 'Interactive 3D Robot Viewer')}
                        </h4>
                        <p className="text-[12px] text-zinc-400 font-sans mt-0.5">
                          {t('studio.viewerDesc', 'Drag to orbit · Explode view · Click any part to glow')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {effectiveStudioFiles.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveTab('studio');
                          }}
                          className="px-3 py-2 text-xs font-mono text-zinc-300 border border-white/15 hover:border-white/40 cursor-pointer transition-colors tabular-nums"
                        >
                          {effectiveStudioFiles.length} {t('studio.filesUnit', 'files')}
                        </button>
                      )}
                      <span className="px-4 py-2 bg-white group-hover:bg-zinc-200 text-zinc-950 font-sans text-xs font-medium transition-colors whitespace-nowrap">
                        {t('studio.open3d', 'Open 3D →')}
                      </span>
                    </div>
                  </div>
                )}

                {project.image && (
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                    <img
                      src={resolveAssetUrl(project.image)}
                      alt={project.title}
                      className="w-full h-full object-cover object-center"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-zinc-900">
                    {t('modal.abstract', '개요')}
                  </h4>
                  <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line text-zinc-700">
                    {project.detailedDescription || project.summary}
                  </p>
                </div>

                {project.highlights && project.highlights.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-zinc-900">
                      {t('modal.breakthroughs', '핵심 성과')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {project.highlights.map((hl, idx) => (
                        <div
                          key={idx}
                          className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 flex items-start gap-3 text-xs sm:text-sm text-zinc-800"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-black" />
                          <span className="leading-snug">{hl}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {project.specs && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-zinc-900">
                      {t('modal.specs', '하드웨어 스펙')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {project.specs.microcontroller && (
                        <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900">
                          <div className="flex items-center gap-1.5 text-xs font-mono mb-1.5 font-bold text-zinc-900">
                            <Cpu className="w-3.5 h-3.5" />
                            <span>CONTROLLER</span>
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-black">
                            {project.specs.microcontroller}
                          </div>
                        </div>
                      )}

                      {(project.specs.dimensions || project.specs.weight || project.specs.speed) && (
                        <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900">
                          <div className="flex items-center gap-1.5 text-xs font-mono mb-1.5 font-bold text-zinc-900">
                            <Wrench className="w-3.5 h-3.5" />
                            <span>PHYSICAL SPECS</span>
                          </div>
                          <div className="text-xs sm:text-sm space-y-1 text-zinc-700">
                            {project.specs.dimensions && (
                              <div>
                                <span className="text-zinc-500 mr-1">{t('modal.dimensions', 'Dimensions')}:</span>
                                <span className="font-semibold text-black">{project.specs.dimensions}</span>
                              </div>
                            )}
                            {project.specs.weight && (
                              <div>
                                <span className="text-zinc-500 mr-1">{t('modal.weight', 'Weight')}:</span>
                                <span className="font-semibold text-black">{project.specs.weight}</span>
                              </div>
                            )}
                            {project.specs.speed && (
                              <div>
                                <span className="text-zinc-500 mr-1">{t('modal.speed', 'Max Speed')}:</span>
                                <span className="font-semibold text-black">{project.specs.speed}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {project.specs.softwareStack && project.specs.softwareStack.length > 0 && (
                      <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50">
                        <div className="flex items-center gap-1.5 text-xs font-mono mb-2.5 font-bold text-zinc-900">
                          <Layers className="w-3.5 h-3.5" />
                          <span>SOFTWARE &amp; FIRMWARE STACK</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {project.specs.softwareStack.map((st, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded border border-zinc-300 bg-white text-black text-xs font-mono font-semibold"
                            >
                              {st}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {effectiveCodeFiles.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-mono uppercase tracking-wider font-bold flex items-center gap-1.5 text-black">
                        <FileCode className="w-4 h-4" />
                        <span>{t('projects.codeFiles', '소스 코드 및 첨부 파일')}</span>
                      </h4>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-zinc-300 bg-zinc-100 text-zinc-800">
                        {effectiveCodeFiles.length} {t('projects.filesCount', 'files')}
                      </span>
                    </div>
                    {renderCodeFileList()}
                  </div>
                )}

                {project.tags && project.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-3 border-t border-zinc-200">
                    {project.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded text-xs font-mono font-semibold border border-zinc-300 bg-zinc-100 text-zinc-800"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : activeTab === 'code' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-mono uppercase tracking-wider font-bold flex items-center gap-1.5 text-black">
                    <FileCode className="w-4 h-4" />
                    <span>{t('projects.codeFiles', '소스 코드 및 첨부 파일')}</span>
                  </h4>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-zinc-300 bg-zinc-100 text-zinc-800">
                    {effectiveCodeFiles.length} {t('projects.filesCount', 'files')}
                  </span>
                </div>
                {renderCodeFileList()}
              </div>
            ) : null}
          </div>

          {/* Footer */}
          <div className="px-6 sm:px-8 py-4 border-t border-zinc-200 bg-white flex items-center justify-between text-xs font-mono text-zinc-500">
            <span className="uppercase">{project.status}</span>
            <button
              onClick={onClose}
              className="px-5 py-2 font-sans font-medium bg-black hover:bg-zinc-800 text-white transition-colors cursor-pointer"
            >
              {t('modal.close', '닫기')}
            </button>
          </div>
        </div>
      </div>

      {/* Studio 2.0 File Viewer Modal (opens directly in interactive 3D mode) */}
      <StudioViewerModal
        file={activeStudioFile}
        initialMode="3d"
        onClose={() => setActiveStudioFile(null)}
      />
    </>
  );
};
