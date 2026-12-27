import React from 'react';
import { ArrowUpRight, ChevronDown, Play } from 'lucide-react';
import {
  AboutConfig,
  ProjectItem,
  JourneyItem,
  AwardItem,
  YouTubeVideoItem,
  CompetitionReviewItem,
} from '../types';
import { useLanguage } from '../context/ThemeContext';
import {
  getLocalizedAbout,
  getLocalizedProject,
  getLocalizedJourney,
  getLocalizedAward,
  getLocalizedYouTubeVideo,
} from '../utils/translationHelper';
import { resolveAssetUrl } from '../utils/assetHelper';
import { FALLBACK_VIDEO_THUMBNAIL, getYouTubeThumbnail } from '../utils/youtubeHelper';

interface SceneStageShowcaseProps {
  sceneIndex: number;
  totalScenes: number;
  onNavigate: (sectionId: string) => void;
  onNextScene: () => void;
  onPrevScene?: () => void;
  onSelectScene?: (index: number) => void;
  aboutData: AboutConfig;
  projects: ProjectItem[];
  journeys: JourneyItem[];
  awards: AwardItem[];
  youtubeVideos: YouTubeVideoItem[];
  reviews: CompetitionReviewItem[];
  isAdmin?: boolean;
  onEditAbout?: () => void;
  onOpenProjectDetail?: (project: ProjectItem) => void;
}

export const SceneStageShowcase: React.FC<SceneStageShowcaseProps> = ({
  sceneIndex,
  onNavigate,
  onNextScene,
  onPrevScene,
  onSelectScene,
  aboutData,
  projects,
  journeys,
  awards,
  youtubeVideos,
  reviews,
}) => {
  const { lang, t } = useLanguage();

  const localizedAbout = getLocalizedAbout(aboutData, lang);
  const firstProject = projects[0] ? getLocalizedProject(projects[0], lang) : undefined;
  const firstJourney = journeys[0] ? getLocalizedJourney(journeys[0], lang) : undefined;
  const firstAward = awards[0] ? getLocalizedAward(awards[0], lang) : undefined;
  const firstVideo = youtubeVideos[0] ? getLocalizedYouTubeVideo(youtubeVideos[0], lang) : undefined;

  const stages = [
    {
      index: 1,
      id: 'about',
      categoryId: 'about',
      title: t('nav.about', '소개'),
      summary: localizedAbout.bio || t('stage.aboutSummary', 'WRO 로봇 공학 아카이브 및 미래 비전'),
      image: resolveAssetUrl(aboutData.heroImage, FALLBACK_VIDEO_THUMBNAIL),
    },
    {
      index: 2,
      id: 'experience',
      categoryId: 'experience',
      title: t('nav.experience', '프로젝트'),
      summary: firstProject?.summary || t('stage.projectsSummary', '자율주행 로봇 하드웨어 및 제어 프로젝트'),
      image: resolveAssetUrl(projects[0]?.image, FALLBACK_VIDEO_THUMBNAIL),
    },
    {
      index: 3,
      id: 'journey',
      categoryId: 'journey',
      title: t('nav.journey', '대회 여정'),
      summary: firstJourney?.summary || t('stage.journeySummary', '대회 준비 및 문제 해결 기록'),
      image: '/wro-oc-regular-apac-india-2026.webp',
    },
    {
      index: 4,
      id: 'awards',
      categoryId: 'awards',
      title: t('nav.awards', '수상 내역'),
      summary: firstAward?.title || t('stage.awardsSummary', '로봇 경진대회 공식 수상 실적'),
      image: resolveAssetUrl(projects[1]?.image || aboutData.heroImage, FALLBACK_VIDEO_THUMBNAIL),
    },
    {
      index: 5,
      id: 'youtube',
      categoryId: 'youtube',
      title: t('nav.youtube', '유튜브'),
      summary: firstVideo?.title || t('stage.youtubeSummary', '경기장 실전 주행 및 테스트 영상'),
      image: youtubeVideos[0] ? getYouTubeThumbnail(youtubeVideos[0]) : FALLBACK_VIDEO_THUMBNAIL,
    },
    {
      index: 6,
      id: 'reviews',
      categoryId: 'reviews',
      title: t('nav.reviews', '대회 후기'),
      summary: t('reviews.subtitle', '실전 라운드별 점수, 미션 분석 및 회고'),
      image: reviews[0]?.coverImage || '/kfc_codechaser_logo.png',
    },
  ];

  const currentStage = stages.find((s) => s.index === sceneIndex) || stages[0];

  return (
    <div className="relative w-full h-full flex-1 flex flex-col justify-between overflow-hidden select-none">
      {/* Continuous 3D Curved Track */}
      <div
        className="relative flex-1 w-full flex items-center justify-center overflow-visible"
        style={{ perspective: '1400px', transformStyle: 'preserve-3d' }}
      >
        {/* Subtle neutral gallery floor spotlight */}
        <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[42vh] bg-[radial-gradient(ellipse_62%_55%_at_50%_100%,rgba(20,19,18,0.055),transparent_72%)]" />

        {/* Stage 0: Quiet Swiss Monograph Opening */}
        <div
          className={`absolute inset-0 flex flex-col justify-between items-center px-6 sm:px-10 pt-6 sm:pt-8 pb-16 sm:pb-24 pointer-events-none transition-all duration-700 ${
            sceneIndex === 0
              ? 'opacity-100 scale-100 z-20'
              : 'opacity-0 scale-95 pointer-events-none -z-10'
          }`}
        >
          {/* Whisper-quiet top archival folio caption */}
          <div className="w-full max-w-7xl mx-auto flex items-center justify-between text-[11px] font-mono tracking-[0.16em] uppercase text-[#6d6a65]/85">
            <span className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#141312]/65" aria-hidden="true" />
              <span>Edition 2026</span>
            </span>
            <span className="hidden sm:inline font-serif-editorial italic normal-case tracking-[0.04em] text-[15px] text-[#4f4c47]">
              Curated Engineering Archive
            </span>
            <span>Daejeon · KR</span>
          </div>

          {/* Bottom monumental typography & single architectural CTA */}
          <div className="w-full max-w-7xl mx-auto pt-7 border-t border-[#141312]/12 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-7 pointer-events-auto">
            <div className="space-y-2.5 text-left max-w-3xl">
              <div className="flex items-center gap-3">
                <span className="inline-block w-8 h-px bg-[#141312]/40" aria-hidden="true" />
                <p className="font-serif-editorial italic text-lg sm:text-xl text-[#4f4c47] tracking-wide">
                  Robotics &amp; Systems Monograph
                </p>
              </div>
              <h1 className="text-4xl sm:text-6xl lg:text-[76px] font-display font-semibold text-[#141312] tracking-[-0.046em] leading-[0.95]">
                K.F.C. Code Chaser
              </h1>
              <p className="text-xs sm:text-[15px] font-sans text-[#5c5953] pt-0.5 max-w-[52ch] leading-relaxed">
                {t('stage.heroSubtitle', 'WRO 로봇 공학 및 자율주행 아카이브')}
              </p>
            </div>

            <button
              onClick={onNextScene}
              className="px-8 py-3.5 bg-[#141312] text-[#f7f5f0] hover:bg-[#2a2826] transition-colors duration-300 flex items-center gap-3 font-sans text-[13px] font-medium tracking-[0.015em] cursor-pointer group shrink-0 shadow-[0_18px_38px_-14px_rgba(20,19,18,0.34)]"
            >
              <span>{t('stage.exploreBtn', '둘러보기')}</span>
              <ChevronDown className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* Category Cards on Curved 3D Track */}
        {stages.map((stage) => {
          const diff = stage.index - sceneIndex;
          const isCenter = diff === 0;
          const isPrev = diff === -1;
          const isNext = diff === 1;

          let translateX = diff * 84;
          let rotateY = diff * -25;
          let translateZ = -Math.abs(diff) * 110;
          let scale = 1;
          let opacity = 1;

          if (isCenter) {
            translateX = 0;
            rotateY = -1.5;
            translateZ = 0;
            scale = 1;
            opacity = 1;
          } else if (isPrev) {
            translateX = -82;
            rotateY = 26;
            translateZ = -100;
            scale = 0.88;
            opacity = 0.58;
          } else if (isNext) {
            translateX = 82;
            rotateY = -26;
            translateZ = -100;
            scale = 0.88;
            opacity = 0.58;
          } else if (diff > 1) {
            translateX = 82 + (diff - 1) * 35;
            rotateY = -34;
            translateZ = -220 - (diff - 1) * 60;
            scale = 0.76;
            opacity = diff === 2 ? 0.24 : 0;
          } else if (diff < -1) {
            translateX = -82 + (diff + 1) * 35;
            rotateY = 34;
            translateZ = -220 - (Math.abs(diff) - 1) * 60;
            scale = 0.76;
            opacity = diff === -2 ? 0.24 : 0;
          }

          const zIndex = 20 - Math.abs(diff) * 4;

          return (
            <div
              key={stage.id}
              onClick={() => {
                if (isCenter) {
                  onNavigate(stage.categoryId);
                } else if (isPrev && onPrevScene) {
                  onPrevScene();
                } else if (isNext) {
                  onNextScene();
                } else if (onSelectScene) {
                  onSelectScene(stage.index);
                }
              }}
              role="button"
              tabIndex={isCenter ? 0 : -1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isCenter) {
                    onNavigate(stage.categoryId);
                  } else if (isPrev && onPrevScene) {
                    onPrevScene();
                  } else if (isNext) {
                    onNextScene();
                  }
                }
              }}
              className={`absolute w-[calc(100%-2rem)] sm:w-full max-w-2xl sm:max-w-[860px] aspect-[4/3] sm:aspect-[16/9] overflow-hidden ring-1 ring-inset ${
                isCenter
                  ? 'ring-white/25 shadow-[0_42px_90px_-28px_rgba(20,19,18,0.44)]'
                  : 'ring-white/12 shadow-[0_24px_50px_-20px_rgba(20,19,18,0.28)]'
              } cursor-pointer group bg-[#121110] select-none pointer-events-auto`}
              style={{
                transform: `translateX(${translateX}%) rotateY(${rotateY}deg) translateZ(${translateZ}px) scale(${scale})`,
                opacity: sceneIndex === 0 ? (diff === 1 ? 0.32 : 0) : opacity,
                zIndex,
                transformStyle: 'preserve-3d',
                willChange: 'transform, opacity',
                transition: 'transform 0.72s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.52s ease',
                visibility: opacity <= 0.05 ? 'hidden' : 'visible',
              }}
            >
              <img
                src={stage.image}
                alt={stage.title}
                onError={(e) => {
                  const target = e.currentTarget;
                  target.onerror = null;
                  target.src = FALLBACK_VIDEO_THUMBNAIL;
                }}
                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)]"
                referrerPolicy="no-referrer"
              />

              {/* Rich gallery contrast scrim */}
              <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#0d0c0a]/88 via-[#0d0c0a]/28 to-[#0d0c0a]/12" />

              {stage.id === 'youtube' && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="w-16 h-16 rounded-full bg-[#f7f5f0]/95 text-[#141312] flex items-center justify-center ring-1 ring-white/40 group-hover:scale-105 group-hover:bg-white transition-all duration-300 shadow-[0_14px_34px_rgba(0,0,0,0.32)]">
                    <Play className="w-6 h-6 fill-[#141312] ml-0.5" />
                  </span>
                </div>
              )}

              {/* Bottom Editorial Plate Typography */}
              <div className="absolute bottom-0 inset-x-0 p-6 sm:p-10 text-[#f7f5f0] flex items-end justify-between gap-6 pointer-events-none">
                <div className="space-y-1.5 max-w-xl min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="font-serif-editorial italic text-base sm:text-lg text-[#dedad2] tabular-nums">
                      {String(stage.index).padStart(2, '0')}
                    </span>
                    <span className="w-5 h-px bg-white/45" aria-hidden="true" />
                  </div>
                  <h3 className="text-2xl sm:text-4xl lg:text-[42px] font-display font-semibold tracking-[-0.032em] text-white truncate leading-tight">
                    {stage.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#e5e2dc]/90 line-clamp-2 font-sans leading-relaxed">
                    {stage.summary}
                  </p>
                </div>
                <span className="w-10 h-10 rounded-full border border-white/25 flex items-center justify-center text-white shrink-0 group-hover:bg-white group-hover:text-[#141312] group-hover:border-white transition-all duration-300">
                  <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-300" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Whisper-Quiet Bottom Stage Bar */}
      {sceneIndex >= 1 && (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 pb-20 sm:pb-24 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-t border-[#141312]/[0.08]">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-baseline gap-3">
              <span className="font-serif-editorial italic text-xl text-[#8b7a61] tabular-nums">
                {String(currentStage.index).padStart(2, '0')}
              </span>
              <h2
                onClick={() => onNavigate(currentStage.categoryId)}
                className="text-2xl sm:text-4xl font-display font-semibold text-[#141312] tracking-[-0.035em] hover:opacity-70 transition-opacity cursor-pointer"
              >
                {currentStage.title}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#6d6a65] line-clamp-1 font-sans">
              {currentStage.summary}
            </p>
          </div>

          <button
            onClick={() => onNavigate(currentStage.categoryId)}
            className="editorial-link group flex items-center gap-1.5 font-sans text-[13px] font-medium text-[#141312] pb-0.5 hover:text-[#4f4c47] transition-colors cursor-pointer shrink-0"
          >
            <span>{t('projects.details', '상세 보기')}</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </button>
        </div>
      )}
    </div>
  );
};
