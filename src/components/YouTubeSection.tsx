import React, { useState } from 'react';
import {
  Youtube,
  Play,
  ExternalLink,
  Plus,
  Edit3,
  Trash2,
  Tv,
  Share2,
  X,
  Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { YouTubeVideoItem } from '../types';
import { DEFAULT_CHANNEL_INFO } from '../data/portfolioData';
import { useLanguage } from '../context/ThemeContext';
import { ConfirmModal } from './modals/ConfirmModal';
import { extractVideoId, getYouTubeThumbnail, handleThumbnailError } from '../utils/youtubeHelper';
import { getLocalizedYouTubeVideo, getLocalizedChannelInfo } from '../utils/translationHelper';
import { ModalBackdrop } from './modals/ModalBackdrop';

interface YouTubeSectionProps {
  videos: YouTubeVideoItem[];
  isAdmin?: boolean;
  onAddVideo?: () => void;
  onEditVideo?: (video: YouTubeVideoItem) => void;
  onDeleteVideo?: (id: string) => Promise<void>;
}

export const YouTubeSection: React.FC<YouTubeSectionProps> = ({
  videos,
  isAdmin = false,
  onAddVideo,
  onEditVideo,
  onDeleteVideo,
}) => {
  const { lang, t } = useLanguage();

  const localizedVideos = videos.map((v) => getLocalizedYouTubeVideo(v, lang));

  const [activePlayingVideo, setActivePlayingVideo] = useState<YouTubeVideoItem | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('ALL');
  const [deleteTarget, setDeleteTarget] = useState<YouTubeVideoItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const rawChannelInfo = DEFAULT_CHANNEL_INFO;
  const channelInfo = getLocalizedChannelInfo(rawChannelInfo, lang);

  const standardCategories = ['ALL', 'Competition', 'Algorithm', 'Hardware'];
  const videoCategories = Array.from(new Set(videos.map((v) => v.category).filter(Boolean))) as string[];
  const allCategoryKeys = Array.from(new Set(['ALL', ...standardCategories.slice(1), ...videoCategories]));

  const filteredVideos = localizedVideos.filter((v, idx) => {
    if (activeFilter === 'ALL') return true;
    const rawCat = videos[idx]?.category || v.category;
    return rawCat?.toLowerCase() === activeFilter.toLowerCase();
  });

  const handleShareChannel = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(channelInfo.channelUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteVideo) return;
    setIsDeleting(true);
    try {
      await onDeleteVideo(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  const channelBio = channelInfo.description;
  const channelTopics = channelInfo.topics;

  const getCategoryLabel = (catKey: string) => {
    if (catKey === 'ALL') return t('youtube.catAll', '전체 영상');
    const lower = catKey.toLowerCase();
    if (lower === 'competition') return t('youtube.catCompetition', '대회 및 실전 경기');
    if (lower === 'algorithm') return t('youtube.catAlgorithm', '알고리즘 및 제어');
    if (lower === 'hardware') return t('youtube.catHardware', '하드웨어 및 기구');
    if (lower === 'fieldtest' || lower === 'field test') return t('youtube.catFieldTest', '필드 테스트');
    return catKey;
  };

  return (
    <section id="youtube-section" className="relative py-20 sm:py-32 border-t border-[#141210]/10 bg-[#f7f5f0] scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Editorial Section Header */}
        <div className="mb-12 sm:mb-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-[#9b7d4c]" aria-hidden="true" />
                <p className="font-serif-editorial italic text-base sm:text-lg text-[#9b7d4c]">
                  Film &amp; Field Tests
                </p>
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-semibold text-[#141210] tracking-[-0.04em] leading-[1.03]">
                {t('youtube.title', '공식 유튜브 채널 및 실전 주행')}
              </h2>
              <p className="text-[14px] sm:text-[15px] text-[#4a453e] font-sans max-w-[56ch] leading-relaxed">
                {t('youtube.subtitle', 'World Robot Olympiad (WRO) 및 자율주행 주행 테스트, PID 제어 튜닝, 하드웨어 빌드 메이킹 영상 아카이브입니다.')}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0 self-start sm:self-auto">
              {isAdmin && onAddVideo && (
                <button
                  onClick={onAddVideo}
                  id="add-youtube-btn"
                  className="px-4 py-2 text-xs font-sans font-medium flex items-center gap-1.5 bg-[#141210] text-[#faf9f6] hover:bg-[#9b7d4c] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('youtube.addBtn', '영상 추가')}</span>
                </button>
              )}

              <a
                href={channelInfo.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 text-xs font-sans font-medium flex items-center gap-1.5 border border-[#141210]/20 bg-[#fdfcfa] hover:border-[#9b7d4c] hover:text-[#7a6035] text-[#141210] transition-colors whitespace-nowrap"
              >
                <Youtube className="w-3.5 h-3.5 text-[#9b7d4c]" />
                <span>{t('youtube.visitChannel', '채널 방문')}</span>
                <ExternalLink className="w-3 h-3 opacity-60" />
              </a>
            </div>
          </div>
        </div>

        {/* Quiet Channel Colophon Line */}
        <div className="mb-10 py-5 border-y border-[#141210]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 overflow-hidden bg-[#141210] ring-1 ring-[#9b7d4c]/35 flex items-center justify-center shrink-0">
              <img
                src="/favicon.svg?v=9"
                alt={channelInfo.channelName || 'YouTube Channel'}
                className="w-full h-full object-cover grayscale contrast-125"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-display font-semibold text-[#141210] flex items-baseline gap-2.5 flex-wrap">
                <span>{channelInfo.channelName}</span>
                <span className="text-[12px] font-mono text-[#9b7d4c]">{channelInfo.handle}</span>
              </div>
              <p className="text-[12px] text-[#766f64] line-clamp-1 mt-0.5">
                {channelBio}
              </p>
            </div>
          </div>

          <button
            onClick={handleShareChannel}
            className="text-[12px] font-sans font-medium text-[#4a453e] hover:text-[#141210] flex items-center gap-1.5 cursor-pointer self-end sm:self-auto shrink-0 transition-colors"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-[#9b7d4c]" /> : <Share2 className="w-3.5 h-3.5 opacity-60" />}
            <span>{copiedLink ? t('youtube.copied', '복사됨!') : t('youtube.share', '공유')}</span>
          </button>
        </div>

        {/* Underline Category Filters */}
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-[#141210]/10 mb-12">
          {allCategoryKeys.map((catKey) => {
            const isSelected = activeFilter.toLowerCase() === catKey.toLowerCase();
            return (
              <button
                key={catKey}
                onClick={() => setActiveFilter(catKey)}
                className={`pb-3 text-[13px] font-sans transition-colors cursor-pointer whitespace-nowrap border-b-[1.5px] -mb-px ${
                  isSelected
                    ? 'border-[#9b7d4c] text-[#141210] font-semibold'
                    : 'border-transparent text-[#766f64] hover:text-[#141210] font-normal'
                }`}
              >
                {getCategoryLabel(catKey)}
              </button>
            );
          })}
        </div>

        {/* Videos Gallery Grid */}
        {filteredVideos.length === 0 ? (
          <div className="p-10 text-center border border-dashed border-[#141210]/20 text-sm text-[#766f64]">
            {t('youtube.noVideos', '해당 카테고리에 영상이 없습니다.')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-9 gap-y-14">
            {filteredVideos.map((video) => {
              const videoId = video.videoId || extractVideoId(video.youtubeUrl);
              const thumbUrl = getYouTubeThumbnail(video);

              return (
                <article
                  key={video.id}
                  className="group relative flex flex-col justify-between"
                >
                  {isAdmin && (
                    <div className="absolute top-4 right-4 flex items-center gap-1 z-20">
                      {onEditVideo && (
                        <button
                          onClick={() => onEditVideo(video)}
                          className="p-1.5 text-xs bg-white/95 hover:bg-white text-[#141210] border border-[#141210]/15 cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      )}
                      {onDeleteVideo && (
                        <button
                          onClick={() => setDeleteTarget(video)}
                          className="p-1.5 text-xs bg-white/95 hover:bg-[#141210] hover:text-white text-[#4a453e] border border-[#141210]/15 cursor-pointer transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  <div>
                    {/* Museum-Mat Video Thumbnail Frame */}
                    <div className="museum-mat">
                      <div
                        onClick={() => setActivePlayingVideo(video)}
                        className="relative aspect-video w-full bg-[#141210] overflow-hidden cursor-pointer group/thumb"
                      >
                        <img
                          src={thumbUrl}
                          alt={video.title}
                          className="w-full h-full object-cover object-center group-hover/thumb:scale-[1.03] transition-transform duration-700 ease-out"
                          referrerPolicy="no-referrer"
                          onError={(e) => handleThumbnailError(e, videoId || undefined)}
                        />

                        <div className="absolute inset-0 bg-gradient-to-t from-[#11100e]/55 via-[#11100e]/10 to-transparent group-hover/thumb:from-[#11100e]/65 transition-colors flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-[#faf9f6]/92 text-[#141210] ring-1 ring-[#c8ad7c]/60 group-hover/thumb:bg-[#c8ad7c] group-hover/thumb:text-[#11100e] flex items-center justify-center group-hover/thumb:scale-105 transition-all duration-300 shadow-[0_12px_28px_rgba(17,16,14,0.3)]">
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Clean Unboxed Metadata & Title */}
                    <div className="pt-5 space-y-2">
                      <div className="text-[11px] font-mono text-[#9b7d4c] tabular-nums tracking-wide">
                        {video.category ? getCategoryLabel(video.category) : 'Film'}
                        {video.duration ? ` · ${video.duration}` : ''}
                      </div>

                      <h4
                        onClick={() => setActivePlayingVideo(video)}
                        className="text-base sm:text-[17px] font-display font-semibold text-[#141210] group-hover:text-[#7a6035] transition-colors line-clamp-2 cursor-pointer leading-snug tracking-[-0.02em]"
                      >
                        {video.title}
                      </h4>

                      {video.description && (
                        <p className="text-[13px] font-sans text-[#766f64] line-clamp-2 leading-relaxed">
                          {video.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Bottom Hairline Action */}
                  <div className="mt-4 pt-3 border-t border-[#141210]/[0.08] flex items-center justify-between text-[12px] font-sans">
                    <button
                      onClick={() => setActivePlayingVideo(video)}
                      className="text-[#141210] font-medium hover:text-[#9b7d4c] editorial-link pb-0.5 cursor-pointer transition-colors"
                    >
                      {t('youtube.watchVideo', '영상 재생')}
                    </button>

                    {video.youtubeUrl && (
                      <a
                        href={video.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-[#766f64] hover:text-[#141210] transition-colors"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span>YouTube</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Video Modal Player (Centered Portal) */}
      <ModalBackdrop
        isOpen={!!activePlayingVideo}
        onClose={() => setActivePlayingVideo(null)}
        maxWidthClass="max-w-3xl"
        zIndexClass="z-[9999]"
      >
        {activePlayingVideo && (
          <>
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#e3e2de] bg-[#f7f6f3]">
              <div className="flex items-center gap-2 text-xs font-sans font-bold text-[#37352f] truncate pr-4">
                <Youtube className="w-4 h-4 text-black shrink-0" />
                <span className="truncate">{activePlayingVideo.title}</span>
              </div>
              <button
                onClick={() => setActivePlayingVideo(null)}
                className="p-1 rounded text-zinc-700 hover:text-[#37352f] hover:bg-[#efefed] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-black">
              {extractVideoId(activePlayingVideo.youtubeUrl) ? (
                <iframe
                  src={`https://www.youtube.com/embed/${extractVideoId(
                    activePlayingVideo.youtubeUrl
                  )}?autoplay=1&rel=0`}
                  title={activePlayingVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white text-xs font-mono">
                  Unable to load video stream
                </div>
              )}
            </div>

            {activePlayingVideo.description && (
              <div className="p-4 text-xs font-sans text-[#5a5854] bg-[#fdfdfd] border-t border-[#e3e2de] max-h-36 overflow-y-auto">
                {activePlayingVideo.description}
              </div>
            )}
          </>
        )}
      </ModalBackdrop>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t('youtube.delete', '영상 삭제')}
        message={t('youtube.deleteConfirm', '정말로 이 유튜브 영상 항목을 삭제하시겠습니까?')}
        itemName={deleteTarget?.title}
        confirmText={isDeleting ? t('youtube.deleting', '삭제 중...') : t('youtube.delete', '삭제')}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
};
