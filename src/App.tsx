/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { JourneySection } from './components/JourneySection';
import { AwardsSection } from './components/AwardsSection';
import { ProjectsSection } from './components/ProjectsSection';
import { YouTubeSection } from './components/YouTubeSection';
import { CompetitionReviewsSection } from './components/CompetitionReviewsSection';
import { ExternalSiteSection } from './components/ExternalSiteSection';
import { Footer } from './components/Footer';
import { AdminBar } from './components/AdminBar';
import { AdminLoginView } from './components/AdminLoginView';
import { Hero3DLogo } from './components/Hero3DLogo';
import { SceneStageShowcase } from './components/SceneStageShowcase';
import { PromoVideoModal } from './components/PromoVideoModal';
import { AdminPromoExportModal } from './components/AdminPromoExportModal';
import { ChristmasOverlay } from './components/ChristmasOverlay';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { AuthProvider, useAuth } from './firebase/AuthContext';
import { ToastProvider, useToast } from './components/Toast';
import { ThemeProvider, LanguageProvider, useLanguage } from './context/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AnimatePresence, motion } from 'motion/react';
import {
  subscribeAboutConfig,
  saveAboutConfig,
  subscribeJourneys,
  createJourney,
  updateJourney,
  deleteJourney,
  subscribeAwards,
  createAward,
  updateAward,
  deleteAward,
  subscribeSkills,
  createSkill,
  updateSkill,
  deleteSkill,
  subscribeProjects,
  createProject,
  updateProject,
  deleteProject,
  subscribeYouTubeVideos,
  saveYouTubeVideo,
  deleteYouTubeVideo,
  subscribeReviews,
  createReview,
  updateReview,
  deleteReview,
  subscribeWebsites,
  createWebsite,
  updateWebsite,
  deleteWebsite,
} from './firebase/firestoreService';
import {
  DEFAULT_ABOUT_CONFIG,
  JOURNEY_DATA,
  AWARDS_DATA,
  SKILLS_DATA,
  PROJECTS_DATA,
  DEFAULT_YOUTUBE_VIDEOS,
  DEFAULT_REVIEWS_DATA,
  DEFAULT_EXTERNAL_SITES,
} from './data/portfolioData';
import { CACHE_KEYS, getCachedData, setCachedData } from './utils/localCache';
import { AboutConfig, AwardItem, JourneyItem, ProjectItem, SkillItem, YouTubeVideoItem, CompetitionReviewItem, ExternalSiteItem } from './types';
import { EditAboutModal } from './components/modals/EditAboutModal';
import { EditJourneyModal } from './components/modals/EditJourneyModal';
import { EditAwardModal } from './components/modals/EditAwardModal';
import { EditSkillModal } from './components/modals/EditSkillModal';
import { EditProjectModal } from './components/modals/EditProjectModal';
import { EditYouTubeModal } from './components/modals/EditYouTubeModal';
import { EditReviewModal } from './components/modals/EditReviewModal';
import { EditWebsiteModal } from './components/EditWebsiteModal';
import { AdminUsersView } from './components/AdminUsersView';

function PortfolioApp() {
  const { isAdmin, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const { lang, t } = useLanguage();
  const [activeSection, setActiveSection] = useState<string>('all');

  // Helper to determine if current URL targets admin
  const checkIsAdminPath = () => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    return (
      pathname === '/admin' ||
      pathname.startsWith('/admin/') ||
      hash === '#admin' ||
      hash === '#/admin' ||
      search.includes('admin')
    );
  };

  // URL Path Routing State ('/' vs '/admin')
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return checkIsAdminPath() ? '/admin' : '/';
  });

  // Show the full-screen WRO 2026 intro video immediately when the public site loads
  const [showIntroVideo, setShowIntroVideo] = useState<boolean>(() => !checkIsAdminPath());

  const navigateTo = (path: string) => {
    setCurrentPath(path);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Listen to browser Back/Forward (popstate & hashchange)
  useEffect(() => {
    const handleLocationChange = () => {
      if (checkIsAdminPath()) {
        setCurrentPath('/admin');
      } else {
        setCurrentPath('/');
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Firestore Real-time States (Synchronous local cache initialization prevents flash of old content)
  const [aboutData, setAboutData] = useState<AboutConfig>(() =>
    getCachedData(CACHE_KEYS.ABOUT, DEFAULT_ABOUT_CONFIG)
  );
  const [journeys, setJourneys] = useState<JourneyItem[]>(() =>
    getCachedData(CACHE_KEYS.JOURNEYS, JOURNEY_DATA)
  );
  const [awards, setAwards] = useState<AwardItem[]>(() =>
    getCachedData(CACHE_KEYS.AWARDS, AWARDS_DATA)
  );
  const [skills, setSkills] = useState<SkillItem[]>(() =>
    getCachedData(CACHE_KEYS.SKILLS, SKILLS_DATA)
  );
  const [projects, setProjects] = useState<ProjectItem[]>(() =>
    getCachedData(CACHE_KEYS.PROJECTS, PROJECTS_DATA)
  );
  const [youtubeVideos, setYoutubeVideos] = useState<YouTubeVideoItem[]>(() =>
    getCachedData('cached_youtube_videos', DEFAULT_YOUTUBE_VIDEOS)
  );
  const [reviews, setReviews] = useState<CompetitionReviewItem[]>(() =>
    getCachedData(CACHE_KEYS.REVIEWS, DEFAULT_REVIEWS_DATA)
  );
  const [websites, setWebsites] = useState<ExternalSiteItem[]>(() =>
    getCachedData(CACHE_KEYS.WEBSITES, DEFAULT_EXTERNAL_SITES)
  );

  // Modal States
  const [isEditAboutOpen, setIsEditAboutOpen] = useState(false);

  const [websiteModalData, setWebsiteModalData] = useState<{
    isOpen: boolean;
    item: ExternalSiteItem | null;
  }>({ isOpen: false, item: null });

  const [reviewModalData, setReviewModalData] = useState<{
    isOpen: boolean;
    item: CompetitionReviewItem | null;
  }>({ isOpen: false, item: null });

  const [journeyModalData, setJourneyModalData] = useState<{
    isOpen: boolean;
    item: JourneyItem | null;
  }>({ isOpen: false, item: null });

  const [awardModalData, setAwardModalData] = useState<{
    isOpen: boolean;
    item: AwardItem | null;
  }>({ isOpen: false, item: null });

  const [skillModalData, setSkillModalData] = useState<{
    isOpen: boolean;
    item: SkillItem | null;
  }>({ isOpen: false, item: null });

  const [projectModalData, setProjectModalData] = useState<{
    isOpen: boolean;
    item: ProjectItem | null;
  }>({ isOpen: false, item: null });

  const [youtubeModalData, setYoutubeModalData] = useState<{
    isOpen: boolean;
    item: YouTubeVideoItem | null;
  }>({ isOpen: false, item: null });

  const [isUsersViewOpen, setIsUsersViewOpen] = useState(false);
  const [isPromoExportOpen, setIsPromoExportOpen] = useState(false);

  // Real-time Firestore Subscriptions
  useEffect(() => {
    const unsubAbout = subscribeAboutConfig(
      (data) => setAboutData(data),
      (err) => console.log('About stream:', err)
    );

    const unsubJourneys = subscribeJourneys(
      (items) => setJourneys(items),
      (err) => console.log('Journeys stream:', err)
    );

    const unsubAwards = subscribeAwards(
      (items) => setAwards(items),
      (err) => console.log('Awards stream:', err)
    );

    const unsubSkills = subscribeSkills(
      (items) => setSkills(items),
      (err) => console.log('Skills stream:', err)
    );

    const unsubProjects = subscribeProjects(
      (items) => setProjects(items),
      (err) => console.log('Projects stream:', err)
    );

    const unsubYouTube = subscribeYouTubeVideos((items) => setYoutubeVideos(items));

    const unsubReviews = subscribeReviews(
      (items) => setReviews(items),
      (err) => console.log('Reviews stream:', err)
    );

    const unsubWebsites = subscribeWebsites(
      (items) => setWebsites(items),
      (err) => console.log('Websites stream:', err)
    );

    return () => {
      unsubAbout();
      unsubJourneys();
      unsubAwards();
      unsubSkills();
      unsubProjects();
      unsubYouTube();
      unsubReviews();
      unsubWebsites();
    };
  }, []);

  const SCENES = [
    { id: 'hero', key: '00', title: 'K.F.C. CODE CHASER', categoryId: 'all' },
    { id: 'about', key: '01', title: t('nav.about', '소개'), categoryId: 'about' },
    { id: 'experience', key: '02', title: t('nav.experience', '프로젝트'), categoryId: 'experience' },
    { id: 'journey', key: '03', title: t('nav.journey', '대회 여정'), categoryId: 'journey' },
    { id: 'awards', key: '04', title: t('nav.awards', '수상 내역'), categoryId: 'awards' },
    { id: 'youtube', key: '05', title: t('nav.youtube', '유튜브'), categoryId: 'youtube' },
    { id: 'reviews', key: '06', title: t('nav.reviews', '대회 후기'), categoryId: 'reviews' },
  ];

  const [activeSceneIndex, setActiveSceneIndex] = useState<number>(0);
  const activeSceneIndexRef = useRef<number>(0);
  const [, setScrollDirection] = useState<number>(1);
  const [sceneRotation, setSceneRotation] = useState<number>(0);
  const scrollMode: '3d-scene' = '3d-scene';
  const scrollCooldownRef = useRef<boolean>(false);

  useEffect(() => {
    activeSceneIndexRef.current = activeSceneIndex;
  }, [activeSceneIndex]);

  // 3D Rotating Scene Wheel, Keyboard & Touch Listeners
  useEffect(() => {
    if (activeSection !== 'all' || scrollMode !== '3d-scene') return;

    let touchStartY = 0;
    let cooldownTimer: ReturnType<typeof setTimeout> | undefined;

    const triggerCooldown = () => {
      scrollCooldownRef.current = true;
      if (cooldownTimer) clearTimeout(cooldownTimer);
      cooldownTimer = setTimeout(() => {
        scrollCooldownRef.current = false;
      }, 520);
    };

    const stepScene = (dir: 1 | -1) => {
      const curr = activeSceneIndexRef.current;
      const next = curr + dir;
      if (next < 0 || next >= SCENES.length) return;
      activeSceneIndexRef.current = next;
      setScrollDirection(dir);
      setActiveSceneIndex(next);
      setSceneRotation((r) => r + dir * 1.2);
    };

    const handleWheel = (e: WheelEvent) => {
      if (document.body.classList.contains('modal-open')) return;

      // Always intercept wheel when in 3D Scene Mode so the browser page never scrolls natively
      e.preventDefault();

      const dominantDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2 ? e.deltaX : e.deltaY;
      if (Math.abs(dominantDelta) < 16) return;
      if (scrollCooldownRef.current) return;

      triggerCooldown();
      stepScene(dominantDelta > 0 ? 1 : -1);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.body.classList.contains('modal-open')) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          tag === 'BUTTON' ||
          tag === 'A' ||
          target.isContentEditable
        ) {
          return;
        }
      }

      if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault();
        stepScene(1);
      } else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        stepScene(-1);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (document.body.classList.contains('modal-open')) return;
      if (!e.touches[0]) return;
      touchStartY = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (document.body.classList.contains('modal-open')) return;
      if (!e.changedTouches[0]) return;
      const touchEndY = e.changedTouches[0].clientY;
      const diffY = touchStartY - touchEndY;
      if (Math.abs(diffY) > 35) {
        if (scrollCooldownRef.current) return;
        triggerCooldown();
        stepScene(diffY > 0 ? 1 : -1);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      if (cooldownTimer) clearTimeout(cooldownTimer);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [activeSection, SCENES.length]);

  const handleNavigate = (sectionId: string) => {
    if (sectionId === 'all') {
      setActiveSection('all');
      setActiveSceneIndex(0);
      setSceneRotation(0);
      return;
    }

    const matchedSceneIdx = SCENES.findIndex((s) => s.categoryId === sectionId);
    if (matchedSceneIdx !== -1) {
      setActiveSceneIndex(matchedSceneIdx);
    }
    setActiveSection(sectionId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // CRUD Handlers with Toast Feedback (Real-time DB updates)
  const handleSaveAbout = async (data: AboutConfig) => {
    try {
      await saveAboutConfig(data);
      setAboutData(data);
      showToast(
        lang === 'en' ? 'About bio and image saved successfully.' : '소개 정보가 안전하게 저장되었습니다.',
        'success',
        lang === 'en' ? 'Saved' : '저장 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(
        lang === 'en' ? 'Failed to save about configuration.' : '소개 정보 저장에 실패했습니다.',
        'error',
        'Error'
      );
      throw err;
    }
  };

  const handleSaveJourney = async (data: JourneyItem) => {
    try {
      const exists = journeys.some((j) => j.id === data.id);
      const itemWithUpdate = {
        ...data,
        updatedAt: data.updatedAt || new Date().toISOString(),
      };

      // Optimistic local state update for instant UI feedback
      setJourneys((prev) => {
        if (exists) {
          return prev.map((j) => (j.id === data.id ? { ...j, ...itemWithUpdate } : j));
        }
        return [...prev, itemWithUpdate];
      });

      if (exists) {
        await updateJourney(data.id, itemWithUpdate);
        showToast(
          lang === 'en' ? 'Competition journey updated.' : '대회 여정이 수정되었습니다.',
          'success',
          lang === 'en' ? 'Updated' : '수정 완료'
        );
      } else {
        await createJourney(itemWithUpdate);
        showToast(
          lang === 'en' ? 'New competition journey added.' : '새 대회 여정이 추가되었습니다.',
          'success',
          lang === 'en' ? 'Added' : '추가 완료'
        );
      }
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장에 실패했습니다.'), 'error', t('toast.error', '오류 발생'));
      throw err;
    }
  };

  const handleDeleteJourney = async (id: string) => {
    try {
      setJourneys((prev) => prev.filter((j) => j.id !== id));
      await deleteJourney(id);
      showToast(
        lang === 'en' ? 'Competition journey deleted.' : '대회 여정이 삭제되었습니다.',
        'info',
        lang === 'en' ? 'Deleted' : '삭제 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.deleteError', '삭제에 실패했습니다.'), 'error', t('toast.deleteFailed', '삭제 실패'));
      throw err;
    }
  };

  const handleSaveAward = async (data: AwardItem) => {
    try {
      const exists = awards.some((a) => a.id === data.id);
      if (exists) {
        await updateAward(data.id, data);
        showToast(
          lang === 'en' ? 'Award updated.' : '수상 내역이 수정되었습니다.',
          'success',
          lang === 'en' ? 'Updated' : '수정 완료'
        );
      } else {
        await createAward(data);
        showToast(
          lang === 'en' ? 'New award added.' : '새 수상 내역이 추가되었습니다.',
          'success',
          lang === 'en' ? 'Added' : '추가 완료'
        );
      }
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장에 실패했습니다.'), 'error', t('toast.error', '오류 발생'));
      throw err;
    }
  };

  const handleDeleteAward = async (id: string) => {
    try {
      await deleteAward(id);
      showToast(
        lang === 'en' ? 'Award deleted.' : '수상 내역이 삭제되었습니다.',
        'info',
        lang === 'en' ? 'Deleted' : '삭제 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.deleteError', '삭제에 실패했습니다.'), 'error', t('toast.deleteFailed', '삭제 실패'));
      throw err;
    }
  };

  const handleSaveSkill = async (data: SkillItem) => {
    try {
      const exists = skills.some((s) => s.id === data.id);
      if (exists) {
        await updateSkill(data.id, data);
        showToast(
          lang === 'en' ? 'Skill competency updated.' : '핵심 역량이 수정되었습니다.',
          'success',
          lang === 'en' ? 'Updated' : '수정 완료'
        );
      } else {
        await createSkill(data);
        showToast(
          lang === 'en' ? 'New skill added.' : '새 핵심 역량이 추가되었습니다.',
          'success',
          lang === 'en' ? 'Added' : '추가 완료'
        );
      }
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장에 실패했습니다.'), 'error', t('toast.error', '오류 발생'));
      throw err;
    }
  };

  const handleDeleteSkill = async (id: string) => {
    try {
      await deleteSkill(id);
      showToast(
        lang === 'en' ? 'Skill deleted.' : '핵심 역량이 삭제되었습니다.',
        'info',
        lang === 'en' ? 'Deleted' : '삭제 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.deleteError', '삭제에 실패했습니다.'), 'error', t('toast.deleteFailed', '삭제 실패'));
      throw err;
    }
  };

  const handleSaveProject = async (data: ProjectItem) => {
    try {
      const exists = projects.some((p) => p.id === data.id);
      if (exists) {
        await updateProject(data.id, data);
        showToast(
          lang === 'en' ? 'Project system updated.' : '로봇 프로젝트가 수정되었습니다.',
          'success',
          lang === 'en' ? 'Updated' : '수정 완료'
        );
      } else {
        await createProject(data);
        showToast(
          lang === 'en' ? 'New project added.' : '새 로봇 프로젝트가 추가되었습니다.',
          'success',
          lang === 'en' ? 'Added' : '추가 완료'
        );
      }
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장에 실패했습니다.'), 'error', t('toast.error', '오류 발생'));
      throw err;
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteProject(id);
      showToast(
        lang === 'en' ? 'Project deleted.' : '로봇 프로젝트가 삭제되었습니다.',
        'info',
        lang === 'en' ? 'Deleted' : '삭제 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.deleteError', '삭제에 실패했습니다.'), 'error', t('toast.deleteFailed', '삭제 실패'));
      throw err;
    }
  };

  const handleSaveYouTubeVideo = async (data: YouTubeVideoItem) => {
    try {
      await saveYouTubeVideo(data);
      showToast(
        lang === 'en' ? 'YouTube video entry saved.' : '유튜브 영상 항목이 저장되었습니다.',
        'success',
        lang === 'en' ? 'Saved' : '저장 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장에 실패했습니다.'), 'error', t('toast.error', '오류 발생'));
      throw err;
    }
  };

  const handleDeleteYouTubeVideo = async (id: string) => {
    try {
      await deleteYouTubeVideo(id);
      showToast(
        lang === 'en' ? 'YouTube video entry deleted.' : '유튜브 영상 항목이 삭제되었습니다.',
        'info',
        lang === 'en' ? 'Deleted' : '삭제 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.deleteError', '삭제에 실패했습니다.'), 'error', t('toast.deleteFailed', '삭제 실패'));
      throw err;
    }
  };

  const handleSaveReview = async (data: CompetitionReviewItem) => {
    try {
      const exists = reviews.some((r) => r.id === data.id);
      const itemWithUpdate = {
        ...data,
        updatedAt: data.updatedAt || new Date().toISOString(),
      };

      setReviews((prev) => {
        if (exists) {
          return prev.map((r) => (r.id === data.id ? { ...r, ...itemWithUpdate } : r));
        }
        return [itemWithUpdate, ...prev];
      });

      if (exists) {
        await updateReview(data.id, itemWithUpdate);
        showToast(
          lang === 'en' ? 'Competition review updated.' : '대회 후기가 수정되었습니다.',
          'success',
          lang === 'en' ? 'Updated' : '수정 완료'
        );
      } else {
        await createReview(itemWithUpdate);
        showToast(
          lang === 'en' ? 'New competition review added.' : '새 대회 후기가 추가되었습니다.',
          'success',
          lang === 'en' ? 'Added' : '추가 완료'
        );
      }
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장에 실패했습니다.'), 'error', t('toast.error', '오류 발생'));
      throw err;
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      setReviews((prev) => prev.filter((r) => r.id !== id));
      await deleteReview(id);
      showToast(
        lang === 'en' ? 'Competition review deleted.' : '대회 후기가 삭제되었습니다.',
        'info',
        lang === 'en' ? 'Deleted' : '삭제 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.deleteError', '삭제에 실패했습니다.'), 'error', t('toast.deleteFailed', '삭제 실패'));
      throw err;
    }
  };

  const handleSaveWebsite = async (data: Partial<ExternalSiteItem> & { title: string; url: string }) => {
    try {
      const isExisting = Boolean(data.id && websites.some((w) => w.id === data.id));
      if (isExisting && data.id) {
        await updateWebsite(data.id, data);
        setWebsites((prev) => prev.map((w) => (w.id === data.id ? { ...w, ...data } : w)));
        showToast(
          lang === 'en' ? 'Website updated.' : '웹사이트가 수정되었습니다.',
          'success',
          lang === 'en' ? 'Updated' : '수정 완료'
        );
      } else {
        const newId = await createWebsite({
          title: data.title,
          url: data.url,
          description: data.description || '',
          category: data.category || 'STORE',
        });
        const newItem: ExternalSiteItem = {
          id: newId,
          title: data.title,
          url: data.url,
          description: data.description || '',
          category: data.category || 'STORE',
        };
        setWebsites((prev) => [...prev, newItem]);
        showToast(
          lang === 'en' ? 'New website added.' : '새 웹사이트가 추가되었습니다.',
          'success',
          lang === 'en' ? 'Added' : '추가 완료'
        );
      }
    } catch (err) {
      console.error(err);
      showToast(t('toast.saveFailed', '저장에 실패했습니다.'), 'error', t('toast.error', '오류 발생'));
      throw err;
    }
  };

  const handleDeleteWebsite = async (id: string) => {
    try {
      setWebsites((prev) => prev.filter((w) => w.id !== id));
      await deleteWebsite(id);
      showToast(
        lang === 'en' ? 'Website deleted.' : '웹사이트가 삭제되었습니다.',
        'info',
        lang === 'en' ? 'Deleted' : '삭제 완료'
      );
    } catch (err) {
      console.error(err);
      showToast(t('toast.deleteError', '삭제에 실패했습니다.'), 'error', t('toast.deleteFailed', '삭제 실패'));
      throw err;
    }
  };

  // If user navigates to `/admin` and is not logged in, render the sleek login screen
  if (currentPath === '/admin' && !authLoading && !isAdmin) {
    return <AdminLoginView onBackToPublic={() => navigateTo('/')} />;
  }

  const isEditingEnabled = currentPath === '/admin' && isAdmin;

  return (
    <div
      className={`paper-grain flex flex-col relative bg-[#f7f5f0] text-[#141210] selection:bg-[#141210] selection:text-[#f7f5f0] antialiased font-sans ${
        activeSection === 'all' && scrollMode === '3d-scene'
          ? 'h-screen max-h-screen overflow-hidden'
          : 'min-h-screen'
      }`}
    >
      {/* Persistent 3D WebGL Logo */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <Hero3DLogo
          sceneIndex={activeSection === 'all' && scrollMode === '3d-scene' ? activeSceneIndex : 0}
          rotationProgress={sceneRotation}
          isWhiteBg={true}
        />
      </div>

      {/* Subtle cool-neutral gallery skylight */}
      <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(20,19,18,0.032),transparent)]" />

      {/* Sticky Header with Integrated Category Bar (Transparent Background) */}
      <div className="sticky top-0 z-50 w-full shrink-0 bg-transparent">
        {isEditingEnabled && (
          <AdminBar
            onViewPublic={() => navigateTo('/')}
            onOpenUsersView={() => setIsUsersViewOpen(true)}
            onAddWebsite={() => setWebsiteModalData({ isOpen: true, item: null })}
            onOpenWebsites={() => handleNavigate('external-site')}
            onOpenPromoExport={() => setIsPromoExportOpen(true)}
          />
        )}
        <Navbar
          activeSection={
            activeSection === 'all' && scrollMode === '3d-scene'
              ? SCENES[activeSceneIndex]?.categoryId || 'all'
              : activeSection
          }
          onNavigate={handleNavigate}
          websites={websites}
          isAdmin={isAdmin}
          onOpenAdmin={() => navigateTo('/admin')}
          onOpenUsersView={() => setIsUsersViewOpen(true)}
          counts={{
            reviews: reviews.length,
            journeys: journeys.length,
            awards: awards.length,
            projects: projects.length,
            videos: youtubeVideos.length,
            websites: websites.length,
          }}
        />
      </div>

      {/* Main Content Sections: 3D Rotating Scene Flow for 'All' View */}
      <main
        className={`relative z-10 flex-1 flex flex-col w-full ${
          activeSection === 'all' && scrollMode === '3d-scene' ? 'overflow-hidden' : ''
        }`}
      >
        {activeSection === 'all' && scrollMode === '3d-scene' ? (
          /* Continuous 3D Curved Ribbon Scene Transitions (All cards connected seamlessly) */
          <div className="w-full flex-1 flex flex-col overflow-hidden relative">
            <SceneStageShowcase
              sceneIndex={activeSceneIndex}
              totalScenes={SCENES.length}
              onNavigate={handleNavigate}
              onNextScene={() => {
                if (activeSceneIndex < SCENES.length - 1) {
                  setScrollDirection(1);
                  setActiveSceneIndex((prev) => prev + 1);
                  setSceneRotation((r) => r + 1.2);
                }
              }}
              onPrevScene={() => {
                if (activeSceneIndex > 0) {
                  setScrollDirection(-1);
                  setActiveSceneIndex((prev) => prev - 1);
                  setSceneRotation((r) => r - 1.2);
                }
              }}
              onSelectScene={(idx) => {
                setScrollDirection(idx >= activeSceneIndex ? 1 : -1);
                setActiveSceneIndex(idx);
                setSceneRotation((r) => r + (idx - activeSceneIndex) * 1.2);
              }}
              aboutData={aboutData}
              projects={projects}
              journeys={journeys}
              awards={awards}
              youtubeVideos={youtubeVideos}
              reviews={reviews}
              isAdmin={isEditingEnabled}
              onEditAbout={() => setIsEditAboutOpen(true)}
              onOpenProjectDetail={(project) => setProjectModalData({ isOpen: true, item: project })}
            />
          </div>
        ) : (
          /* Continuous Scroll or Single Section Mode */
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 16, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -16, filter: 'blur(4px)' }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="w-full flex-1 flex flex-col"
            >
              {(activeSection === 'all' || activeSection === 'about') && (
                <HeroSection
                  aboutData={aboutData}
                  projects={projects}
                  reviews={reviews}
                  isAdmin={isEditingEnabled}
                  onEditAbout={() => setIsEditAboutOpen(true)}
                  onExploreProjects={() => handleNavigate('experience')}
                  onNavigate={handleNavigate}
                />
              )}

              {activeSection === 'all' && (
                <div
                  aria-hidden="true"
                  className="w-full overflow-hidden border-y border-[#141210]/10 bg-[#faf9f6] py-3.5 select-none"
                >
                  <div className="animate-editorial-marquee items-center gap-10 whitespace-nowrap font-serif-editorial italic text-[17px] sm:text-[19px] text-[#4a453e]">
                    {[0, 1].map((dup) => (
                      <div key={dup} className="flex items-center gap-10 pr-10">
                        <span>Autonomous Robotics</span>
                        <span className="h-1 w-1 rounded-full bg-[#141312]/30" />
                        <span>Precision CAD &amp; Studio 2.0</span>
                        <span className="h-1 w-1 rounded-full bg-[#141312]/30" />
                        <span>World Robot Olympiad</span>
                        <span className="h-1 w-1 rounded-full bg-[#141312]/30" />
                        <span>Embedded Control Systems</span>
                        <span className="h-1 w-1 rounded-full bg-[#141312]/30" />
                        <span>K.F.C. Code Chaser</span>
                        <span className="h-1 w-1 rounded-full bg-[#141312]/30" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(activeSection === 'all' || activeSection === 'experience') && (
                <ProjectsSection
                  projects={projects}
                  isAdmin={isEditingEnabled}
                  onAddProject={() => setProjectModalData({ isOpen: true, item: null })}
                  onEditProject={(project) => setProjectModalData({ isOpen: true, item: project })}
                  onDeleteProject={handleDeleteProject}
                  onSaveProject={handleSaveProject}
                />
              )}

              {(activeSection === 'all' || activeSection === 'journey') && (
                <JourneySection
                  journeys={journeys}
                  isAdmin={isEditingEnabled}
                  onAddJourney={() => setJourneyModalData({ isOpen: true, item: null })}
                  onEditJourney={(item) => setJourneyModalData({ isOpen: true, item })}
                  onDeleteJourney={handleDeleteJourney}
                />
              )}

              {(activeSection === 'all' || activeSection === 'awards') && (
                <AwardsSection
                  awards={awards}
                  isAdmin={isEditingEnabled}
                  onAddAward={() => setAwardModalData({ isOpen: true, item: null })}
                  onEditAward={(award) => setAwardModalData({ isOpen: true, item: award })}
                  onDeleteAward={handleDeleteAward}
                />
              )}

              {(activeSection === 'all' || activeSection === 'youtube') && (
                <YouTubeSection
                  videos={youtubeVideos}
                  isAdmin={isEditingEnabled}
                  onAddVideo={() => setYoutubeModalData({ isOpen: true, item: null })}
                  onEditVideo={(video) => setYoutubeModalData({ isOpen: true, item: video })}
                  onDeleteVideo={handleDeleteYouTubeVideo}
                />
              )}

              {(activeSection === 'all' || activeSection === 'external-site') && (
                <ExternalSiteSection
                  sites={websites}
                  isAdmin={isEditingEnabled}
                  onAddSite={() => setWebsiteModalData({ isOpen: true, item: null })}
                  onEditSite={(site) => setWebsiteModalData({ isOpen: true, item: site })}
                  onDeleteSite={handleDeleteWebsite}
                />
              )}

              {(activeSection === 'all' || activeSection === 'reviews') && (
                <CompetitionReviewsSection
                  reviews={reviews}
                  isAdmin={isEditingEnabled}
                  onAddReview={() => setReviewModalData({ isOpen: true, item: null })}
                  onEditReview={(item) => setReviewModalData({ isOpen: true, item })}
                  onDeleteReview={handleDeleteReview}
                />
              )}

              {activeSection === 'all' && (
                <Footer onOpenAdmin={() => navigateTo('/admin')} isAdmin={isAdmin} />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      {/* Whisper-Quiet Museum Gallery Scene Controller */}
      {activeSection === 'all' && (
        <div className="fixed bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 sm:gap-3 bg-[#faf9f6]/92 backdrop-blur-xl border border-[#141210]/12 shadow-[0_14px_38px_-14px_rgba(20,18,16,0.2)] px-3 sm:px-4 py-1.5 text-xs select-none">
          <button
            onClick={() => {
              if (activeSceneIndex > 0) {
                setScrollDirection(-1);
                setActiveSceneIndex((prev) => prev - 1);
                setSceneRotation((r) => r - 1.2);
              }
            }}
            disabled={activeSceneIndex === 0}
            className="p-1 text-[#4a453e] hover:text-[#141210] disabled:opacity-25 disabled:pointer-events-none cursor-pointer transition-colors"
            aria-label="Previous"
          >
            <ChevronUp className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 px-1 min-w-0 font-mono tabular-nums text-[11px]">
            <span className="font-semibold text-[#141312]">{SCENES[activeSceneIndex].key}</span>
            <span className="text-[#141312]/25">/</span>
            <span className="text-[#78746d]">{`0${SCENES.length}`}</span>
            <span className="hidden md:inline font-sans font-medium text-[#141312] ml-1.5 truncate max-w-[160px] text-[12px]">
              {SCENES[activeSceneIndex].title}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 pl-3 border-l border-[#141312]/10">
            {SCENES.map((scene, idx) => (
              <button
                key={scene.id}
                onClick={() => {
                  const delta = idx - activeSceneIndex;
                  setScrollDirection(delta >= 0 ? 1 : -1);
                  setActiveSceneIndex(idx);
                  setSceneRotation((r) => r + delta * 1.2);
                }}
                className={`h-[2.5px] transition-all duration-300 cursor-pointer ${
                  activeSceneIndex === idx
                    ? 'w-6 bg-[#141312]'
                    : 'w-2 bg-[#141312]/18 hover:bg-[#141312]/50'
                }`}
                title={scene.title}
                aria-label={scene.title}
              />
            ))}
          </div>

          <button
            onClick={() => {
              if (activeSceneIndex < SCENES.length - 1) {
                setScrollDirection(1);
                setActiveSceneIndex((prev) => prev + 1);
                setSceneRotation((r) => r + 1.2);
              }
            }}
            disabled={activeSceneIndex === SCENES.length - 1}
            className="p-1 text-[#4a453e] hover:text-[#141210] disabled:opacity-25 disabled:pointer-events-none cursor-pointer transition-colors"
            aria-label="Next"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Footer for single section views (when not in 'all' view) */}
      {activeSection !== 'all' && (
        <Footer onOpenAdmin={() => navigateTo('/admin')} isAdmin={isAdmin} />
      )}

      {/* Modals for Editing Content (Only operable when admin modal is opened) */}
      {isEditingEnabled && (
        <>
          <EditAboutModal
            isOpen={isEditAboutOpen}
            initialData={aboutData}
            onClose={() => setIsEditAboutOpen(false)}
            onSave={handleSaveAbout}
          />

          <EditJourneyModal
            isOpen={journeyModalData.isOpen}
            initialData={journeyModalData.item}
            onClose={() => setJourneyModalData({ isOpen: false, item: null })}
            onSave={handleSaveJourney}
            onDelete={handleDeleteJourney}
          />

          <EditAwardModal
            isOpen={awardModalData.isOpen}
            initialData={awardModalData.item}
            onClose={() => setAwardModalData({ isOpen: false, item: null })}
            onSave={handleSaveAward}
            onDelete={handleDeleteAward}
          />

          <EditSkillModal
            isOpen={skillModalData.isOpen}
            initialData={skillModalData.item}
            onClose={() => setSkillModalData({ isOpen: false, item: null })}
            onSave={handleSaveSkill}
            onDelete={handleDeleteSkill}
          />

          <EditProjectModal
            isOpen={projectModalData.isOpen}
            initialData={projectModalData.item}
            onClose={() => setProjectModalData({ isOpen: false, item: null })}
            onSave={handleSaveProject}
            onDelete={handleDeleteProject}
          />

          <EditYouTubeModal
            isOpen={youtubeModalData.isOpen}
            initialData={youtubeModalData.item}
            onClose={() => setYoutubeModalData({ isOpen: false, item: null })}
            onSave={handleSaveYouTubeVideo}
            onDelete={handleDeleteYouTubeVideo}
          />

          <EditReviewModal
            isOpen={reviewModalData.isOpen}
            initialData={reviewModalData.item}
            onClose={() => setReviewModalData({ isOpen: false, item: null })}
            onSave={handleSaveReview}
            onDelete={handleDeleteReview}
          />

          <EditWebsiteModal
            isOpen={websiteModalData.isOpen}
            initialData={websiteModalData.item}
            onClose={() => setWebsiteModalData({ isOpen: false, item: null })}
            onSave={handleSaveWebsite}
            onDelete={handleDeleteWebsite}
          />

          <AdminPromoExportModal
            isOpen={isPromoExportOpen}
            onClose={() => setIsPromoExportOpen(false)}
            projects={projects}
            reviews={reviews}
          />
        </>
      )}

      {/* Admin Users & Login Audit Logs Modal Overlay */}
      {isUsersViewOpen && (
        <div
          id="admin-users-modal-overlay"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsUsersViewOpen(false);
          }}
        >
          <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl animate-in zoom-in-95 duration-150">
            <AdminUsersView
              onClose={() => setIsUsersViewOpen(false)}
              websites={websites}
              onAddWebsite={() => setWebsiteModalData({ isOpen: true, item: null })}
              onEditWebsite={(site) => setWebsiteModalData({ isOpen: true, item: site })}
              onDeleteWebsite={handleDeleteWebsite}
            />
          </div>
        </div>
      )}

      {/* Full-Screen WRO 2026 Intro Film on Site Entry */}
      <PromoVideoModal
        isOpen={showIntroVideo && currentPath !== '/admin'}
        onClose={() => setShowIntroVideo(false)}
        projects={projects}
        aboutData={aboutData}
        reviews={reviews}
      />

      {/* Tasteful Christmas Special Snowfall, Fairy Lights, 3D Decor & Post-Video Cursive Intro */}
      <ChristmasOverlay showIntro={currentPath !== '/admin' && !showIntroVideo} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <ToastProvider>
              <PortfolioApp />
            </ToastProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
