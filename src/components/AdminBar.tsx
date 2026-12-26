import React from 'react';
import { ShieldCheck, LogOut, Eye, Plus, Settings, Download } from 'lucide-react';
import { useAuth, ADMIN_USERNAME } from '../firebase/AuthContext';
import { useToast } from './Toast';
import { useLanguage } from '../context/ThemeContext';

interface AdminBarProps {
  onViewPublic?: () => void;
  onOpenUsersView?: () => void;
  onAddWebsite?: () => void;
  onOpenWebsites?: () => void;
  onOpenPromoExport?: () => void;
}

export const AdminBar: React.FC<AdminBarProps> = ({
  onViewPublic,
  onOpenUsersView,
  onAddWebsite,
  onOpenPromoExport,
}) => {
  const { adminUser, currentUser, userProfile, logout } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const handleLogout = async () => {
    await logout();
    showToast(t('admin.logoutSuccess', '로그아웃되었습니다.'), 'info');
    if (onViewPublic) onViewPublic();
  };

  const displayName =
    currentUser?.displayName || userProfile?.displayName || adminUser?.username || ADMIN_USERNAME;

  return (
    <div className="w-full px-4 sm:px-8 py-2 text-xs font-sans bg-zinc-50 border-b border-zinc-200 text-zinc-800">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold text-xs">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t('admin.modeActive', '관리자 모드')}</span>
          <span className="font-mono text-[11px] text-emerald-700">({displayName})</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenPromoExport && (
            <button
              onClick={onOpenPromoExport}
              id="admin-open-promo-export-btn"
              className="px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-black text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export EN Video</span>
            </button>
          )}

          {onAddWebsite && (
            <button
              onClick={onAddWebsite}
              id="admin-add-website-quick-btn"
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('admin.addWebsite', '새 웹사이트 추가')}</span>
            </button>
          )}

          {onOpenUsersView && (
            <button
              onClick={onOpenUsersView}
              id="admin-open-users-btn"
              className="px-2.5 py-1.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-800 font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-zinc-600" />
              <span>{t('admin.managePanel', '관리 패널')}</span>
            </button>
          )}

          {onViewPublic && (
            <button
              onClick={onViewPublic}
              className="px-2.5 py-1.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-700 hover:text-zinc-950 font-medium text-xs transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t('admin.exit', '공개 화면')}</span>
            </button>
          )}

          <button
            onClick={handleLogout}
            id="admin-logout-btn"
            className="px-2.5 py-1.5 rounded-md bg-white hover:bg-rose-50 border border-zinc-300 hover:border-rose-200 text-zinc-700 hover:text-rose-600 font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('admin.logout', '로그아웃')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
