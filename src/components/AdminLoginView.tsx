import React, { useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
  KeyRound,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth, ADMIN_USERNAME } from '../firebase/AuthContext';
import { useLanguage } from '../context/ThemeContext';

interface AdminLoginViewProps {
  onBackToPublic: () => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({ onBackToPublic }) => {
  const { t } = useLanguage();
  const { loginWithAdminMaster, loginError, clearLoginError } = useAuth();

  const [masterUsername, setMasterUsername] = useState(ADMIN_USERNAME);
  const [masterPassword, setMasterPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleMasterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterUsername.trim() || !masterPassword) return;

    setIsSubmitting(true);
    if (loginError) clearLoginError();

    try {
      await loginWithAdminMaster(masterUsername.trim(), masterPassword);
    } catch {
      // Error is handled by AuthContext
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-md mb-4">
        <button
          onClick={onBackToPublic}
          className="px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('admin.backToMain', '메인으로 돌아가기')}</span>
        </button>
      </div>

      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-zinc-950 tracking-tight">
              {t('admin.login', '관리자 로그인')}
            </h1>
            <p className="text-xs text-zinc-600">K.F.C. Code Chaser</p>
          </div>
        </div>

        {loginError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{loginError}</span>
          </div>
        )}

        <form onSubmit={handleMasterSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-zinc-600" />
              <span>{t('admin.idLabel', '아이디')}</span>
            </label>
            <input
              type="text"
              required
              value={masterUsername}
              onChange={(e) => setMasterUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 focus:border-zinc-900 rounded-xl text-sm text-zinc-900 outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-zinc-600" />
              <span>{t('admin.pwLabel', '비밀번호')}</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={masterPassword}
                onChange={(e) => setMasterPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-zinc-300 focus:border-zinc-900 rounded-xl text-sm text-zinc-900 placeholder-zinc-400 outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-900 p-1 cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !masterUsername.trim() || !masterPassword}
            className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-black text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{t('admin.login', '관리자 로그인')}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
