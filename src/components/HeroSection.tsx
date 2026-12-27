import React, { useState } from 'react';
import { Edit3, ChevronRight } from 'lucide-react';
import { AboutConfig, CompetitionReviewItem, ProjectItem } from '../types';
import { useLanguage } from '../context/ThemeContext';
import { getLocalizedAbout } from '../utils/translationHelper';
import { BUNDLED_ASSETS, resolveAssetUrl } from '../utils/assetHelper';

interface HeroSectionProps {
  aboutData: AboutConfig;
  projects?: ProjectItem[];
  reviews?: CompetitionReviewItem[];
  isAdmin?: boolean;
  onEditAbout?: () => void;
  onExploreProjects?: () => void;
  onNavigate?: (sectionId: string) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  aboutData,
  projects = [],
  reviews = [],
  isAdmin = false,
  onEditAbout,
  onExploreProjects,
}) => {
  const { lang, t } = useLanguage();
  const [imageZoomed, setImageZoomed] = useState(false);

  const localizedAbout = getLocalizedAbout(aboutData, lang);
  const displayQuote = localizedAbout.quote;
  const displayBio = localizedAbout.bio;
  const displaySubBio = localizedAbout.subBio;
  const displayGoal = localizedAbout.goal;

  return (
    <section
      id="about"
      className="relative pt-16 pb-20 sm:pt-28 sm:pb-32 scroll-mt-20 flex-1 flex flex-col justify-center bg-[#f7f5f0]"
    >
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 w-full space-y-16 sm:space-y-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-stretch">
          {/* Left Column: Monograph Editorial Typography */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-12">
            <div className="space-y-9">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-3.5">
                  <div className="flex items-center gap-3">
                    <span className="inline-block w-8 h-px bg-[#141312]/40" aria-hidden="true" />
                    <p className="font-serif-editorial italic text-lg sm:text-xl text-[#5c5953]">
                      {t('hero.visionTitle', '비전 및 핵심 철학')}
                    </p>
                  </div>
                  <h1 className="text-4xl sm:text-6xl lg:text-[70px] font-display font-semibold text-[#141210] tracking-[-0.042em] leading-[0.98]">
                    {aboutData.title || 'K.F.C. Code Chaser'}
                  </h1>
                  <p className="text-sm sm:text-[15px] font-sans text-[#5c554b] max-w-[54ch] leading-relaxed">
                    {aboutData.subtitle || t('stage.heroSubtitle', 'Autonomous Robotics & Precision Systems Engineering')}
                  </p>
                </div>

                {isAdmin && onEditAbout && (
                  <button
                    onClick={onEditAbout}
                    id="edit-about-btn"
                    className="px-3.5 py-2 text-xs font-sans font-medium flex items-center gap-1.5 bg-[#141210] text-[#f7f5f0] hover:bg-[#2a2826] transition-colors cursor-pointer shrink-0 mt-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t('hero.editAbout', 'Edit Profile')}</span>
                  </button>
                )}
              </div>

              {/* Editorial Serif Pull-Quote */}
              <blockquote className="pt-8 border-t border-[#141210]/10">
                <p className="font-serif-editorial italic text-[26px] sm:text-[34px] text-[#141210] leading-[1.3] max-w-[30ch]">
                  “{displayQuote}”
                </p>
              </blockquote>

              {/* Bio — refined measure */}
              <div className="space-y-4 text-[15px] leading-[1.78] text-[#4a453e] font-sans max-w-[58ch]">
                <p className="whitespace-pre-line text-[#1f1c18]">
                  {displayBio}
                </p>
                {displaySubBio && (
                  <p className="text-[14px] text-[#6d665b] leading-[1.74] whitespace-pre-line">
                    {displaySubBio}
                  </p>
                )}
              </div>
            </div>

            {/* Bottom Hairline Goal & Primary CTA */}
            <div className="pt-8 border-t border-[#141210]/10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
              <div className="space-y-1.5 max-w-md">
                <div className="text-[11px] font-mono text-[#5c5953] tracking-wider uppercase">
                  {t('hero.goalLabel', '목표')}
                </div>
                <p className="text-[14px] text-[#141210] leading-relaxed">
                  {displayGoal}
                </p>
              </div>

              {onExploreProjects && (
                <button
                  onClick={onExploreProjects}
                  className="px-7 py-3.5 text-[13px] font-sans font-medium flex items-center gap-2.5 bg-[#141210] text-[#f7f5f0] hover:bg-[#2a2826] hover:text-white transition-colors duration-300 cursor-pointer shrink-0 self-start sm:self-auto whitespace-nowrap"
                >
                  <span>{t('stage.exploreBtn', '프로젝트 살펴보기')}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Museum-Mat Fine Art Frame */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="museum-mat flex-1 flex flex-col">
              <div
                onClick={() => setImageZoomed(!imageZoomed)}
                className="relative flex-1 min-h-[340px] aspect-[4/3] lg:aspect-auto w-full overflow-hidden bg-[#efece5] cursor-pointer group"
                title={t('hero.zoomHint', '클릭하여 이미지 확대/축소')}
              >
                <img
                  src={resolveAssetUrl(aboutData.heroImage, BUNDLED_ASSETS.heroRobotArm)}
                  alt={aboutData.title || 'K.F.C. Code Chaser'}
                  className={`w-full h-full object-cover object-center transition-transform duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    imageZoomed ? 'scale-105' : 'group-hover:scale-[1.03]'
                  }`}
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="pt-3.5 pb-1 px-1 flex items-center justify-between text-[11px] font-sans text-[#766f64]">
                <span className="font-serif-editorial italic text-[14px] text-[#4a453e]">
                  Plate I — {aboutData.title || 'K.F.C. Code Chaser'}
                </span>
                <span className="font-mono tabular-nums tracking-wide">2026</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Archive Ledger Strip */}
        <div className="pt-10 border-t border-[#141210]/12 grid grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10">
          <div className="space-y-1">
            <div className="font-serif-editorial text-4xl sm:text-5xl text-[#141210] tabular-nums leading-none">
              {String(projects.length).padStart(2, '0')}
            </div>
            <div className="text-[12px] text-[#766f64] font-sans pt-1">
              {t('nav.experience', '프로젝트')}
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-serif-editorial text-4xl sm:text-5xl text-[#141210] tabular-nums leading-none">
              {String(reviews.length).padStart(2, '0')}
            </div>
            <div className="text-[12px] text-[#766f64] font-sans pt-1">
              {t('nav.reviews', '대회 후기')}
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-serif-editorial italic text-4xl sm:text-5xl text-[#5c5953] leading-none">
              3D CAD
            </div>
            <div className="text-[12px] text-[#766f64] font-sans pt-1">
              Studio 2.0 Interactive
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-serif-editorial text-4xl sm:text-5xl text-[#141210] tabular-nums leading-none">
              2026
            </div>
            <div className="text-[12px] text-[#766f64] font-sans pt-1">
              WRO Open Championship
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
