import React from 'react';
import { ArrowUpRight, ChevronDown, Play } from 'lucide-react';
import {
  AboutConfig,
  ProjectItem,
  JourneyItem,
  AwardItem,
  SkillItem,
  YouTubeVideoItem,
  ExternalSiteItem,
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
  skills: SkillItem[];
  youtubeVideos: YouTubeVideoItem[];
  websites: ExternalSiteItem[];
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
  websites,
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
      image: aboutData.heroImage || '/kfc_codechaser_logo.png',
    },
    {
      index: 2,
      id: 'experience',
      categoryId: 'experience',
      title: t('nav.experience', '로봇 시스템'),
      summary: firstProject?.summary || t('stage.projectsSummary', '자율주행 로봇 하드웨어 및 제어 시스템'),
      image: projects[0]?.image || '/kfc_codechaser_logo.png',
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
      image: projects[1]?.image || aboutData.heroImage || '/kfc_codechaser_logo.png',
    },
    {
      index: 5,
      id: 'skills',
      categoryId: 'skills',
      title: t('nav.skills', '핵심 역량'),
      summary: t('skills.subtitle', '하드웨어 설계, 펌웨어 제어, 알고리즘 구현 역량입니다.'),
      image: projects[1]?.image || aboutData.heroImage || '/kfc_codechaser_logo.png',
    },
    {
      index: 6,
      id: 'youtube',
      categoryId: 'youtube',
      title: t('nav.youtube', '유튜브'),
      summary: firstVideo?.title || t('stage.youtubeSummary', '경기장 실전 주행 및 테스트 영상'),
      image: youtubeVideos[0]?.thumbnail || '/kfc_codechaser_logo.png',
    },
    {
      index: 7,
      id: 'reviews',
      categoryId: 'reviews',
      title: t('nav.reviews', '대회 후기'),
      summary: t('reviews.subtitle', '실전 라운드별 점수, 미션 분석 및 회고'),
      image: reviews[0]?.coverImage || '/kfc_codechaser_logo.png',
    },
    {
      index: 8,
      id: 'external-site',
      categoryId: 'external-site',
      title: t('nav.otherSite', '외부 사이트'),
      summary: websites[0]?.description || t('stage.sitesSummary', '연계 공식 웹사이트 바로가기'),
      image: projects[0]?.image || '/kfc_codechaser_logo.png',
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
        {/* Stage 0: Clean Hero Opening */}
        <div
          className={`absolute inset-0 flex flex-col justify-end items-center px-4 pt-6 pb-20 sm:pb-24 pointer-events-none transition-all duration-700 ${
            sceneIndex === 0
              ? 'opacity-100 scale-100 z-20'
              : 'opacity-0 scale-95 pointer-events-none -z-10'
          }`}
        >
          <div className="w-full max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 pointer-events-auto">
            <div className="space-y-1 text-center sm:text-left">
              <h1 className="text-2xl sm:text-4xl font-black text-zinc-950 tracking-tight font-sans">
                K.F.C. CODE CHASER
              </h1>
              <p className="text-xs sm:text-sm font-sans text-zinc-700 font-medium">
                {t('stage.heroSubtitle', 'WRO 로봇 공학 및 자율주행 아카이브')}
              </p>
            </div>

            <button
              onClick={onNextScene}
              className="px-6 py-3 rounded-full bg-zinc-900 text-white hover:bg-black transition-all flex items-center gap-2 font-sans text-xs font-bold shadow-lg cursor-pointer group"
            >
              <span>{t('stage.exploreBtn', '둘러보기')}</span>
              <ChevronDown className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* 8 Category Cards on Curved 3D Track */}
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
            rotateY = -2;
            translateZ = 0;
            scale = 1;
            opacity = 1;
          } else if (isPrev) {
            translateX = -82;
            rotateY = 26;
            translateZ = -100;
            scale = 0.88;
            opacity = 0.65;
          } else if (isNext) {
            translateX = 82;
            rotateY = -26;
            translateZ = -100;
            scale = 0.88;
            opacity = 0.65;
          } else if (diff > 1) {
            translateX = 82 + (diff - 1) * 35;
            rotateY = -34;
            translateZ = -220 - (diff - 1) * 60;
            scale = 0.76;
            opacity = diff === 2 ? 0.3 : 0;
          } else if (diff < -1) {
            translateX = -82 + (diff + 1) * 35;
            rotateY = 34;
            translateZ = -220 - (Math.abs(diff) - 1) * 60;
            scale = 0.76;
            opacity = diff === -2 ? 0.3 : 0;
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
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  onNavigate(stage.categoryId);
                }
              }}
              className={`absolute w-[calc(100%-2rem)] sm:w-full max-w-2xl sm:max-w-3xl aspect-[4/3] sm:aspect-[16/8.8] rounded-3xl overflow-hidden border border-zinc-900/10 shadow-[0_25px_60px_rgba(0,0,0,0.16)] cursor-pointer group bg-zinc-950 select-none ${
                isCenter ? 'pointer-events-auto hover:scale-[1.01]' : 'pointer-events-auto hover:opacity-90'
              }`}
              style={{
                transform: `translateX(${translateX}%) rotateY(${rotateY}deg) translateZ(${translateZ}px) scale(${scale})`,
                opacity: sceneIndex === 0 ? (diff === 1 ? 0.4 : 0) : opacity,
                zIndex,
                transformStyle: 'preserve-3d',
                transition: 'transform 0.65s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.5s ease',
                visibility: opacity <= 0.05 ? 'hidden' : 'visible',
              }}
            >
              <img
                src={stage.image}
                alt={stage.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />

              <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

              {stage.id === 'youtube' && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="w-16 h-16 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform">
                    <Play className="w-7 h-7 fill-white ml-1" />
                  </span>
                </div>
              )}

              {/* Minimal Bottom Overlay */}
              <div className="absolute bottom-0 inset-x-0 p-5 sm:p-7 text-white space-y-1 pointer-events-none">
                <h3 className="text-xl sm:text-3xl font-bold tracking-tight font-sans text-white truncate">
                  {stage.title}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-200 line-clamp-2 font-sans">
                  {stage.summary}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal Bottom Stage Bar */}
      {sceneIndex >= 1 && (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2 pb-20 sm:pb-24 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <h2
              onClick={() => onNavigate(currentStage.categoryId)}
              className="text-2xl sm:text-4xl font-black text-zinc-950 tracking-tight font-sans hover:text-zinc-700 transition-colors cursor-pointer"
            >
              {currentStage.title}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-700 font-medium line-clamp-1 font-sans">
              {currentStage.summary}
            </p>
          </div>

          <button
            onClick={() => onNavigate(currentStage.categoryId)}
            className="group flex items-center gap-1.5 font-sans text-sm font-bold text-zinc-950 hover:text-zinc-700 transition-colors cursor-pointer shrink-0"
          >
            <span>{t('projects.details', '상세 보기')}</span>
            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </button>
        </div>
      )}
    </div>
  );
};
