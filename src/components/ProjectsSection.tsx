import React, { useState } from 'react';
import {
  Plus,
  ArrowUpRight,
  Edit3,
  Trash2,
  FileCode,
  LayoutGrid,
  List,
  FlaskConical,
  Box,
} from 'lucide-react';
import { ProjectItem, ProjectStudioFile } from '../types';
import { ProjectModal } from './ProjectModal';
import { StudioViewerModal } from './StudioViewerModal';
import { ConfirmModal } from './modals/ConfirmModal';
import { useLanguage } from '../context/ThemeContext';
import { getLocalizedProject } from '../utils/translationHelper';
import { PROJECTS_DATA } from '../data/portfolioData';
import { resolveAssetUrl } from '../utils/assetHelper';

interface ProjectsSectionProps {
  projects: ProjectItem[];
  isAdmin?: boolean;
  onAddProject?: () => void;
  onEditProject?: (project: ProjectItem) => void;
  onDeleteProject?: (id: string) => Promise<void>;
  onSaveProject?: (project: ProjectItem) => Promise<void>;
}

export const ProjectsSection: React.FC<ProjectsSectionProps> = ({
  projects,
  isAdmin = false,
  onAddProject,
  onEditProject,
  onDeleteProject,
  onSaveProject,
}) => {
  const { lang, t } = useLanguage();

  const localizedProjects = projects.map((p) => getLocalizedProject(p, lang));

  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [directStudioFile, setDirectStudioFile] = useState<ProjectStudioFile | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<ProjectItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const handleConfirmDelete = async () => {
    if (!projectToDelete || !onDeleteProject) return;
    setIsDeleting(true);
    try {
      await onDeleteProject(projectToDelete.id);
      setProjectToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const categories = [
    { id: 'all', label: t('projects.filterAll', '전체') },
    { id: 'research-log', label: t('projects.filterResearch', '연구 일지') },
    { id: 'autonomous', label: t('projects.filterAutonomous', '자율주행') },
    { id: 'manipulator', label: t('projects.filterManipulator', '매니퓰레이터') },
    { id: 'embedded', label: t('projects.filterEmbedded', '제어 & 임베디드') },
  ];

  const filteredProjects = localizedProjects.filter((project) => {
    if (activeFilter === 'all') return true;
    const defaultProj = PROJECTS_DATA.find((p) => p.id === project.id);
    const textToMatch = `${project.title} ${project.summary} ${project.tags.join(' ')}`.toLowerCase();

    if (activeFilter === 'research-log') {
      return (
        project.projectType === 'research-log' ||
        (project.researchLogs && project.researchLogs.length > 0) ||
        (defaultProj?.researchLogs && defaultProj.researchLogs.length > 0) ||
        textToMatch.includes('odom') ||
        textToMatch.includes('연구 일지') ||
        textToMatch.includes('오도메트리')
      );
    }
    if (activeFilter === 'autonomous') {
      return (
        textToMatch.includes('라인') ||
        textToMatch.includes('자율') ||
        textToMatch.includes('navigation') ||
        textToMatch.includes('autonomous') ||
        textToMatch.includes('pid')
      );
    }
    if (activeFilter === 'manipulator') {
      return (
        textToMatch.includes('manipulator') ||
        textToMatch.includes('매니퓰레이터') ||
        textToMatch.includes('로봇팔') ||
        textToMatch.includes('arm')
      );
    }
    if (activeFilter === 'embedded') {
      return (
        textToMatch.includes('stm32') ||
        textToMatch.includes('embedded') ||
        textToMatch.includes('제어') ||
        textToMatch.includes('hardware') ||
        textToMatch.includes('control')
      );
    }
    return true;
  });

  return (
    <section
      id="experience"
      className="relative py-12 sm:py-20 border-t border-zinc-200 bg-white scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-8 sm:mb-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <h2 className="text-3xl sm:text-5xl font-sans font-black tracking-[-0.035em] text-black leading-[1.08]">
                {t('projects.sectionTitle', '프로젝트')}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-zinc-600 font-normal max-w-2xl font-sans leading-relaxed">
                {t(
                  'projects.subtitle',
                  '직접 설계하고 제작한 프로젝트 아카이브입니다. 각 프로젝트에서 코드와 Studio 2.0 파일을 확인할 수 있습니다.'
                )}
              </p>
            </div>

            {isAdmin && onAddProject && (
              <button
                onClick={onAddProject}
                id="add-project-btn"
                className="px-4 py-2 rounded-lg text-xs font-sans font-semibold flex items-center gap-1.5 bg-black text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0 self-start lg:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('projects.addBtn', '프로젝트 추가')}</span>
              </button>
            )}
          </div>

          {/* Filter & View Switcher Bar */}
          <div className="mt-8 pt-4 pb-3 border-y border-zinc-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-sans transition-colors cursor-pointer whitespace-nowrap border ${
                    activeFilter === cat.id
                      ? 'bg-black text-white border-black font-semibold'
                      : 'text-zinc-700 hover:text-black bg-white hover:bg-zinc-100 border-zinc-300 font-medium'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 border border-zinc-300 rounded-md p-0.5 bg-zinc-50">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1 rounded text-xs font-sans flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-black text-white font-semibold'
                    : 'text-zinc-700 font-medium hover:text-black'
                }`}
                title={t('projects.viewGrid', '카드')}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{t('projects.viewGrid', '카드')}</span>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-1 rounded text-xs font-sans flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-black text-white font-semibold'
                    : 'text-zinc-700 font-medium hover:text-black'
                }`}
                title={t('projects.viewList', '목록')}
              >
                <List className="w-3.5 h-3.5" />
                <span>{t('projects.viewList', '목록')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Grid View */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {filteredProjects.map((project) => {
              const rawProject = projects.find((p) => p.id === project.id) || project;
              const defaultProj = PROJECTS_DATA.find((p) => p.id === project.id);
              const codeFiles =
                project.codeFiles && project.codeFiles.length > 0
                  ? project.codeFiles
                  : defaultProj?.codeFiles || [];
              const researchLogs =
                project.researchLogs && project.researchLogs.length > 0
                  ? project.researchLogs
                  : defaultProj?.researchLogs || [];
              const studioFiles = rawProject.studioFiles || project.studioFiles || [];

              if (project.status === 'AWAITING') {
                if (!isAdmin) return null;
                return (
                  <div
                    key={project.id}
                    onClick={() => onAddProject && onAddProject()}
                    className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-10 flex flex-col items-center justify-center text-center space-y-3 transition-colors hover:bg-zinc-100 cursor-pointer min-h-[340px]"
                  >
                    <div className="w-10 h-10 rounded-full border border-zinc-400 flex items-center justify-center text-zinc-700">
                      <Plus className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-sans font-bold text-black mb-1">
                        {project.title}
                      </h3>
                      <p className="text-xs text-zinc-600">{project.summary}</p>
                    </div>
                    <span className="text-xs font-mono text-black underline underline-offset-4">
                      {t('projects.addPlaceholder', '새 프로젝트 등록하기')}
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={project.id}
                  className="group relative rounded-xl border border-zinc-200 bg-white hover:border-black transition-colors duration-200 overflow-hidden flex flex-col justify-between cursor-pointer"
                  onClick={() => setSelectedProject(rawProject)}
                >
                  {isAdmin && (
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 z-20">
                      {onEditProject && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditProject(rawProject);
                          }}
                          className="px-2.5 py-1 rounded text-xs font-sans bg-white hover:bg-zinc-100 border border-zinc-300 text-black flex items-center gap-1 cursor-pointer"
                          title={t('journey.edit', '수정')}
                        >
                          <Edit3 className="w-3 h-3" /> {t('journey.edit', '수정')}
                        </button>
                      )}
                      {onDeleteProject && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setProjectToDelete(rawProject);
                          }}
                          className="p-1.5 rounded text-xs bg-white hover:bg-zinc-900 hover:text-white border border-zinc-300 text-zinc-700 cursor-pointer transition-colors"
                          title={t('projects.delete', '삭제')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Media Container */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 border-b border-zinc-200">
                    {project.image ? (
                      <img
                        src={resolveAssetUrl(project.image)}
                        alt={project.title}
                        className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-mono text-zinc-500 bg-zinc-100">
                        NO MEDIA
                      </div>
                    )}

                    {/* Corner Tags */}
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      {(project.projectType === 'research-log' ||
                        project.title?.toUpperCase().includes('ODOM') ||
                        researchLogs.length > 0) && (
                        <div className="font-sans text-[11px] font-semibold text-black bg-white/95 px-2 py-0.5 rounded border border-zinc-300 flex items-center gap-1">
                          <FlaskConical className="w-3 h-3 text-black" />
                          <span>
                            {researchLogs.length > 0
                              ? `${researchLogs.length} ${t('projects.researchLogs', '연구 일지')}`
                              : t('projects.researchLogs', '연구 일지')}
                          </span>
                        </div>
                      )}
                      {studioFiles.length > 0 && (
                        <div className="font-mono text-[11px] text-white font-bold bg-zinc-950/95 px-2.5 py-1 rounded border border-sky-400/80 shadow-[0_0_14px_rgba(56,189,248,0.3)] flex items-center gap-1.5">
                          <Box className="w-3.5 h-3.5 text-sky-400" />
                          <span>
                            {lang === 'ko' ? '3D 모델 포함' : '3D Model'}
                          </span>
                        </div>
                      )}
                      {codeFiles.length > 0 && (
                        <div className="font-mono text-[11px] text-zinc-900 font-semibold bg-white/95 px-2 py-0.5 rounded border border-zinc-300 flex items-center gap-1">
                          <FileCode className="w-3 h-3 text-zinc-700" />
                          <span>
                            {codeFiles.length} {t('projects.filesCount', 'files')}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Prominent One-Click 3D Launch Button directly on project card */}
                    {studioFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDirectStudioFile(studioFiles[0]);
                        }}
                        className="absolute bottom-3 right-3 z-20 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-sky-500 text-white border border-sky-400/80 shadow-[0_6px_20px_rgba(0,0,0,0.32)] flex items-center gap-1.5 text-xs font-sans font-bold transition-all cursor-pointer group/btn3d"
                        aria-label={lang === 'ko' ? '3D 모델 바로 열기' : 'Open 3D Viewer'}
                      >
                        <Box className="w-3.5 h-3.5 text-sky-300 group-hover/btn3d:text-white transition-colors" />
                        <span>{lang === 'ko' ? '3D 보기' : 'View 3D'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 opacity-80" />
                      </button>
                    )}
                  </div>

                  {/* Card Details */}
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h3 className="text-xl sm:text-2xl font-sans font-bold tracking-tight text-black">
                          {project.title}
                        </h3>
                        <ArrowUpRight className="w-5 h-5 text-zinc-500 group-hover:text-black group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200 shrink-0 mt-1" />
                      </div>

                      <p className="text-xs font-mono text-zinc-600 mb-3">
                        {project.tags.join(' / ')}
                        {studioFiles.length > 0 ? ` / ${studioFiles.length} Studio 2.0` : ''}
                        {codeFiles.length > 0 ? ` / ${codeFiles.length} Code` : ''}
                      </p>

                      <p className="text-xs sm:text-sm font-sans text-zinc-700 leading-relaxed line-clamp-3">
                        {project.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-zinc-200 flex items-center justify-between text-xs font-sans gap-2">
                      <span className="text-zinc-600 font-mono truncate">{project.status}</span>
                      <div className="flex items-center gap-3 shrink-0">
                        {studioFiles.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDirectStudioFile(studioFiles[0]);
                            }}
                            className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-bold cursor-pointer"
                          >
                            <Box className="w-3.5 h-3.5" />
                            <span>{lang === 'ko' ? '3D 열기' : 'Open 3D'}</span>
                          </button>
                        )}
                        <span className="font-semibold text-black flex items-center gap-1 group-hover:underline underline-offset-4">
                          {t('projects.details', '상세 보기')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* List View */}
        {viewMode === 'list' && (
          <div className="border border-zinc-200 rounded-xl bg-white divide-y divide-zinc-200 overflow-hidden">
            {filteredProjects.map((project, idx) => {
              const rawProject = projects.find((p) => p.id === project.id) || project;
              const defaultProj = PROJECTS_DATA.find((p) => p.id === project.id);
              const codeFiles =
                project.codeFiles && project.codeFiles.length > 0
                  ? project.codeFiles
                  : defaultProj?.codeFiles || [];
              const researchLogs =
                project.researchLogs && project.researchLogs.length > 0
                  ? project.researchLogs
                  : defaultProj?.researchLogs || [];
              const studioFiles = rawProject.studioFiles || project.studioFiles || [];

              return (
                <div
                  key={project.id}
                  onClick={() => setSelectedProject(rawProject)}
                  className="group p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-baseline gap-4 sm:gap-6 min-w-0">
                    <span className="font-mono text-xs text-zinc-500 font-semibold shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-lg sm:text-xl font-sans font-bold text-black truncate">
                        {project.title}
                      </h4>
                      <p className="text-xs font-mono text-zinc-600 mt-1">
                        {project.tags.join(' / ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6 self-end md:self-auto shrink-0 font-sans text-xs">
                    <span className="text-zinc-600 font-mono">{project.status}</span>
                    {studioFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDirectStudioFile(studioFiles[0]);
                        }}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-950 hover:bg-sky-500 text-white border border-sky-400/70 font-bold font-sans transition-colors cursor-pointer"
                      >
                        <Box className="w-3.5 h-3.5 text-sky-300" />
                        <span>{lang === 'ko' ? '3D 보기' : 'View 3D'}</span>
                      </button>
                    )}
                    {(project.projectType === 'research-log' ||
                      project.title?.toUpperCase().includes('ODOM')) && (
                      <span className="flex items-center gap-1 text-zinc-800 font-semibold">
                        <FlaskConical className="w-3.5 h-3.5" />
                        <span>
                          {researchLogs.length > 0
                            ? `${researchLogs.length} ${t('projects.researchLogs', '연구 일지')}`
                            : t('projects.researchLogs', '연구 일지')}
                        </span>
                      </span>
                    )}
                    {codeFiles.length > 0 && (
                      <span className="flex items-center gap-1 text-zinc-800 font-medium">
                        <FileCode className="w-3.5 h-3.5" />
                        <span>
                          {codeFiles.length} {t('projects.filesCount', 'files')}
                        </span>
                      </span>
                    )}
                    <div className="flex items-center gap-1 text-black font-semibold group-hover:translate-x-0.5 transition-transform">
                      <span>{t('projects.details', '상세 보기')}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Project Modal */}
      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        isAdmin={isAdmin}
        onSaveProject={async (updated) => {
          if (onSaveProject) {
            await onSaveProject(updated);
          }
          setSelectedProject(updated);
        }}
      />

      {/* Direct One-Click 3D CAD Viewer Modal */}
      <StudioViewerModal
        file={directStudioFile}
        initialMode="3d"
        onClose={() => setDirectStudioFile(null)}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!projectToDelete}
        title={t('projects.delete', '프로젝트 삭제')}
        message={t('projects.deleteConfirm', '이 프로젝트를 삭제하시겠습니까?')}
        itemName={projectToDelete ? `${projectToDelete.projectId} - ${projectToDelete.title}` : ''}
        confirmText={
          isDeleting ? t('youtube.deleting', '삭제 중...') : t('projects.delete', '삭제')
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setProjectToDelete(null)}
      />
    </section>
  );
};
