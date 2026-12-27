import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Menu,
  X,
  Mail,
  LayoutGrid,
  Bot,
  BookOpen,
  TrendingUp,
  Trophy,
  FolderGit2,
  Youtube,
  ChevronDown,
  Check,
  LogOut,
  Settings,
  ExternalLink,
} from 'lucide-react';
import { useLanguage, SUPPORTED_LANGUAGES } from '../context/ThemeContext';
import { useAuth } from '../firebase/AuthContext';
import { openGmailCompose } from '../utils/contactHelper';
import { ExternalSiteItem } from '../types';

export interface CategoryCounts {
  reviews?: number;
  journeys?: number;
  awards?: number;
  projects?: number;
  videos?: number;
  websites?: number;
}

interface NavbarProps {
  activeSection: string;
  onNavigate: (sectionId: string) => void;
  counts?: CategoryCounts;
  websites?: ExternalSiteItem[];
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onOpenUsersView?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  websites = [],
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

  // Core navigation categories (Skills and Other Sites category removed)
  const categories = [
    { id: 'all', key: 'nav.overview', fallback: '전체 보기', icon: LayoutGrid },
    { id: 'about', key: 'nav.about', fallback: '소개', icon: Bot },
    { id: 'experience', key: 'nav.experience', fallback: '프로젝트', icon: FolderGit2 },
    { id: 'journey', key: 'nav.journey', fallback: '대회 여정', icon: TrendingUp },
    { id: 'awards', key: 'nav.awards', fallback: '수상 내역', icon: Trophy },
    { id: 'youtube', key: 'nav.youtube', fallback: '유튜브', icon: Youtube },
    { id: 'reviews', key: 'nav.reviews', fallback: '대회 후기', icon: BookOpen },
  ];

  // Show up to 2 direct linked websites simply in the top bar (no category tab)
  const topWebsites = websites.slice(0, 2);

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
      className={`sticky top-0 z-50 w-full transition-all duration-300 pointer-events-auto border-b ${
        isScrolled || mobileMenuOpen
          ? 'bg-[#faf9f6]/94 backdrop-blur-xl border-[#141210]/12 shadow-[0_1px_18px_rgba(20,18,16,0.03)]'
          : 'bg-[#f7f5f0]/80 backdrop-blur-xl border-[#141210]/[0.07]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between h-14 sm:h-[72px] gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            id="nav-logo-btn"
            onClick={handleLogoClick}
            className="flex items-center gap-3 text-left cursor-pointer hover:opacity-75 transition-opacity shrink-0 min-w-0 select-none"
          >
            <div className="w-6 h-6 rounded-[2px] overflow-hidden bg-[#141312] flex items-center justify-center shrink-0 ring-1 ring-[#141312]/20">
              <img
                src="/favicon.svg?v=9"
                alt="K.F.C. Code Chaser"
                className="w-full h-full object-cover select-none grayscale contrast-125"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-display font-semibold text-[15px] sm:text-[16px] text-[#141210] tracking-[-0.025em] whitespace-nowrap shrink-0">
              K.F.C. Code Chaser
            </span>
          </button>

          {/* Zone 2 (Desktop): Clean Single-Line Editorial Navigation */}
          <nav
            ref={desktopNavRef}
            className="hidden lg:flex items-center justify-center min-w-0 flex-1 gap-7 xl:gap-8 px-2 py-1 overflow-x-auto no-scrollbar scroll-smooth"
          >
            {categories.map((cat) => {
              const isActive = activeSection === cat.id;
              return (
                <button
                  key={cat.id}
                  id={`top-cat-${cat.id}`}
                  data-category-id={cat.id}
                  onClick={() => handleSelectTab(cat.id)}
                  className={`relative py-2 text-[13px] font-sans tracking-[-0.005em] transition-colors duration-200 cursor-pointer select-none whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#141210] font-semibold'
                      : 'text-[#766f64] hover:text-[#141210] font-normal'
                  }`}
                >
                  <span>{t(cat.key, cat.fallback)}</span>
                  {isActive && (
                    <motion.span
                      layoutId="navbar-active-focus-desktop"
                      className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#141312]/40"
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Desktop: Subtle Direct Linked Sites */}
          {topWebsites.length > 0 && (
            <div className="hidden xl:flex items-center gap-4 shrink-0 pl-5 border-l border-[#141210]/10">
              {topWebsites.map((site) => (
                <a
                  key={site.id}
                  href={site.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1 text-[12px] font-sans text-[#766f64] hover:text-[#141210] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
                  title={site.title}
                >
                  <span className="max-w-[120px] truncate">{site.title}</span>
                  <ExternalLink className="w-3 h-3 opacity-50 shrink-0" />
                </a>
              ))}
            </div>
          )}

          {/* Zone 3: Language, Admin (when signed in), Primary Contact CTA */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Language Dropdown */}
            <div className="relative" ref={langDropdownRef}>
              <button
                id="lang-toggle-btn"
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className="px-2.5 py-1.5 text-[11px] font-mono tracking-wide text-[#4a453e] hover:text-[#141210] flex items-center gap-1 transition-colors cursor-pointer select-none shrink-0"
                aria-label="Select language"
              >
                <span>{currentLangObj.code.toUpperCase()}</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {langDropdownOpen && (
                <div className="absolute right-0 mt-2 w-40 bg-[#fdfcfa] border border-[#141210]/12 py-1.5 z-50 text-[#141210] shadow-[0_14px_34px_rgba(20,18,16,0.1)]">
                  {SUPPORTED_LANGUAGES.map((item) => {
                    const isSelected = item.code === lang;
                    return (
                      <button
                        key={item.code}
                        onClick={() => {
                          setLanguage(item.code);
                          setLangDropdownOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-xs text-left flex items-center justify-between transition-colors cursor-pointer ${
                          isSelected
                            ? 'text-[#141210] font-semibold bg-[#f7f5f0]'
                            : 'text-[#4a453e] hover:bg-[#f7f5f0] hover:text-[#141210]'
                        }`}
                      >
                        <span>{item.nativeName}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#5c5953]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            {isAdmin && (
              <div className="relative" ref={userMenuRef}>
                <button
                  id="user-profile-btn"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="px-3 py-1.5 text-xs font-sans font-medium flex items-center gap-1.5 transition-colors cursor-pointer border border-[#141210]/18 bg-[#fdfcfa] text-[#141210] hover:border-[#141312]/50 shrink-0"
                >
                  <span className="hidden sm:inline">{t('admin.badge', '관리자')}</span>
                  <ChevronDown className="w-3 h-3 text-[#4a453e]" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-[#fdfcfa] border border-[#141210]/12 py-1 z-50 text-[#141210] shadow-[0_14px_34px_rgba(20,18,16,0.1)]">
                    <div className="px-3.5 py-2.5 border-b border-[#141210]/10">
                      <div className="font-semibold text-xs text-[#141210] truncate">
                        {adminUser?.username || 'Admin'}
                      </div>
                    </div>
                    {onOpenUsersView && (
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          onOpenUsersView();
                        }}
                        className="w-full px-3.5 py-2 text-xs text-left text-[#4a453e] hover:bg-[#f7f5f0] hover:text-[#141210] flex items-center gap-2 cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#5c5953]" />
                        <span>{t('admin.managePanel', '관리 패널')}</span>
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await logout();
                      }}
                      className="w-full px-3.5 py-2 text-xs text-left text-[#4a453e] hover:bg-[#f7f5f0] hover:text-[#141210] flex items-center gap-2 cursor-pointer border-t border-[#141210]/10"
                    >
                      <LogOut className="w-3.5 h-3.5 text-[#766f64]" />
                      <span>{t('admin.logout', '로그아웃')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Contact CTA */}
            <button
              id="nav-contact-btn"
              onClick={() => openGmailCompose(lang)}
              className="hidden sm:flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium tracking-[0.01em] text-[#faf9f6] bg-[#141210] hover:bg-[#2a2826] transition-colors duration-300 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>{t('nav.contactBtn', '문의하기')}</span>
            </button>

            {/* Mobile Menu Button */}
            <button
              id="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-[#141210] hover:text-[#4f4c47] transition-colors cursor-pointer shrink-0"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Category Strip (Categories Only) */}
        <div
          ref={mobileNavRef}
          className="lg:hidden -mx-4 px-4 py-2 border-t border-[#141210]/[0.08] flex items-center gap-4 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain touch-pan-x bg-[#faf9f6]"
        >
          {categories.map((cat) => {
            const isActive = activeSection === cat.id;
            return (
              <button
                key={cat.id}
                data-category-id={cat.id}
                onClick={() => handleSelectTab(cat.id)}
                className={`relative py-1 px-0.5 text-xs font-sans shrink-0 transition-colors cursor-pointer whitespace-nowrap flex items-center ${
                  isActive ? 'text-[#141210] font-bold' : 'text-[#766f64] hover:text-[#141210] font-medium'
                }`}
              >
                <span>{t(cat.key, cat.fallback)}</span>
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-focus-mobile"
                    className="absolute -bottom-1 left-0 right-0 h-[1.5px] bg-[#141312]/40"
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Mobile: Fixed Website Links Outside Scrollable Category Strip */}
        {topWebsites.length > 0 && (
          <div className="lg:hidden -mx-4 px-4 py-1.5 border-t border-[#141210]/[0.08] bg-[#f7f5f0] flex items-center justify-end gap-4">
            {topWebsites.map((site) => (
              <a
                key={site.id}
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="py-0.5 text-xs font-sans font-medium text-[#4a453e] hover:text-[#141210] whitespace-nowrap flex items-center gap-1 min-w-0"
              >
                <span className="truncate max-w-[140px]">{site.title}</span>
                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-menu-drawer"
          className="lg:hidden px-4 pt-3 pb-5 bg-[#faf9f6] text-[#141210] border-b border-[#141210]/12 max-h-[75vh] overflow-y-auto"
        >
          <div className="flex flex-col gap-1">
            {categories.map((item) => {
              const isActive = activeSection === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full text-left px-3.5 py-2.5 text-xs font-sans flex items-center gap-2.5 cursor-pointer transition-colors ${
                    isActive ? 'text-[#faf9f6] bg-[#141210] font-semibold' : 'text-[#4a453e] hover:bg-[#efece5] font-medium'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#d6d3cc]' : 'text-[#766f64]'}`} />
                  <span>{t(item.key, item.fallback)}</span>
                </button>
              );
            })}

            {topWebsites.length > 0 && (
              <div className="pt-2 mt-2 border-t border-[#141210]/10 flex flex-col gap-1">
                {topWebsites.map((site) => (
                  <a
                    key={site.id}
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full text-left px-3.5 py-2 text-xs font-sans text-[#4a453e] hover:bg-[#efece5] flex items-center justify-between"
                  >
                    <span>{site.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                  </a>
                ))}
              </div>
            )}

            <div className="pt-3 mt-2 border-t border-[#141210]/10">
              <div className="grid grid-cols-4 gap-1.5">
                {SUPPORTED_LANGUAGES.map((item) => {
                  const isSelected = item.code === lang;
                  return (
                    <button
                      key={item.code}
                      onClick={() => {
                        setLanguage(item.code);
                        setMobileMenuOpen(false);
                      }}
                      className={`px-2 py-1.5 text-xs font-mono border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#141210] text-[#faf9f6] border-[#141210] font-bold'
                          : 'bg-[#fdfcfa] text-[#4a453e] border-[#141210]/15 hover:bg-[#efece5]'
                      }`}
                    >
                      {item.code.toUpperCase()}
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
              className="mt-3 w-full py-2.5 px-4 bg-[#141210] hover:bg-[#2a2826] text-[#faf9f6] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
