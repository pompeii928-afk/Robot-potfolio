import React, { useState } from 'react';
import { Plus, Edit3, Trash2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { AwardItem } from '../types';
import { ConfirmModal } from './modals/ConfirmModal';
import { useLanguage } from '../context/ThemeContext';
import { getLocalizedAward } from '../utils/translationHelper';

interface AwardsSectionProps {
  awards: AwardItem[];
  isAdmin?: boolean;
  onAddAward?: () => void;
  onEditAward?: (award: AwardItem) => void;
  onDeleteAward?: (id: string) => Promise<void>;
  onSelectAward?: (award: AwardItem) => void;
}

export const AwardsSection: React.FC<AwardsSectionProps> = ({
  awards,
  isAdmin = false,
  onAddAward,
  onEditAward,
  onDeleteAward,
  onSelectAward,
}) => {
  const { lang, t } = useLanguage();

  const localizedAwards = awards.map((a) => getLocalizedAward(a, lang));

  const [, setSelectedAward] = useState<AwardItem | null>(null);
  const [awardToDelete, setAwardToDelete] = useState<AwardItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const rawMainAward = awards.find((a) => a.highlight) || awards[0];
  const mainAward = localizedAwards.find((a) => a.highlight) || localizedAwards[0];
  const otherAwards = localizedAwards.filter((a) => a.id !== mainAward?.id);

  const handleTriggerCelebration = (e: React.MouseEvent, award: AwardItem) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    confetti({
      particleCount: 55,
      spread: 55,
      origin: { x, y },
      colors: ['#141210', '#9b7d4c', '#c8ad7c', '#f7f5f0'],
      disableForReducedMotion: true,
    });

    setSelectedAward(award);
    if (onSelectAward) {
      onSelectAward(award);
    }
  };

  const handleConfirmDelete = async () => {
    if (!awardToDelete || !onDeleteAward) return;
    setIsDeleting(true);
    try {
      await onDeleteAward(awardToDelete.id);
      setAwardToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section id="awards" className="relative py-20 sm:py-32 border-t border-[#141210]/10 bg-[#fdfcfa] scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Editorial Section Header */}
        <div className="mb-12 sm:mb-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-[#9b7d4c]" aria-hidden="true" />
                <p className="font-serif-editorial italic text-base sm:text-lg text-[#9b7d4c]">
                  Honors &amp; Distinctions
                </p>
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-semibold text-[#141210] tracking-[-0.04em] leading-[1.03]">
                {t('awards.title', '수상 및 성과 내역')}
              </h2>
              <p className="text-[14px] sm:text-[15px] text-[#4a453e] font-sans max-w-[56ch] leading-relaxed">
                {t('awards.subtitle', '국내외 로봇 경진대회 및 자율주행 챌린지 수상 기록입니다.')}
              </p>
            </div>

            {isAdmin && onAddAward && (
              <button
                onClick={onAddAward}
                id="add-award-btn"
                className="px-4 py-2 text-xs font-sans font-medium flex items-center gap-1.5 bg-[#141210] text-[#faf9f6] hover:bg-[#9b7d4c] transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('awards.addBtn', '수상 내역 추가')}</span>
              </button>
            )}
          </div>
        </div>

        {awards.length === 0 ? (
          <div className="p-10 text-center border border-dashed border-[#141210]/20 text-sm text-[#766f64]">
            {t('awards.empty', '등록된 수상 내역이 없습니다.')}
          </div>
        ) : (
          <div className="space-y-14">
            {/* Main Highlight Award — Velvet Obsidian Museum Plaque */}
            {mainAward && (
              <div className="relative obsidian-surface text-[#f6f4ef] p-8 sm:p-12 lg:p-16 overflow-hidden shadow-[0_32px_70px_-32px_rgba(17,16,14,0.45)]">
                {/* Whisper-thin brushed brass top accent rule */}
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#c8ad7c]/55" aria-hidden="true" />

                {isAdmin && rawMainAward && (
                  <div className="absolute top-6 right-6 flex items-center gap-1.5 z-10">
                    {onEditAward && (
                      <button
                        onClick={() => onEditAward(rawMainAward)}
                        className="px-2.5 py-1 text-xs font-sans bg-white/10 hover:bg-white/20 text-[#f6f4ef] border border-[#c8ad7c]/30 flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> {t('journey.edit', '수정')}
                      </button>
                    )}
                    {onDeleteAward && (
                      <button
                        onClick={() => setAwardToDelete(rawMainAward)}
                        className="p-1.5 text-xs bg-white/10 hover:bg-white/20 text-[#e8e3d9] border border-[#c8ad7c]/30 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-9 border-b border-[#c8ad7c]/20">
                  <div className="space-y-3.5 max-w-3xl">
                    <div className="text-[12px] font-mono text-[#c8ad7c] tabular-nums tracking-[0.12em] uppercase">
                      {mainAward.date}
                      {mainAward.rank ? ` · ${mainAward.rank}` : ''}
                      {mainAward.score ? ` · ${mainAward.score}` : ''}
                    </div>
                    <h3 className="text-3xl sm:text-5xl font-serif-editorial italic font-medium text-[#f6f4ef] leading-[1.08]">
                      {mainAward.title}
                    </h3>
                    <p className="text-sm sm:text-base font-display text-[#c8ad7c]/90 tracking-[-0.01em]">
                      {mainAward.competition}
                    </p>
                  </div>

                  <button
                    onClick={(e) => handleTriggerCelebration(e, mainAward)}
                    className="px-6 py-2.5 text-[12px] font-sans font-medium tracking-[0.02em] bg-[#f6f4ef] text-[#141210] hover:bg-[#c8ad7c] hover:text-[#11100e] transition-colors duration-300 cursor-pointer shrink-0 self-start lg:self-auto whitespace-nowrap"
                  >
                    {t('awards.celebrate', '축하하기')}
                  </button>
                </div>

                {mainAward.description && (
                  <p className="pt-8 text-[14px] sm:text-[15px] font-sans text-[#d4cec3] leading-[1.8] max-w-[65ch] whitespace-pre-line">
                    {mainAward.description}
                  </p>
                )}
              </div>
            )}

            {/* Other Awards — Hairline-Ruled Editorial Ledger */}
            {otherAwards.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
                {otherAwards.map((award, idx) => {
                  const rawAward = awards.filter((a) => a.id !== rawMainAward?.id)[idx] || award;
                  return (
                    <div
                      key={award.id}
                      onClick={(e) => handleTriggerCelebration(e, award)}
                      className="relative pt-6 border-t border-[#141210]/15 hover:border-[#9b7d4c] transition-colors duration-300 cursor-pointer flex flex-col justify-between group"
                    >
                      {isAdmin && (
                        <div className="absolute top-5 right-0 flex items-center gap-1 z-10">
                          {onEditAward && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditAward(rawAward);
                              }}
                              className="p-1 text-[#766f64] hover:text-[#141210] cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeleteAward && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setAwardToDelete(rawAward);
                              }}
                              className="p-1 text-[#766f64] hover:text-[#141210] cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                      <div className="space-y-2.5">
                        <div className="text-[12px] font-mono text-[#9b7d4c] tabular-nums pr-12 tracking-wide">
                          {award.date}
                          {award.rank ? ` · ${award.rank}` : ''}
                        </div>

                        <h4 className="text-xl font-display font-semibold tracking-[-0.025em] text-[#141210] group-hover:text-[#7a6035] transition-colors leading-snug">
                          {award.title}
                        </h4>

                        <p className="text-[13px] font-sans text-[#4a453e]">
                          {award.competition}
                        </p>
                      </div>

                      {award.description && (
                        <p className="mt-4 text-[13px] font-sans text-[#766f64] leading-[1.68] line-clamp-3 whitespace-pre-line">
                          {award.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!awardToDelete}
        title={t('awards.delete', '수상 내역 삭제')}
        message={t('awards.deleteConfirm', '이 수상 내역을 삭제하시겠습니까?')}
        itemName={awardToDelete ? `${awardToDelete.competition} - ${awardToDelete.title}` : ''}
        confirmText={
          isDeleting
            ? t('youtube.deleting', '삭제 중...')
            : t('awards.delete', '삭제')
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setAwardToDelete(null)}
      />
    </section>
  );
};
