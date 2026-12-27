import React, { useState, useEffect } from 'react';
import { Plus, Edit3, Trash2 } from 'lucide-react';
import { JourneyItem } from '../types';
import { ConfirmModal } from './modals/ConfirmModal';
import { useLanguage } from '../context/ThemeContext';
import { getLocalizedJourney } from '../utils/translationHelper';

interface JourneySectionProps {
  journeys: JourneyItem[];
  isAdmin?: boolean;
  onAddJourney?: () => void;
  onEditJourney?: (item: JourneyItem) => void;
  onDeleteJourney?: (id: string) => Promise<void>;
}

export const JourneySection: React.FC<JourneySectionProps> = ({
  journeys,
  isAdmin = false,
  onAddJourney,
  onEditJourney,
  onDeleteJourney,
}) => {
  const { lang, t } = useLanguage();

  // Localized items list for rendering
  const localizedJourneys = journeys.map((j) => getLocalizedJourney(j, lang));

  const [selectedJourneyId, setSelectedJourneyId] = useState<string>(
    journeys[0]?.id || ''
  );
  const [journeyToDelete, setJourneyToDelete] = useState<JourneyItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync selected journey if list changes or selected is deleted
  useEffect(() => {
    if (journeys.length > 0) {
      const exists = journeys.some((j) => j.id === selectedJourneyId);
      if (!exists) {
        setSelectedJourneyId(journeys[0].id);
      }
    } else {
      setSelectedJourneyId('');
    }
  }, [journeys, selectedJourneyId]);

  const rawSelectedItem: JourneyItem | undefined =
    journeys.find((j) => j.id === selectedJourneyId) || journeys[0];

  const selectedItem: JourneyItem | undefined =
    localizedJourneys.find((j) => j.id === selectedJourneyId) || localizedJourneys[0];

  const handleConfirmDelete = async () => {
    if (!journeyToDelete || !onDeleteJourney) return;
    setIsDeleting(true);
    try {
      await onDeleteJourney(journeyToDelete.id);
      setJourneyToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section id="journey" className="relative py-20 sm:py-32 border-t border-[#141210]/10 bg-[#f7f5f0] scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Editorial Section Header */}
        <div className="mb-12 sm:mb-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-[#141312]/40" aria-hidden="true" />
                <p className="font-serif-editorial italic text-base sm:text-lg text-[#5c5953]">
                  Chronicle
                </p>
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-semibold text-[#141210] tracking-[-0.04em] leading-[1.03]">
                {t('journey.title', '대회 및 연구 여정')}
              </h2>
              <p className="text-[14px] sm:text-[15px] text-[#4a453e] font-sans max-w-[56ch] leading-relaxed">
                {t('journey.subtitle', '실패와 성공, 문제 해결을 통해 축적된 엔지니어링 기록입니다.')}
              </p>
            </div>

            {isAdmin && onAddJourney && (
              <button
                onClick={onAddJourney}
                id="add-journey-btn"
                className="px-4 py-2 text-xs font-sans font-medium flex items-center gap-1.5 bg-[#141210] text-[#faf9f6] hover:bg-[#2a2826] transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('journey.addBtn', '여정 추가')}</span>
              </button>
            )}
          </div>
        </div>

        {journeys.length === 0 ? (
          <div className="p-10 text-center border border-dashed border-[#141210]/20 text-sm text-[#766f64]">
            {t('journey.empty', '등록된 여정 기록이 없습니다.')}
          </div>
        ) : (
          <div className="space-y-14">
            {/* Clean Underline Timeline Selector */}
            <div className="flex items-center gap-6 sm:gap-10 overflow-x-auto no-scrollbar border-b border-[#141210]/10">
              {localizedJourneys.map((item, idx) => {
                const rawItem = journeys[idx] || item;
                const isSelected = selectedItem?.id === item.id;
                const itemYear = item.year || item.season || '';
                const itemTitle = item.competition || item.title || '';

                return (
                  <div key={item.id} className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedJourneyId(item.id)}
                      className={`pb-3.5 text-[13px] font-sans transition-colors cursor-pointer whitespace-nowrap border-b-[1.5px] -mb-px flex items-baseline gap-2.5 ${
                        isSelected
                          ? 'border-[#141312] text-[#141210] font-semibold'
                          : 'border-transparent text-[#766f64] hover:text-[#141210] font-normal'
                      }`}
                    >
                      <span
                        className={`font-serif-editorial italic text-lg tabular-nums ${
                          isSelected ? 'text-[#5c5953]' : 'text-[#8a867e]'
                        }`}
                      >
                        {String(item.step || idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[11px] opacity-65 tabular-nums">{itemYear}</span>
                      <span className="max-w-[160px] truncate">{itemTitle}</span>
                    </button>

                    {isAdmin && onDeleteJourney && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setJourneyToDelete(rawItem);
                        }}
                        className="p-1 ml-1 mb-3 text-[#766f64] hover:text-[#141210] transition-colors cursor-pointer"
                        title={t('journey.delete', '삭제')}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selected Journey Editorial Monograph Layout */}
            {selectedItem && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
                {/* Left Column: Title, Summary, Team, Metrics Ledger */}
                <div className="lg:col-span-5 space-y-8">
                  <div className="space-y-3">
                    <div className="text-[12px] font-mono text-[#5c5953] tabular-nums tracking-[0.12em] uppercase">
                      {selectedItem.year || selectedItem.season || ''} · Chapter{' '}
                      {String(selectedItem.step || 1).padStart(2, '0')}
                    </div>
                    <h3 className="text-2xl sm:text-4xl font-display font-semibold text-[#141210] leading-[1.1] tracking-[-0.03em]">
                      {selectedItem.competition || selectedItem.title || ''}
                    </h3>
                    <div className="text-[15px] font-serif-editorial italic text-[#4f4c47]">
                      {selectedItem.award || t('journey.inProgress', '대회 참가 / 진행')}
                    </div>
                  </div>

                  <p className="text-[14px] sm:text-[15px] font-sans text-[#4a453e] leading-[1.78] whitespace-pre-line">
                    {selectedItem.summary || selectedItem.description || ''}
                  </p>

                  <div className="pt-5 border-t border-[#141210]/10 flex items-center justify-between text-[13px]">
                    <span className="text-[#766f64] font-sans">{t('journey.team', '팀')}</span>
                    <span className="font-medium text-[#141210]">
                      {selectedItem.teamName || selectedItem.team || 'Team K.F.C.Code Chaser'}
                    </span>
                  </div>

                  {/* Metrics Hairline Ledger */}
                  <div className="space-y-3 pt-5 border-t border-[#141210]/10">
                    <div className="flex items-center justify-between text-[12px] text-[#766f64] font-sans">
                      <span>{t('journey.keyMetrics', '주요 성능 지표')}</span>
                      {isAdmin && onEditJourney && rawSelectedItem && (
                        <button
                          type="button"
                          onClick={() => onEditJourney(rawSelectedItem)}
                          className="hover:text-[#141210] flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{t('journey.edit', '수정')}</span>
                        </button>
                      )}
                    </div>

                    {selectedItem.metrics && selectedItem.metrics.length > 0 ? (
                      <div className="divide-y divide-[#141210]/[0.08] border-b border-[#141210]/[0.08]">
                        {selectedItem.metrics.map((metric, mIdx) => (
                          <div
                            key={mIdx}
                            className="py-3 flex items-baseline justify-between gap-4 text-[13px]"
                          >
                            <span className="text-[#4a453e]">{metric.label}</span>
                            <span className="font-mono font-semibold text-[#141210] tabular-nums shrink-0">
                              {metric.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-[#766f64]">
                        {t('journey.telemetryLogged', '기록 완료')}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Roles, Strengths, Improvements, Quote & Key Points */}
                <div className="lg:col-span-7 lg:border-l lg:border-[#141210]/10 lg:pl-14 space-y-9">
                  {isAdmin && onEditJourney && rawSelectedItem && (
                    <div className="flex justify-end">
                      <button
                        onClick={() => onEditJourney(rawSelectedItem)}
                        className="px-3 py-1.5 text-xs font-sans border border-[#141210]/20 text-[#141210] hover:border-[#141312]/50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> {t('journey.edit', '수정')}
                      </button>
                    </div>
                  )}

                  {/* Unboxed Roles */}
                  <div id="journey-roles-box" className="space-y-2">
                    <div className="text-[12px] font-sans text-[#766f64]">
                      {t('journey.roles', '담당 역할')}
                    </div>
                    <p className="text-[14px] font-sans text-[#141210] font-medium leading-relaxed">
                      {selectedItem.roles?.join(' · ')}
                    </p>
                  </div>

                  {/* Strengths */}
                  <div
                    id="journey-strengths-box"
                    className="pt-6 border-t border-[#141210]/10 space-y-2"
                  >
                    <h4 className="text-[13px] font-display font-semibold text-[#141210]">
                      {t('journey.strengths', '잘한 점 & 강점')}
                    </h4>
                    <p className="text-[14px] leading-[1.78] whitespace-pre-line text-[#4a453e]">
                      {selectedItem.strengths}
                    </p>
                  </div>

                  {/* Improvements */}
                  <div
                    id="journey-improvements-box"
                    className="pt-6 border-t border-[#141210]/10 space-y-2"
                  >
                    <h4 className="text-[13px] font-display font-semibold text-[#141210]">
                      {t('journey.improvements', '보완할 점 & 개선 사항')}
                    </h4>
                    <p className="text-[14px] leading-[1.78] whitespace-pre-line text-[#4a453e]">
                      {selectedItem.improvements}
                    </p>
                  </div>

                  {/* Editorial Serif Quote */}
                  {selectedItem.quote && (
                    <blockquote className="pt-7 border-t border-[#141312]/18">
                      <p className="font-serif-editorial italic text-2xl sm:text-[28px] text-[#141210] leading-relaxed">
                        “{selectedItem.quote}”
                      </p>
                    </blockquote>
                  )}

                  {/* Key Engineering Points */}
                  {selectedItem.detailedPoints && selectedItem.detailedPoints.length > 0 && (
                    <div className="pt-6 border-t border-[#141210]/10 space-y-3">
                      <div className="text-[12px] font-sans text-[#766f64]">
                        {t('journey.keyPoints', '주요 기술 및 문제 해결 과정')}
                      </div>
                      <ul className="space-y-2.5 text-[14px] text-[#141210] leading-relaxed">
                        {selectedItem.detailedPoints.map((pt, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <span className="font-serif-editorial italic text-[15px] text-[#5c5953] tabular-nums mt-0.5 shrink-0 w-5">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="text-[#4a453e]">{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!journeyToDelete}
        title={t('journey.delete', '여정 기록 삭제')}
        message={t('journey.deleteConfirm', '이 대회 여정 기록을 삭제하시겠습니까?')}
        itemName={
          journeyToDelete
            ? `${journeyToDelete.year || journeyToDelete.season || ''} ${
                journeyToDelete.competition || journeyToDelete.title || ''
              }`
            : ''
        }
        confirmText={
          isDeleting
            ? t('youtube.deleting', '삭제 중...')
            : t('journey.delete', '삭제')
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setJourneyToDelete(null)}
      />
    </section>
  );
};
