import React, { useState, useRef, useEffect } from 'react';
import { ExternalLink, RefreshCw, Plus, Edit2, Trash2, ArrowUpRight } from 'lucide-react';
import { ExternalSiteItem } from '../types';
import { useLanguage } from '../context/ThemeContext';

interface ExternalSiteSectionProps {
  sites?: ExternalSiteItem[];
  isAdmin?: boolean;
  onAddSite?: () => void;
  onEditSite?: (site: ExternalSiteItem) => void;
  onDeleteSite?: (id: string) => void;
  url?: string;
  title?: string;
}

export const ExternalSiteSection: React.FC<ExternalSiteSectionProps> = ({
  sites = [],
  isAdmin = false,
  onAddSite,
  onEditSite,
  onDeleteSite,
  url: fallbackUrl = 'https://wro-2026-selling-site.vercel.app/',
  title: fallbackTitle = 'ROBO STORE',
}) => {
  const { t } = useLanguage();
  const [selectedSiteId, setSelectedSiteId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const siteList: ExternalSiteItem[] =
    sites.length > 0
      ? sites
      : [
          {
            id: 'default-site',
            title: fallbackTitle,
            url: fallbackUrl,
            description: 'WRO & CoSpace Robotics',
          },
        ];

  useEffect(() => {
    if (siteList.length > 0 && (!selectedSiteId || !siteList.some((s) => s.id === selectedSiteId))) {
      const defaultSite = siteList.find((s) => s.isDefault) || siteList[0];
      setSelectedSiteId(defaultSite.id);
    }
  }, [siteList, selectedSiteId]);

  const activeSite = siteList.find((s) => s.id === selectedSiteId) || siteList[0];
  const activeUrl = activeSite?.url || fallbackUrl;
  const activeTitle = activeSite?.title || fallbackTitle;
  const activeDescription = activeSite?.description || '';

  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 3000);
    return () => clearTimeout(timer);
  }, [activeUrl]);

  const isPreviewCard =
    !!activeSite?.previewImage ||
    activeSite?.url?.toLowerCase().includes('kfcclubhouse') ||
    activeSite?.title?.toLowerCase().includes('clubhouse');

  const handleReload = () => {
    setIsLoading(true);
    if (iframeRef.current) {
      iframeRef.current.src = activeUrl;
    }
  };

  return (
    <section
      id="external-site"
      className="relative w-full border-t border-[#141210]/10 bg-[#fdfcfa] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-20 sm:py-28">
        {/* Minimal Header & Editorial Site Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-5 border-b border-[#141210]/10">
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-[#141312]/40" aria-hidden="true" />
              <p className="font-serif-editorial italic text-base sm:text-lg text-[#5c5953]">
                External Archives
              </p>
            </div>
            <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
              {siteList.map((site) => {
                const isSelected = site.id === activeSite.id;
                return (
                  <button
                    key={site.id}
                    onClick={() => setSelectedSiteId(site.id)}
                    className={`pb-1.5 text-lg sm:text-2xl font-display tracking-[-0.025em] transition-colors cursor-pointer whitespace-nowrap border-b-[1.5px] -mb-px ${
                      isSelected
                        ? 'text-[#141210] font-semibold border-[#141312]'
                        : 'text-[#766f64] hover:text-[#141210] font-normal border-transparent'
                    }`}
                  >
                    {site.title}
                  </button>
                );
              })}
            </div>
            {activeDescription && (
              <p className="text-[13px] text-[#766f64] font-sans truncate">
                {activeDescription}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {isAdmin && onAddSite && (
              <button
                onClick={onAddSite}
                id="admin-add-website-btn"
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#141210] text-[#faf9f6] hover:bg-[#2a2826] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('admin.addWebsite', '웹사이트 추가')}</span>
              </button>
            )}

            {isAdmin && onEditSite && activeSite && (
              <button
                onClick={() => onEditSite(activeSite)}
                className="p-1.5 border border-[#141210]/15 text-[#4a453e] hover:text-[#141210] hover:border-[#141312]/50 cursor-pointer"
                title={t('journey.edit', '수정')}
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}

            {isAdmin && onDeleteSite && activeSite && siteList.length > 1 && (
              <button
                onClick={() => onDeleteSite(activeSite.id)}
                className="p-1.5 border border-[#141210]/15 text-[#4a453e] hover:text-[#141210] hover:border-[#141312]/50 cursor-pointer"
                title={t('projects.delete', '삭제')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {!isPreviewCard && (
              <button
                onClick={handleReload}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#141210]/15 bg-[#fdfcfa] text-[#141210] hover:border-[#141312]/50 transition-colors cursor-pointer"
                title={t('external.refresh', '새로고침')}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{t('external.refresh', '새로고침')}</span>
              </button>
            )}

            <a
              href={activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#141210] hover:bg-[#2a2826] text-[#faf9f6] transition-colors"
            >
              <span>{t('external.openNewTab', '새 탭에서 열기')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Fine-Art Museum-Mat Container */}
        <div className="mt-7 museum-mat">
          <div className="w-full bg-white overflow-hidden">
            {isPreviewCard ? (
              <a
                href={activeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group w-full flex flex-col sm:flex-row items-center justify-between gap-6 p-8 sm:p-12 bg-[#f7f5f0] hover:bg-[#efece5] transition-colors"
              >
                <div className="flex items-center gap-5 min-w-0">
                  {activeSite.previewImage && (
                    <img
                      src={activeSite.previewImage}
                      alt={activeTitle}
                      className="w-16 h-16 sm:w-20 sm:h-20 object-contain grayscale shrink-0 border border-[#141210]/10 bg-white p-2"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="text-lg sm:text-xl font-display font-semibold text-[#141210] truncate">
                      {activeTitle}
                    </h3>
                    {activeDescription && (
                      <p className="text-xs sm:text-sm text-[#4a453e] mt-1 line-clamp-2">
                        {activeDescription}
                      </p>
                    )}
                    <p className="text-xs font-mono text-[#5c5953] mt-1.5 truncate">{activeUrl}</p>
                  </div>
                </div>

                <span className="shrink-0 inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#141210] text-[#faf9f6] group-hover:bg-[#2a2826] text-xs font-medium transition-colors">
                  <span>{t('external.previewHint', '새 탭에서 사이트 열기')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </a>
            ) : (
              <div className="relative w-full">
                {isLoading && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#fdfcfa] text-xs font-mono text-[#766f64]">
                    {t('external.loading', '사이트를 불러오는 중...')}
                  </div>
                )}
                <iframe
                  ref={iframeRef}
                  key={activeUrl}
                  src={activeUrl}
                  title={activeTitle}
                  onLoad={() => setIsLoading(false)}
                  className="w-full h-[70vh] min-h-[520px] border-0 bg-white"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-modals allow-downloads"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
