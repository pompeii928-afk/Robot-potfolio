import React, { useState } from 'react';
import {
  Plus,
  ArrowUpRight,
  Edit3,
  Trash2,
  LayoutGrid,
  List,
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
      className="relative py-20 sm:py-32 border-t border-[#141210]/10 bg-[#fdfcfa] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Editorial Section Header */}
        <div className="mb-12 sm:mb-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-[#9b7d4c]" aria-hidden="true" />
                <p className="font-serif-editorial italic text-base sm:text-lg text-[#9b7d4c]">
                  Selected Works
                </p>
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-semibold tracking-[-0.04em] text-[#141210] leading-[1.03]">
                {t('projects.sectionTitle', '프로젝트')}
              </h2>
              <p className="text-[14px] sm:text-[15px] text-[#4a453e] max-w-[56ch] font-sans leading-relaxed">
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
                className="px-4 py-2 text-xs font-sans font-medium flex items-center gap-1.5 bg-[#141210] text-[#faf9f6] hover:bg-[#9b7d4c] transition-colors cursor-pointer shrink-0 self-start lg:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('projects.addBtn', '프로젝트 추가')}</span>
              </button>
            )}
          </div>

          {/* Clean Underline Filter & View Switcher Bar */}
          <div className="mt-10 border-b border-[#141210]/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar">
              {categories.map((cat) => {
                const active = activeFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveFilter(cat.id)}
                    className={`relative pb-3 text-[13px] font-sans transition-colors cursor-pointer whitespace-nowrap border-b-[1.5px] -mb-px ${
                      active
                        ? 'text-[#141210] border-[#9b7d4c] font-semibold'
                        : 'text-[#766f64] hover:text-[#141210] border-transparent font-normal'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-4 pb-3 text-[12px] font-sans">
              <button
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'text-[#141210] font-semibold'
                    : 'text-[#766f64] hover:text-[#141210]'
                }`}
                title={t('projects.viewGrid', '카드')}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{t('projects.viewGrid', '카드')}</span>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'text-[#141210] font-semibold'
                    : 'text-[#766f64] hover:text-[#141210]'
                }`}
                title={t('projects.viewList', '목록')}
              >
                <List className="w-3.5 h-3.5" />
                <span>{t('projects.viewList', '목록')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Grid View — Featured Asymmetric Lead + 2-Column Gallery */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9 gap-y-14 lg:gap-x-12 lg:gap-y-20">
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
              const isResearch =
                project.projectType === 'research-log' ||
                project.title?.toUpperCase().includes('ODOM') ||
                researchLogs.length > 0;

              if (project.status === 'AWAITING') {
                if (!isAdmin) return null;
                return (
                  <div
                    key={project.id}
                    onClick={() => onAddProject && onAddProject()}
                    className="border border-dashed border-[#141210]/20 bg-[#f7f5f0] p-10 flex flex-col items-center justify-center text-center space-y-3 transition-colors hover:bg-[#efece5] cursor-pointer min-h-[340px]"
                  >
                    <div className="w-10 h-10 rounded-full border border-[#9b7d4c]/60 flex items-center justify-center text-[#141210]">
                      <Plus className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-display font-semibold text-[#141210] mb-1">
                        {project.title}
                      </h3>
                      <p className="text-xs text-[#4a453e]">{project.summary}</p>
                    </div>
                    <span className="text-xs font-mono text-[#7a6035] underline underline-offset-4">
                      {t('projects.addPlaceholder', '새 프로젝트 등록하기')}
                    </span>
                  </div>
                );
              }

              const metaParts: string[] = [];
              if (isResearch) {
                metaParts.push(
                  researchLogs.length > 0
                    ? `${researchLogs.length} ${t('projects.researchLogs', '연구 일지')}`
                    : t('projects.researchLogs', '연구 일지')
                );
              }
              if (studioFiles.length > 0) {
                metaParts.push(lang === 'ko' ? '3D 모델 포함' : '3D Model');
              }
              if (codeFiles.length > 0) {
                metaParts.push(`${codeFiles.length} ${t('projects.filesCount', 'files')}`);
              }

              const isFeatured = idx === 0;
              const numLabel = String(idx + 1).padStart(2, '0');

              if (isFeatured) {
                return (
                  <article
                    key={project.id}
                    className="md:col-span-2 group relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pb-14 lg:pb-20 border-b border-[#141210]/10 cursor-pointer"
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
                            className="px-2.5 py-1 text-xs font-sans bg-white/95 hover:bg-white border border-[#141210]/15 text-[#141210] flex items-center gap-1 cursor-pointer"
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
                            className="p-1.5 text-xs bg-white/95 hover:bg-[#141210] hover:text-white border border-[#141210]/15 text-[#4a453e] cursor-pointer transition-colors"
                            title={t('projects.delete', '삭제')}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Left 7 Cols: Fine-Art Museum-Mat Plate */}
                    <div className="lg:col-span-7 museum-mat">
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#191714]">
                        {project.image ? (
                          <img
                            src={resolveAssetUrl(project.image)}
                            alt={project.title}
                            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#b0a99c]">
                            {project.title}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-[#11100e]/0 group-hover:bg-[#11100e]/10 transition-colors duration-300 pointer-events-none" />

                        {studioFiles.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDirectStudioFile(studioFiles[0]);
                            }}
                            className="absolute bottom-4 right-4 z-20 px-4 py-2.5 bg-[#141210]/92 hover:bg-[#9b7d4c] text-[#faf9f6] border border-[#c8ad7c]/30 backdrop-blur-sm flex items-center gap-2 text-[12px] font-sans font-medium tracking-[0.01em] transition-colors duration-300 cursor-pointer group/btn3d"
                            aria-label={lang === 'ko' ? '3D 모델 바로 열기' : 'Open 3D Viewer'}
                          >
                            <Box className="w-3.5 h-3.5 text-[#c8ad7c] group-hover/btn3d:text-white transition-colors" />
                            <span>{lang === 'ko' ? '3D 보기' : 'View 3D'}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-80 group-hover/btn3d:translate-x-0.5 group-hover/btn3d:-translate-y-0.5 transition-transform" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Right 5 Cols: Editorial Monograph Panel */}
                    <div className="lg:col-span-5 flex flex-col justify-between space-y-6 lg:pl-2">
                      <div className="space-y-4">
                        <div className="flex items-baseline justify-between gap-4">
                          <span className="font-serif-editorial italic text-5xl sm:text-6xl leading-none text-[#9b7d4c]/85 tabular-nums">
                            {numLabel}
                          </span>
                          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#766f64]">
                            {project.status}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 text-[12px] text-[#766f64] font-sans tabular-nums">
                          <span className="font-serif-editorial italic text-[#9b7d4c] text-[14px]">
                            Featured Monograph
                          </span>
                          {metaParts.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{metaParts.join(' · ')}</span>
                            </>
                          )}
                        </div>

                        <h3 className="text-3xl sm:text-[38px] font-display font-semibold tracking-[-0.035em] text-[#141210] leading-[1.08] group-hover:text-[#7a6035] transition-colors">
                          {project.title}
                        </h3>

                        <p className="text-[14px] sm:text-[15px] font-sans text-[#4a453e] leading-[1.75] line-clamp-3">
                          {project.summary}
                        </p>
                      </div>

                      <div className="pt-5 border-t border-[#141210]/10 space-y-4">
                        <div className="text-[12px] font-sans text-[#766f64]">
                          {project.tags.slice(0, 4).join(' · ')}
                        </div>
                        <div className="flex items-center gap-5">
                          <span className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141210] text-[#faf9f6] group-hover:bg-[#9b7d4c] transition-colors duration-300 text-[12px] font-sans font-medium tracking-[0.01em]">
                            <span>{t('projects.details', '상세 보기')}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                          </span>
                          {studioFiles.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDirectStudioFile(studioFiles[0]);
                              }}
                              className="inline-flex items-center gap-1.5 text-[12px] font-sans font-medium text-[#141210] hover:text-[#9b7d4c] editorial-link pb-0.5 cursor-pointer transition-colors"
                            >
                              <Box className="w-3.5 h-3.5 text-[#9b7d4c]" />
                              <span>{lang === 'ko' ? '3D 열기' : 'Open 3D'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={project.id}
                  className="group relative flex flex-col cursor-pointer"
                  onClick={() => setSelectedProject(rawProject)}
                >
                  {isAdmin && (
                    <div className="absolute top-5 right-5 flex items-center gap-1.5 z-20">
                      {onEditProject && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditProject(rawProject);
                          }}
                          className="px-2.5 py-1 text-xs font-sans bg-white/95 hover:bg-white border border-[#141210]/15 text-[#141210] flex items-center gap-1 cursor-pointer"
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
                          className="p-1.5 text-xs bg-white/95 hover:bg-[#141210] hover:text-white border border-[#141210]/15 text-[#4a453e] cursor-pointer transition-colors"
                          title={t('projects.delete', '삭제')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Fine-Art Museum-Mat Plate */}
                  <div className="museum-mat">
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#191714]">
                      {project.image ? (
                        <img
                          src={resolveAssetUrl(project.image)}
                          alt={project.title}
                          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#b0a99c]">
                          {project.title}
                        </div>
                      )}

                      <div className="absolute inset-0 bg-[#11100e]/0 group-hover:bg-[#11100e]/12 transition-colors duration-300 pointer-events-none" />

                      {/* Matte Obsidian-to-Brass One-Click 3D Launch Button */}
                      {studioFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDirectStudioFile(studioFiles[0]);
                          }}
                          className="absolute bottom-3.5 right-3.5 z-20 px-3.5 py-2 bg-[#141210]/92 hover:bg-[#9b7d4c] text-[#faf9f6] border border-[#c8ad7c]/30 backdrop-blur-sm flex items-center gap-1.5 text-[12px] font-sans font-medium tracking-[0.01em] transition-colors duration-300 cursor-pointer group/btn3d"
                          aria-label={lang === 'ko' ? '3D 모델 바로 열기' : 'Open 3D Viewer'}
                        >
                          <Box className="w-3.5 h-3.5 text-[#c8ad7c] group-hover/btn3d:text-white transition-colors" />
                          <span>{lang === 'ko' ? '3D 보기' : 'View 3D'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 opacity-80 group-hover/btn3d:translate-x-0.5 group-hover/btn3d:-translate-y-0.5 transition-transform" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clean Unboxed Monograph Details */}
                  <div className="pt-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3 text-[12px] text-[#766f64] font-sans tabular-nums">
                        <span className="truncate flex items-center gap-2">
                          <span className="font-serif-editorial italic text-[15px] text-[#9b7d4c]">
                            {numLabel}
                          </span>
                          {metaParts.length > 0 && <span>· {metaParts.join(' · ')}</span>}
                        </span>
                        <span className="font-mono text-[11px] text-[#766f64] shrink-0 uppercase tracking-wider">
                          {project.status}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-xl sm:text-[26px] font-display font-semibold tracking-[-0.03em] text-[#141210] leading-tight group-hover:text-[#7a6035] transition-colors">
                          {project.title}
                        </h3>
                        <ArrowUpRight className="w-5 h-5 text-[#9b7d4c]/70 group-hover:text-[#9b7d4c] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 shrink-0 mt-1" />
                      </div>

                      <p className="text-[14px] font-sans text-[#4a453e] leading-[1.68] line-clamp-2 max-w-[54ch]">
                        {project.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#141210]/10 flex items-center justify-between gap-3 text-[12px] font-sans">
                      <span className="text-[#766f64] truncate">
                        {project.tags.slice(0, 3).join(' · ')}
                      </span>
                      <div className="flex items-center gap-4 shrink-0">
                        {studioFiles.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDirectStudioFile(studioFiles[0]);
                            }}
                            className="inline-flex items-center gap-1 text-[#141210] hover:text-[#9b7d4c] font-medium cursor-pointer transition-colors"
                          >
                            <Box className="w-3.5 h-3.5 text-[#9b7d4c]" />
                            <span>{lang === 'ko' ? '3D 열기' : 'Open 3D'}</span>
                          </button>
                        )}
                        <span className="font-medium text-[#141210] editorial-link pb-0.5">
                          {t('projects.details', '상세 보기')}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Hairline Ledger List View */}
        {viewMode === 'list' && (
          <div className="border-y border-[#141210]/12 divide-y divide-[#141210]/[0.08]">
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
                  className="group py-6 sm:py-7 px-2 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#f7f5f0]/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-baseline gap-5 sm:gap-7 min-w-0">
                    <span className="font-serif-editorial italic text-xl text-[#9b7d4c] tabular-nums shrink-0 w-7">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <h4 className="text-xl sm:text-2xl font-display font-semibold tracking-[-0.025em] text-[#141210] truncate group-hover:text-[#7a6035] transition-colors">
                        {project.title}
                      </h4>
                      <p className="text-[12px] font-sans text-[#766f64]">
                        {project.tags.join(' · ')}
                        {studioFiles.length > 0 ? ` · ${studioFiles.length} 3D` : ''}
                        {codeFiles.length > 0 ? ` · ${codeFiles.length} ${t('projects.filesCount', 'files')}` : ''}
                        {(project.projectType === 'research-log' ||
                          project.title?.toUpperCase().includes('ODOM')) &&
                          researchLogs.length > 0
                          ? ` · ${researchLogs.length} ${t('projects.researchLogs', '연구 일지')}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 self-end md:self-auto shrink-0 font-sans text-[12px]">
                    <span className="text-[#766f64] font-mono tabular-nums uppercase text-[11px]">{project.status}</span>
                    {studioFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDirectStudioFile(studioFiles[0]);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#141210] hover:bg-[#9b7d4c] text-[#faf9f6] font-medium transition-colors cursor-pointer"
                      >
                        <Box className="w-3.5 h-3.5 text-[#c8ad7c]" />
                        <span>{lang === 'ko' ? '3D 보기' : 'View 3D'}</span>
                      </button>
                    )}
                    <span className="flex items-center gap-1 text-[#141210] font-medium">
                      <span>{t('projects.details', '상세 보기')}</span>
                      <ArrowUpRight className="w-4 h-4 text-[#9b7d4c] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </span>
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
