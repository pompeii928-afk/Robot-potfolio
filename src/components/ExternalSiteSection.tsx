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
      className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-zinc-200 scroll-mt-20"
    >
      {/* Minimal Header & Simple Site Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-zinc-200">
        <div className="space-y-3 min-w-0">
          <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
            {siteList.map((site) => {
              const isSelected = site.id === activeSite.id;
              return (
                <button
                  key={site.id}
                  onClick={() => setSelectedSiteId(site.id)}
                  className={`pb-1 text-base sm:text-xl font-sans tracking-tight transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                    isSelected
                      ? 'text-black font-bold border-black'
                      : 'text-zinc-400 hover:text-zinc-800 font-medium border-transparent'
                  }`}
                >
                  {site.title}
                </button>
              );
            })}
          </div>
          {activeDescription && (
            <p className="text-xs sm:text-sm text-zinc-600 font-sans truncate">
              {activeDescription}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {isAdmin && onAddSite && (
            <button
              onClick={onAddSite}
              id="admin-add-website-btn"
              className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-black text-white hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('admin.addWebsite', '웹사이트 추가')}</span>
            </button>
          )}

          {isAdmin && onEditSite && activeSite && (
            <button
              onClick={() => onEditSite(activeSite)}
              className="p-1.5 rounded-md border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100 cursor-pointer"
              title={t('journey.edit', '수정')}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          )}

          {isAdmin && onDeleteSite && activeSite && siteList.length > 1 && (
            <button
              onClick={() => onDeleteSite(activeSite.id)}
              className="p-1.5 rounded-md border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100 cursor-pointer"
              title={t('projects.delete', '삭제')}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {!isPreviewCard && (
            <button
              onClick={handleReload}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer"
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
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-black hover:bg-zinc-800 text-white transition-colors"
          >
            <span>{t('external.openNewTab', '새 탭에서 열기')}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Plain Monochrome Container */}
      <div className="mt-5 w-full border border-zinc-200 bg-white rounded-md overflow-hidden">
        {isPreviewCard ? (
          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group w-full flex flex-col sm:flex-row items-center justify-between gap-6 p-8 sm:p-12 bg-zinc-50 hover:bg-zinc-100 transition-colors"
          >
            <div className="flex items-center gap-5 min-w-0">
              {activeSite.previewImage && (
                <img
                  src={activeSite.previewImage}
                  alt={activeTitle}
                  className="w-16 h-16 sm:w-20 sm:h-20 object-contain grayscale shrink-0 border border-zinc-200 bg-white p-2 rounded-md"
                />
              )}
              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-bold text-black font-sans truncate">
                  {activeTitle}
                </h3>
                {activeDescription && (
                  <p className="text-xs sm:text-sm text-zinc-600 mt-1 line-clamp-2">
                    {activeDescription}
                  </p>
                )}
                <p className="text-xs font-mono text-zinc-500 mt-1.5 truncate">{activeUrl}</p>
              </div>
            </div>

            <span className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-black bg-white text-black group-hover:bg-black group-hover:text-white text-xs font-semibold transition-colors">
              <span>{t('external.previewHint', '새 탭에서 사이트 열기')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </a>
        ) : (
          <div className="relative w-full">
            {isLoading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white text-xs font-mono text-zinc-600">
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
    </section>
  );
};
