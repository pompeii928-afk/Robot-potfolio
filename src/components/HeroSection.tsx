import React, { useState } from 'react';
import { Edit3, ChevronRight, Play } from 'lucide-react';
import { AboutConfig } from '../types';
import { useLanguage } from '../context/ThemeContext';
import { getLocalizedAbout } from '../utils/translationHelper';
import { BUNDLED_ASSETS, resolveAssetUrl } from '../utils/assetHelper';
import { PromoVideoModal } from './PromoVideoModal';

interface HeroSectionProps {
  aboutData: AboutConfig;
  isAdmin?: boolean;
  onEditAbout?: () => void;
  onExploreProjects?: () => void;
  onNavigate?: (sectionId: string) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  aboutData,
  isAdmin = false,
  onEditAbout,
  onExploreProjects,
}) => {
  const { lang, t } = useLanguage();
  const [imageZoomed, setImageZoomed] = useState(false);
  const [showPromoModal, setShowPromoModal] = useState(false);

  const localizedAbout = getLocalizedAbout(aboutData, lang);
  const displayQuote = localizedAbout.quote;
  const displayBio = localizedAbout.bio;
  const displaySubBio = localizedAbout.subBio;
  const displayGoal = localizedAbout.goal;

  return (
    <section id="about" className="relative pt-10 pb-16 sm:pt-16 sm:pb-24 scroll-mt-20 flex-1 flex flex-col justify-start">
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Column: Minimal Monochrome Editorial Content */}
          <div className="lg:col-span-7 space-y-6 sm:space-y-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-sans font-black text-black tracking-[-0.035em] leading-[1.06]">
                  {aboutData.title || 'K.F.C. CODE CHASER'}
                </h1>
                <p className="mt-3 text-sm sm:text-base font-sans text-zinc-600 font-medium tracking-tight">
                  {aboutData.subtitle || t('stage.heroSubtitle', 'Autonomous Robotics & Precision Systems Engineering')}
                </p>
              </div>

              {isAdmin && onEditAbout && (
                <button
                  onClick={onEditAbout}
                  id="edit-about-btn"
                  className="px-3.5 py-1.5 rounded-md text-xs font-sans font-semibold flex items-center gap-1.5 bg-black text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0 mt-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t('hero.editAbout', 'Edit Profile')}</span>
                </button>
              )}
            </div>

            {/* Vision Statement — clean monochrome typographic blockquote */}
            <div className="pl-5 border-l-2 border-black py-1 space-y-1.5">
              <div className="text-xs font-sans uppercase tracking-wider text-zinc-500 font-semibold">
                {t('hero.visionTitle', '비전 및 핵심 철학')}
              </div>
              <p className="text-base sm:text-lg font-sans font-bold text-black leading-relaxed tracking-tight">
                "{displayQuote}"
              </p>
            </div>

            {/* Bio */}
            <div className="space-y-4 text-sm sm:text-base leading-relaxed text-zinc-800 font-sans">
              <p className="whitespace-pre-line text-zinc-950 font-medium text-base sm:text-lg">
                {displayBio}
              </p>
              {displaySubBio && (
                <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed whitespace-pre-line font-sans bg-zinc-50 p-4 rounded-md border border-zinc-200">
                  {displaySubBio}
                </p>
              )}
            </div>

            {/* Goal */}
            <div className="pt-4 border-t border-zinc-200 text-xs sm:text-sm text-zinc-900 font-sans">
              <span className="font-bold text-black mr-2">
                {t('hero.goalLabel', '목표')}
              </span>
              <span className="text-zinc-700">{displayGoal}</span>
            </div>

            {/* Primary CTAs */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              {onExploreProjects && (
                <button
                  onClick={onExploreProjects}
                  className="px-5 py-2.5 rounded-md text-xs font-sans font-semibold flex items-center gap-2 bg-black text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <span>{t('stage.exploreBtn', '프로젝트 살펴보기')}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setShowPromoModal(true)}
                id="open-promo-video-btn"
                className="px-5 py-2.5 rounded-md text-xs font-sans font-semibold flex items-center gap-2 bg-white text-black border border-black hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-black" />
                <span>홍보 영상</span>
              </button>
            </div>
          </div>

          {/* Right Column: Clean Photo Frame */}
          <div className="lg:col-span-5">
            <div className="border border-zinc-200 bg-white rounded-md overflow-hidden">
              <div
                onClick={() => setImageZoomed(!imageZoomed)}
                className="relative aspect-4/3 w-full overflow-hidden bg-zinc-100 flex items-center justify-center cursor-pointer group"
                title={t('hero.zoomHint', '클릭하여 이미지 확대/축소')}
              >
                <img
                  src={resolveAssetUrl(aboutData.heroImage, BUNDLED_ASSETS.heroRobotArm)}
                  alt={aboutData.title || 'K.F.C. Code Chaser'}
                  className={`w-full h-full object-cover object-center transition-transform duration-300 ease-out ${
                    imageZoomed ? 'scale-105' : 'group-hover:scale-[1.02]'
                  }`}
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <PromoVideoModal
        isOpen={showPromoModal}
        onClose={() => setShowPromoModal(false)}
      />
    </section>
  );
};
