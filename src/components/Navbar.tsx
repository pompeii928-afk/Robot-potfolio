import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Menu,
  X,
  Mail,
  Globe,
  LayoutGrid,
  Bot,
  BookOpen,
  TrendingUp,
  Trophy,
  Cpu,
  FolderGit2,
  Youtube,
  ChevronDown,
  Check,
  LogOut,
  ShieldCheck,
  Settings,
} from 'lucide-react';
import { useLanguage, SUPPORTED_LANGUAGES } from '../context/ThemeContext';
import { useAuth } from '../firebase/AuthContext';
import { openGmailCompose } from '../utils/contactHelper';

export interface CategoryCounts {
  reviews?: number;
  journeys?: number;
  awards?: number;
  skills?: number;
  projects?: number;
  videos?: number;
  websites?: number;
}

interface NavbarProps {
  activeSection: string;
  onNavigate: (sectionId: string) => void;
  counts?: CategoryCounts;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onOpenUsersView?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  isAdmin = false,
  onOpenAdmin,
  onOpenUsersView,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { lang, setLanguage, t } = useLanguage();
  const { logout, adminUser } = useAuth();
  const desktopNavRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const scrollCategoryIntoView = () => {
      [desktopNavRef.current, mobileNavRef.current].forEach((container) => {
        if (!container) return;
        const activeBtn = container.querySelector<HTMLElement>(`[data-category-id="${activeSection}"]`);
        if (activeBtn) {
          const btnRect = activeBtn.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();
          const scrollTarget =
            container.scrollLeft +
            (btnRect.left - containerRect.left) -
            containerRect.width / 2 +
            btnRect.width / 2;
          container.scrollTo({ left: Math.max(0, scrollTarget), behavior: 'smooth' });
        }
      });
    };
    const timeoutId = setTimeout(scrollCategoryIntoView, 60);
    return () => clearTimeout(timeoutId);
  }, [activeSection]);

  const categories = [
    { id: 'all', key: 'nav.overview', fallback: '전체 보기', icon: LayoutGrid },
    { id: 'about', key: 'nav.about', fallback: '소개', icon: Bot },
    { id: 'experience', key: 'nav.experience', fallback: '로봇 시스템', icon: FolderGit2 },
    { id: 'journey', key: 'nav.journey', fallback: '대회 여정', icon: TrendingUp },
    { id: 'awards', key: 'nav.awards', fallback: '수상 내역', icon: Trophy },
    { id: 'skills', key: 'nav.skills', fallback: '핵심 역량', icon: Cpu },
    { id: 'youtube', key: 'nav.youtube', fallback: '유튜브', icon: Youtube },
    { id: 'reviews', key: 'nav.reviews', fallback: '대회 후기', icon: BookOpen },
    { id: 'external-site', key: 'nav.otherSite', fallback: '외부 사이트', icon: Globe },
  ];

  const handleSelectTab = (id: string) => {
    if (mobileMenuOpen) setMobileMenuOpen(false);
    onNavigate(id);
  };

  // Hidden 6-click admin entry on brand logo
  const logoClickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const logoClickCountRef = useRef<number>(0);

  const handleLogoClick = () => {
    handleSelectTab('all');
    logoClickCountRef.current += 1;
    if (logoClickTimeoutRef.current) clearTimeout(logoClickTimeoutRef.current);
    logoClickTimeoutRef.current = setTimeout(() => {
      logoClickCountRef.current = 0;
    }, 2500);

    if (logoClickCountRef.current >= 6) {
      logoClickCountRef.current = 0;
      if (logoClickTimeoutRef.current) clearTimeout(logoClickTimeoutRef.current);
      if (onOpenAdmin) {
        onOpenAdmin();
      } else {
        window.history.pushState({}, '', '/admin');
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  };

  const currentLangObj = SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];

  return (
    <header
      id="navbar-header"
      className={`sticky top-0 z-50 w-full transition-all duration-200 backdrop-blur-xl pointer-events-auto border-b ${
        isScrolled || mobileMenuOpen
          ? 'bg-white/95 border-zinc-200/90 shadow-xs'
          : 'bg-white/85 border-zinc-200/50'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-3">
          {/* Left: Brand Identity */}
          <button
            id="nav-logo-btn"
            onClick={handleLogoClick}
            className="flex items-center gap-2.5 group text-left cursor-pointer transition-opacity hover:opacity-80 shrink-0 min-w-0 select-none"
          >
            <div className="w-8 h-8 rounded-full overflow-hidden bg-zinc-100 flex items-center justify-center shrink-0 border border-zinc-200">
              <img
                src="/favicon.svg?v=7"
                alt="K.F.C. Code Chaser Logo"
                className="w-full h-full object-cover select-none"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-sans font-black text-sm sm:text-base text-zinc-950 tracking-tight truncate">
              K.F.C. Code Chaser
            </span>
          </button>

          {/* Center (Desktop): Translated Category Navigation */}
          <nav
            ref={desktopNavRef}
            className="hidden lg:flex items-center justify-center min-w-0 flex-1 gap-3.5 xl:gap-5 px-2 py-1 overflow-x-auto no-scrollbar scroll-smooth"
          >
            {categories.map((cat) => {
              const isActive = activeSection === cat.id;
              return (
                <button
                  key={cat.id}
                  id={`top-cat-${cat.id}`}
                  data-category-id={cat.id}
                  onClick={() => handleSelectTab(cat.id)}
                  className={`relative py-1.5 px-0.5 text-xs font-sans transition-colors duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    isActive
                      ? 'text-zinc-950 font-black'
                      : 'text-zinc-700 hover:text-black font-semibold'
                  }`}
                >
                  <span>{t(cat.key, cat.fallback)}</span>
                  {isActive && (
                    <motion.span
                      layoutId="navbar-active-focus-desktop"
                      className="absolute -bottom-0.5 left-0 right-0 h-[2px] bg-zinc-950 rounded-full"
                      transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Language, Admin (only when logged in), Contact, Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Language Dropdown */}
            <div className="relative" ref={langDropdownRef}>
              <button
                id="lang-toggle-btn"
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className="px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer select-none shrink-0"
                aria-label="Select language"
              >
                <span>{currentLangObj.flag}</span>
                <span className="font-semibold text-[11px] sm:text-xs font-mono">
                  {currentLangObj.code.toUpperCase()}
                </span>
                <ChevronDown className="w-3 h-3 text-zinc-700" />
              </button>

              {langDropdownOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-xl bg-white border border-zinc-200 shadow-xl py-1 z-50 text-zinc-900">
                  {SUPPORTED_LANGUAGES.map((item) => {
                    const isSelected = item.code === lang;
                    return (
                      <button
                        key={item.code}
                        onClick={() => {
                          setLanguage(item.code);
                          setLangDropdownOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-xs text-left flex items-center justify-between transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-zinc-100 text-black font-bold'
                            : 'text-zinc-700 hover:bg-zinc-50 hover:text-black'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-sm">{item.flag}</span>
                          <span>{item.nativeName}</span>
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-zinc-900" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown (Only visible when logged in as admin) */}
            {isAdmin && (
              <div className="relative" ref={userMenuRef}>
                <button
                  id="user-profile-btn"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-xs hidden sm:inline">
                    {t('admin.badge', '관리자')}
                  </span>
                  <ChevronDown className="w-3 h-3 text-emerald-700" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl bg-white border border-zinc-200 shadow-xl py-1.5 z-50 text-zinc-900">
                    <div className="px-3.5 py-2 border-b border-zinc-100">
                      <div className="font-bold text-xs text-zinc-950 truncate">
                        {adminUser?.username || 'Admin'}
                      </div>
                    </div>
                    {onOpenUsersView && (
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          onOpenUsersView();
                        }}
                        className="w-full px-3.5 py-2 text-xs text-left text-zinc-800 hover:bg-zinc-50 flex items-center gap-2 cursor-pointer font-medium"
                      >
                        <Settings className="w-3.5 h-3.5 text-zinc-600" />
                        <span>{t('admin.managePanel', '관리 패널')}</span>
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await logout();
                      }}
                      className="w-full px-3.5 py-2 text-xs text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-t border-zinc-100"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t('admin.logout', '로그아웃')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Contact Button */}
            <button
              id="nav-contact-btn"
              onClick={() => openGmailCompose(lang)}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full text-white bg-zinc-900 hover:bg-black transition-colors cursor-pointer shrink-0"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{t('nav.contactBtn', '문의하기')}</span>
            </button>

            {/* Mobile Menu Button */}
            <button
              id="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 rounded-full text-zinc-800 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 transition-colors cursor-pointer shrink-0"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Category Strip */}
        <div
          ref={mobileNavRef}
          className="lg:hidden -mx-4 px-4 py-2 border-t border-zinc-200/80 flex items-center gap-4 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain touch-pan-x bg-white/90"
        >
          {categories.map((cat) => {
            const isActive = activeSection === cat.id;
            return (
              <button
                key={cat.id}
                data-category-id={cat.id}
                onClick={() => handleSelectTab(cat.id)}
                className={`relative py-1 px-1 text-xs font-sans shrink-0 transition-colors cursor-pointer whitespace-nowrap flex items-center ${
                  isActive ? 'text-zinc-950 font-bold' : 'text-zinc-700 hover:text-black font-medium'
                }`}
              >
                <span>{t(cat.key, cat.fallback)}</span>
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-focus-mobile"
                    className="absolute -bottom-1 left-0 right-0 h-[2px] bg-zinc-950"
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-menu-drawer"
          className="lg:hidden px-4 pt-3 pb-5 bg-white shadow-xl text-zinc-900 border-b border-zinc-200 max-h-[75vh] overflow-y-auto"
        >
          <div className="flex flex-col gap-1">
            {categories.map((item) => {
              const isActive = activeSection === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-sans flex items-center gap-2.5 cursor-pointer transition-colors ${
                    isActive ? 'text-white bg-black font-bold' : 'text-zinc-800 hover:bg-zinc-100 font-medium'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-zinc-200' : 'text-zinc-600'}`} />
                  <span>{t(item.key, item.fallback)}</span>
                </button>
              );
            })}

            <div className="pt-3 mt-2 border-t border-zinc-200">
              <div className="grid grid-cols-3 gap-1.5">
                {SUPPORTED_LANGUAGES.map((item) => {
                  const isSelected = item.code === lang;
                  return (
                    <button
                      key={item.code}
                      onClick={() => {
                        setLanguage(item.code);
                        setMobileMenuOpen(false);
                      }}
                      className={`px-2 py-1.5 rounded-lg text-xs font-mono flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-black text-white border-black font-bold'
                          : 'bg-zinc-100 text-zinc-800 border-transparent hover:bg-zinc-200'
                      }`}
                    >
                      <span>{item.flag}</span>
                      <span>{item.code.toUpperCase()}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openGmailCompose(lang);
              }}
              className="mt-3 w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{t('nav.contactBtn', '문의하기')}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
