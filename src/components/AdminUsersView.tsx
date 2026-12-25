import React, { useState, useEffect } from 'react';
import {
  Clock,
  Search,
  Laptop,
  Trash2,
  AlertTriangle,
  Loader2,
  Globe,
  Plus,
  ExternalLink,
  Edit2,
  Store,
  Settings,
} from 'lucide-react';
import { LoginLog, ExternalSiteItem } from '../types';
import {
  subscribeLoginLogs,
  deleteLoginLog,
  clearAllLoginLogs,
} from '../firebase/firestoreService';
import { useLanguage } from '../context/ThemeContext';
import { useToast } from './Toast';

interface AdminUsersViewProps {
  onClose?: () => void;
  websites?: ExternalSiteItem[];
  onAddWebsite?: () => void;
  onEditWebsite?: (site: ExternalSiteItem) => void;
  onDeleteWebsite?: (id: string) => void;
}

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  onClose,
  websites = [],
  onAddWebsite,
  onEditWebsite,
  onDeleteWebsite,
}) => {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'websites' | 'logs'>('websites');
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsubLogs = subscribeLoginLogs(
      (logList) => {
        setLogs(logList);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to load login logs:', err);
        setLoading(false);
      }
    );
    return () => unsubLogs();
  }, []);

  const formatDate = (isoString?: string) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      const locale =
        lang === 'ko'
          ? 'ko-KR'
          : lang === 'ja'
          ? 'ja-JP'
          : lang === 'zh'
          ? 'zh-CN'
          : lang === 'es'
          ? 'es-ES'
          : lang === 'de'
          ? 'de-DE'
          : lang === 'fr'
          ? 'fr-FR'
          : 'en-US';
      return d.toLocaleString(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const handleDeleteLog = async (logId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteLoginLog(logId);
      showToast(t('admin.logDeleted', '삭제되었습니다.'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('admin.deleteError', '삭제 중 오류가 발생했습니다.'), 'error');
    }
  };

  const handleClearAllLogs = async () => {
    setIsDeleting(true);
    try {
      await clearAllLoginLogs();
      setConfirmClearAll(false);
      showToast(t('admin.logDeleted', '삭제되었습니다.'), 'success');
    } catch (err) {
      console.error(err);
      showToast(t('admin.deleteError', '삭제 중 오류가 발생했습니다.'), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    const term = searchTerm.toLowerCase();
    return (
      l.email.toLowerCase().includes(term) ||
      (l.displayName && l.displayName.toLowerCase().includes(term))
    );
  });

  const filteredWebsites = websites.filter((w) => {
    const term = searchTerm.toLowerCase();
    return (
      w.title.toLowerCase().includes(term) ||
      w.url.toLowerCase().includes(term) ||
      (w.description && w.description.toLowerCase().includes(term)) ||
      (w.category && w.category.toLowerCase().includes(term))
    );
  });

  return (
    <div className="w-full bg-zinc-50 border border-zinc-200 rounded-xl shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="px-5 sm:px-6 py-4 bg-white border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-800">
            <Settings className="w-4 h-4" />
          </div>
          <h2 className="text-sm sm:text-base font-sans font-bold text-zinc-900">
            {t('admin.managePanel', '관리 패널')}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'logs' && logs.length > 0 && (
            <button
              onClick={() => setConfirmClearAll(true)}
              className="px-3 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>{t('admin.clearAll', '전체 삭제')}</span>
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-300 text-xs font-medium text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer"
            >
              {t('modal.close', '닫기')}
            </button>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmClearAll && (
        <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-sans font-bold text-sm text-zinc-900">
                {t('admin.clearAll', '전체 삭제')}
              </h3>
            </div>
            <p className="text-xs text-zinc-700 leading-relaxed">
              {t('admin.clearLogsConfirm', '모든 관리자 로그인 기록을 삭제하시겠습니까?')}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
              <button
                onClick={() => setConfirmClearAll(false)}
                disabled={isDeleting}
                className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50 text-xs text-zinc-800 hover:bg-zinc-100 cursor-pointer"
              >
                {t('common.cancel', '취소')}
              </button>
              <button
                onClick={handleClearAllLogs}
                disabled={isDeleting}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{t('admin.clearAll', '전체 삭제')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="p-4 bg-white border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200">
          <button
            onClick={() => setActiveTab('websites')}
            id="admin-tab-websites-btn"
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'websites'
                ? 'bg-white text-zinc-950 font-semibold shadow-2xs border border-zinc-200'
                : 'text-zinc-700 hover:text-zinc-950'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-blue-600" />
            <span>
              {t('admin.tabWebsites', '외부 웹사이트')} ({websites.length})
            </span>
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'logs'
                ? 'bg-white text-zinc-950 font-semibold shadow-2xs border border-zinc-200'
                : 'text-zinc-700 hover:text-zinc-950'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-zinc-700" />
            <span>
              {t('admin.tabLogs', '접속 로그')} ({logs.length})
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end flex-wrap">
          {activeTab === 'websites' && onAddWebsite && (
            <button
              onClick={onAddWebsite}
              id="admin-users-view-add-site-btn"
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('admin.addWebsite', '새 웹사이트 추가')}</span>
            </button>
          )}
          <div className="relative w-40 sm:w-56">
            <Search className="w-3.5 h-3.5 text-zinc-600 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('admin.searchPlaceholder', '검색...')}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-zinc-300 focus:border-zinc-900 rounded-md text-xs text-zinc-900 placeholder-zinc-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-6 min-h-[260px]">
        {loading && activeTab === 'logs' ? (
          <div className="py-12 text-center text-zinc-600 flex items-center justify-center gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t('common.loading', '불러오는 중...')}</span>
          </div>
        ) : activeTab === 'websites' ? (
          filteredWebsites.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-lg border border-zinc-200 p-8 space-y-3">
              <Globe className="w-8 h-8 text-zinc-500 mx-auto" />
              <p className="text-xs font-medium text-zinc-700">
                {t('admin.noWebsites', '등록된 웹사이트가 없습니다.')}
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-zinc-200 divide-y divide-zinc-200 overflow-hidden">
              {filteredWebsites.map((site) => (
                <div
                  key={site.id}
                  className="p-4 hover:bg-zinc-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Store className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="font-bold text-sm text-zinc-900 truncate">{site.title}</div>
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono text-blue-600 hover:underline flex items-center gap-1 truncate max-w-md"
                      >
                        <span className="truncate">{site.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                      {site.description && (
                        <p className="text-xs text-zinc-700 line-clamp-2">{site.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {onEditWebsite && (
                      <button
                        onClick={() => onEditWebsite(site)}
                        className="px-2.5 py-1.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-300 text-xs font-medium text-zinc-800 flex items-center gap-1 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>{t('youtube.edit', '수정')}</span>
                      </button>
                    )}
                    {onDeleteWebsite && (
                      <button
                        onClick={() => onDeleteWebsite(site.id)}
                        className="p-1.5 rounded-md text-zinc-700 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : filteredLogs.length === 0 ? (
          <div className="py-12 text-center bg-white rounded-lg border border-zinc-200 p-8">
            <p className="text-xs font-medium text-zinc-700">
              {t('admin.noLogs', '기록이 없습니다.')}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-zinc-200 divide-y divide-zinc-200 overflow-hidden">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 hover:bg-zinc-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center font-bold text-zinc-800 text-xs shrink-0">
                    {(log.displayName || log.email || 'A')[0].toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-zinc-900">
                        {log.displayName || 'Admin'}
                      </span>
                      <span className="font-mono text-xs text-zinc-600">({log.email})</span>
                    </div>
                    <div className="text-[11px] text-zinc-600 flex items-center gap-1 font-mono mt-0.5">
                      <Laptop className="w-3 h-3" />
                      <span>{log.platform || 'Web Client'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono font-medium text-zinc-700">
                    {formatDate(log.timestamp)}
                  </span>
                  <button
                    onClick={(e) => handleDeleteLog(log.id, e)}
                    className="p-1.5 rounded-md text-zinc-700 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
