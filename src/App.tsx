import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Bookmark,
  ChevronRight,
  Loader2,
  LogIn,
  LogOut,
  Play,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {CommentsDrawer} from './components/CommentsDrawer';
import {DownloadModal} from './components/DownloadModal';
import {Header} from './components/Header';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallModal';
import {ShortsFeed} from './components/ShortsFeed';
import {UploadModal} from './components/UploadModal';
import {VideoCard} from './components/VideoCard';
import {VideoPlayerModal} from './components/VideoPlayerModal';
import {SEED_VIDEOS} from './data/seedVideos';
import {auth, signInWithGoogle, signOutUser, testFirestoreConnection} from './lib/firebase';
import {
  deleteLocalUploadedVideo,
  getAllLocalUploadedVideos,
} from './lib/localVideoStore';
import {
  deleteCommunityVideo,
  fetchCommunityVideos,
  fetchUserSavedVideos,
  removeSavedVideoFromCloud,
  saveVideoToCloud,
  syncUserProfile,
  toggleCommunityLike,
} from './lib/vineService';
import {
  CATEGORIES,
  type NavSection,
  type VideoPlatform,
  type VineVideo,
} from './types/video';

const HERO_BANNER = '/src/assets/images/vinehub_hero_banner_1797799723951.jpg';
const CREATOR_PHOTO = '/src/assets/images/vinehub_uzbek_creator_1797799726466.jpg';

const LOCAL_SAVED_KEY = 'vinehub_saved_v1';
const LOCAL_LIKED_KEY = 'vinehub_liked_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [activeCategory, setActiveCategory] = useState<string>('Barchasi');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'youtube' | 'instagram' | 'tiktok'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  // Data pools
  const [communityVideos, setCommunityVideos] = useState<VineVideo[]>([]);
  const [localUploads, setLocalUploads] = useState<VineVideo[]>([]);
  const [liveVideos, setLiveVideos] = useState<VineVideo[]>([]);
  const [liveShorts, setLiveShorts] = useState<VineVideo[]>([]);
  const [page, setPage] = useState(0);
  const [shortsPage, setShortsPage] = useState(0);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [loadingShorts, setLoadingShorts] = useState(false);

  // Saved & liked state
  const [savedVideos, setSavedVideos] = useState<VineVideo[]>(() =>
    readJsonStorage<VineVideo[]>(LOCAL_SAVED_KEY, []),
  );
  const [likedIds, setLikedIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(LOCAL_LIKED_KEY, []),
  );

  // Overlays
  const [selectedVideo, setSelectedVideo] = useState<VineVideo | null>(null);
  const [shortsStartId, setShortsStartId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [downloadTarget, setDownloadTarget] = useState<VineVideo | null>(null);
  const [commentsTarget, setCommentsTarget] = useState<VineVideo | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Parse URL shortcut parameters (?tab=shorts, ?action=upload)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const action = params.get('action');
    if (tab === 'shorts' || tab === 'long' || tab === 'saved') {
      setActiveSection(tab);
    }
    if (action === 'upload') {
      setUploadOpen(true);
    }
  }, []);

  // Test Firestore connection and observe Auth state
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await syncUserProfile(nextUser);
          const cloudSaved = await fetchUserSavedVideos(nextUser.uid);
          if (cloudSaved.length > 0) {
            setSavedVideos((prev) => {
              const map = new Map<string, VineVideo>();
              for (const item of [...cloudSaved, ...prev]) {
                map.set(item.id, item);
              }
              return Array.from(map.values());
            });
          }
        } catch (err) {
          console.warn('Auth sync warning:', err);
        }
      }
    });
    return unsub;
  }, []);

  // Load local IndexedDB uploads & Firestore community videos once on mount
  useEffect(() => {
    getAllLocalUploadedVideos().then(setLocalUploads);
    fetchCommunityVideos(40).then(setCommunityVideos);
  }, []);

  // Persist local saved & liked caches
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(savedVideos.slice(0, 120)));
    } catch {
      // ignore storage quota errors
    }
  }, [savedVideos]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_LIKED_KEY, JSON.stringify(likedIds.slice(0, 300)));
    } catch {
      // ignore storage quota errors
    }
  }, [likedIds]);

  // Fetch live Uzbek videos from backend API
  const fetchLivePage = useCallback(
    async (
      targetPage: number,
      replace: boolean,
      formatOverride?: 'all' | 'shorts' | 'long',
    ) => {
      const fmt =
        formatOverride ||
        (activeSection === 'long' ? 'long' : activeSection === 'shorts' ? 'shorts' : 'all');

      setLoadingFeed(true);
      try {
        const params = new URLSearchParams({
          category: activeCategory,
          platform: platformFilter,
          format: fmt,
          page: String(targetPage),
        });
        if (activeSearch) params.set('q', activeSearch);
        const res = await fetch(`/api/videos?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {items?: VineVideo[]};
        const incoming = Array.isArray(data.items) ? data.items : [];
        if (incoming.length > 0) {
          setLiveVideos((prev) => {
            const base = replace ? [] : prev;
            const seen = new Set(base.map((x) => x.id));
            return [...base, ...incoming.filter((x) => !seen.has(x.id))];
          });
        }
      } catch {
        // Offline or network error falls back cleanly to SEED_VIDEOS
      } finally {
        setLoadingFeed(false);
      }
    },
    [activeCategory, activeSearch, activeSection, platformFilter],
  );

  // Fetch unlimited vertical Shorts specifically for ShortsFeed
  const fetchMoreShorts = useCallback(
    async (nextPage: number, replace = false) => {
      setLoadingShorts(true);
      try {
        const params = new URLSearchParams({
          category: activeCategory,
          platform: platformFilter,
          format: 'shorts',
          page: String(nextPage),
        });
        if (activeSearch) params.set('q', activeSearch);
        const res = await fetch(`/api/videos?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {items?: VineVideo[]};
        const incoming = Array.isArray(data.items) ? data.items : [];
        if (incoming.length > 0) {
          setLiveShorts((prev) => {
            const base = replace ? [] : prev;
            const seen = new Set(base.map((x) => x.id));
            return [...base, ...incoming.filter((x) => !seen.has(x.id))];
          });
        }
      } catch {
        // Seed Shorts fallback stays intact
      } finally {
        setLoadingShorts(false);
      }
    },
    [activeCategory, activeSearch, platformFilter],
  );

  useEffect(() => {
    setPage(0);
    fetchLivePage(0, true, 'all');
  }, [activeCategory, platformFilter, activeSearch, fetchLivePage]);

  useEffect(() => {
    if (activeSection === 'shorts' && liveShorts.length === 0) {
      fetchMoreShorts(0, true);
    }
  }, [activeSection, liveShorts.length, fetchMoreShorts]);

  // Infinite scroll observer for desktop/mobile grid
  useEffect(() => {
    if (activeSection === 'shorts' || activeSection === 'saved') return;
    const node = sentinelRef.current;
    if (!node) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingFeed) {
          setPage((p) => {
            const next = p + 1;
            fetchLivePage(next, false);
            return next;
          });
        }
      },
      {rootMargin: '420px'},
    );
    io.observe(node);
    return () => io.disconnect();
  }, [activeSection, loadingFeed, fetchLivePage]);

  const savedIdSet = useMemo(() => new Set(savedVideos.map((v) => v.id)), [savedVideos]);
  const likedIdSet = useMemo(() => new Set(likedIds), [likedIds]);

  const matchesFilters = useCallback(
    (v: VineVideo) => {
      if (platformFilter !== 'all' && v.platform !== platformFilter && v.platform !== 'local') {
        return false;
      }
      if (activeCategory !== 'Barchasi' && v.category !== activeCategory) {
        if (!v.title.toLowerCase().includes(activeCategory.toLowerCase().split(' ')[0])) {
          return false;
        }
      }
      if (activeSearch) {
        const needle = activeSearch.toLowerCase();
        const hay = `${v.title} ${v.author} ${v.category}`.toLowerCase();
        return hay.includes(needle);
      }
      return true;
    },
    [platformFilter, activeCategory, activeSearch],
  );

  // Merged deduplicated feed
  const allCombinedVideos = useMemo(() => {
    const map = new Map<string, VineVideo>();
    for (const v of [...localUploads, ...communityVideos, ...liveVideos, ...SEED_VIDEOS]) {
      if (!map.has(v.id)) map.set(v.id, v);
    }
    return Array.from(map.values());
  }, [localUploads, communityVideos, liveVideos]);

  const shortsList = useMemo(() => {
    const map = new Map<string, VineVideo>();
    const combined = [
      ...localUploads.filter((v) => v.format === 'shorts'),
      ...communityVideos.filter((v) => v.format === 'shorts'),
      ...liveShorts,
      ...liveVideos.filter((v) => v.format === 'shorts'),
      ...SEED_VIDEOS.filter((v) => v.format === 'shorts'),
    ];
    for (const v of combined) {
      if (!map.has(v.id)) map.set(v.id, v);
    }
    const list = Array.from(map.values());
    if (platformFilter !== 'all') {
      const filtered = list.filter((v) => v.platform === platformFilter);
      if (filtered.length > 0) return filtered;
    }
    return list;
  }, [localUploads, communityVideos, liveShorts, liveVideos, platformFilter]);

  const longVideosList = useMemo(() => {
    const list = allCombinedVideos.filter((v) => v.format === 'long');
    if (activeSearch) {
      const liveMatches = liveVideos.filter((v) => v.format === 'long');
      const seen = new Set(liveMatches.map((x) => x.id));
      return [
        ...liveMatches,
        ...list.filter((v) => !seen.has(v.id) && matchesFilters(v)),
      ];
    }
    const filtered = list.filter(matchesFilters);
    return filtered.length > 0 ? filtered : list;
  }, [allCombinedVideos, liveVideos, activeSearch, matchesFilters]);

  const handleToggleSave = async (video: VineVideo) => {
    const exists = savedIdSet.has(video.id);
    if (exists) {
      setSavedVideos((prev) => prev.filter((item) => item.id !== video.id));
      showToast('Saqlangan ro‘yxatdan olib tashlandi');
      if (user) {
        removeSavedVideoFromCloud(user, video.id).catch(() => {});
      }
    } else {
      setSavedVideos((prev) => [video, ...prev.filter((item) => item.id !== video.id)]);
      showToast('VineHub kutubxonasiga saqlandi');
      if (user) {
        saveVideoToCloud(user, video).catch(() => {});
      }
    }
  };

  const handleToggleLike = async (video: VineVideo) => {
    const isLiked = likedIdSet.has(video.id);
    setLikedIds((prev) =>
      isLiked ? prev.filter((id) => id !== video.id) : [video.id, ...prev],
    );

    if (video.isCommunity) {
      if (!user) {
        showToast('Laykni saqlash uchun Google bilan kiring');
        return;
      }
      setCommunityVideos((prev) =>
        prev.map((item) =>
          item.id === video.id
            ? {...item, likesCount: Math.max(0, (item.likesCount || 0) + (isLiked ? -1 : 1))}
            : item,
        ),
      );
      if (selectedVideo?.id === video.id) {
        setSelectedVideo((prev) =>
          prev
            ? {...prev, likesCount: Math.max(0, (prev.likesCount || 0) + (isLiked ? -1 : 1))}
            : null,
        );
      }
      try {
        await toggleCommunityLike(video.id, user, isLiked);
      } catch {
        // Revert optimistic toggle if permission fails
        setLikedIds((prev) =>
          isLiked ? [video.id, ...prev] : prev.filter((id) => id !== video.id),
        );
      }
    }
  };

  const handleShare = async (video: VineVideo) => {
    const shareUrl = video.sourceUrl || window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({title: video.title, text: video.title, url: shareUrl});
        return;
      } catch {
        // fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Video havolasi nusxalandi');
    } catch {
      showToast('Havolani nusxalab bo‘lmadi');
    }
  };

  const handleVideoAdded = (newVideo: VineVideo) => {
    if (newVideo.isLocalUpload) {
      setLocalUploads((prev) => [newVideo, ...prev]);
      showToast('Video qurilmangizga saqlandi va VineHubga qo‘shildi!');
    } else {
      setCommunityVideos((prev) => [newVideo, ...prev]);
      showToast('Video umumiy lentaga joylandi!');
    }
  };

  const handleDeleteVideo = async (video: VineVideo) => {
    if (video.isLocalUpload) {
      await deleteLocalUploadedVideo(video.id);
      setLocalUploads((prev) => prev.filter((x) => x.id !== video.id));
      setSelectedVideo(null);
      showToast('Video qurilmadan o‘chirildi');
      return;
    }
    if (video.isCommunity && user && video.ownerId === user.uid) {
      await deleteCommunityVideo(video.id);
      setCommunityVideos((prev) => prev.filter((x) => x.id !== video.id));
      setSelectedVideo(null);
      showToast('Video o‘chirildi');
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Google hisobingizga muvaffaqiyatli kirdingiz');
    } catch {
      showToast('Kirish bekor qilindi');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Hisobdan chiqdingiz');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
    if (activeSection === 'saved') setActiveSection('home');
  };

  const openVideo = (video: VineVideo) => {
    if (video.format === 'shorts' && activeSection === 'shorts') {
      setShortsStartId(video.id);
      return;
    }
    setSelectedVideo(video);
  };

  const openShortInFeed = (video: VineVideo) => {
    setShortsStartId(video.id);
    setActiveSection('shorts');
    window.scrollTo({top: 0, behavior: 'auto'});
  };

  const handleLoadMoreButton = () => {
    const next = page + 1;
    setPage(next);
    fetchLivePage(next, false);
  };

  const userUploadsCombined = useMemo(
    () => [...localUploads, ...communityVideos],
    [localUploads, communityVideos],
  );

  const savedCombined = useMemo(() => {
    const map = new Map<string, VineVideo>();
    for (const v of [...savedVideos, ...localUploads]) {
      map.set(v.id, v);
    }
    return Array.from(map.values());
  }, [savedVideos, localUploads]);

  const upNextList = useMemo(() => {
    if (!selectedVideo) return [];
    return allCombinedVideos.filter((v) => v.id !== selectedVideo.id).slice(0, 12);
  }, [selectedVideo, allCombinedVideos]);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      <Header
        activeSection={activeSection}
        onSelectSection={(s) => {
          setActiveSection(s);
          if (s !== 'shorts') setShortsStartId(null);
          window.scrollTo({top: 0, behavior: 'smooth'});
        }}
        onOpenUpload={() => setUploadOpen(true)}
        savedCount={savedVideos.length}
      />

      {activeSection === 'shorts' ? (
        <main className="flex-1">
          <ShortsFeed
            videos={shortsList}
            savedIds={savedIdSet}
            likedIds={likedIdSet}
            loadingMore={loadingShorts}
            onLoadMore={() => {
              if (!loadingShorts) {
                const next = shortsPage + 1;
                setShortsPage(next);
                fetchMoreShorts(next, false);
              }
            }}
            onToggleSave={handleToggleSave}
            onToggleLike={handleToggleLike}
            onOpenComments={(v) => setCommentsTarget(v)}
            onDownload={(v) => setDownloadTarget(v)}
            onShare={handleShare}
            initialVideoId={shortsStartId}
          />
        </main>
      ) : (
        <main className="flex-1 pb-24 md:pb-16">
          {/* HERO — only on Home when not actively searching */}
          {activeSection === 'home' && !activeSearch && (
            <section className="relative overflow-hidden border-b border-white/[0.06]">
              <img
                src={HERO_BANNER}
                alt="Toshkentda vayn suratga olish jarayoni"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/82 to-[#09090B]/35" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-[#09090B]/40" />

              <div className="relative max-w-7xl mx-auto px-4 md:px-8 py-12 md:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
                <div className="max-w-2xl">
                  <p className="text-xs md:text-sm font-medium text-[#FF6B4A]">
                    YouTube · Instagram · TikTok · Hamjamiyat
                  </p>
                  <h1 className="mt-3 font-display text-[clamp(2.25rem,4.5vw,3.75rem)] font-bold text-white leading-[1.05] tracking-tight text-balance">
                    O‘zbekcha vaynlar — cheksiz kulgu
                  </h1>
                  <p className="mt-4 text-[15px] md:text-base text-zinc-300 leading-relaxed max-w-xl">
                    Eng sara vertikal Shorts va to‘liq komediya vaynlarini bir joyda tomosha
                    qiling, o‘zingiznikini yuklang va sevimlilarini saqlab oling.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShortsStartId(shortsList[0]?.id || null);
                        setActiveSection('shorts');
                      }}
                      className="inline-flex items-center gap-2.5 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>Shorts ko‘rish</span>
                    </button>

                    <PWAInstallButton />
                  </div>
                </div>

                {/* Auth account anchor cleanly tucked on the right side of Hero */}
                <div className="flex items-center gap-3 shrink-0">
                  {authReady && user ? (
                    <div className="flex items-center gap-3 bg-[#121216]/90 backdrop-blur-md border border-white/10 rounded-xl px-3.5 py-2">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || 'Profil'}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#FF4D2D]/20 text-[#FF6B4A] flex items-center justify-center text-xs font-bold">
                          {(user.displayName || 'U').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate max-w-[130px]">
                          {user.displayName || 'Foydalanuvchi'}
                        </p>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="text-[11px] text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" />
                          <span>Chiqish</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSignIn}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#121216]/90 hover:bg-[#1C1C23] border border-white/12 text-zinc-200 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 text-zinc-400" />
                      <span>Google bilan kirish</span>
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* WORKSPACE SEARCH + FILTER TOOLBAR */}
          {activeSection !== 'saved' && (
            <section className="max-w-7xl mx-auto px-4 md:px-8 pt-6 md:pt-8">
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <form
                  onSubmit={handleSearchSubmit}
                  className="relative flex-1 max-w-xl flex items-center"
                >
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      if (e.target.value === '') setActiveSearch('');
                    }}
                    placeholder="Vayner, mavzu yoki prikol qidiring…"
                    aria-label="Video qidirish"
                    className="w-full min-h-[44px] pl-10 pr-20 rounded-xl bg-[#121216] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D2D]"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setActiveSearch('');
                      }}
                      aria-label="Qidiruvni tozalash"
                      className="absolute right-14 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    className="absolute right-1.5 min-h-[34px] px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-white cursor-pointer"
                  >
                    Izlash
                  </button>
                </form>

                {/* Platform segmented filter buttons */}
                <div className="flex items-center gap-1 p-1 bg-[#121216] border border-white/[0.07] rounded-xl overflow-x-auto no-scrollbar shrink-0">
                  {(
                    [
                      {id: 'all', label: 'Barchasi'},
                      {id: 'youtube', label: 'YouTube'},
                      {id: 'instagram', label: 'Instagram'},
                      {id: 'tiktok', label: 'TikTok'},
                    ] as {id: 'all' | Extract<VideoPlatform, 'youtube' | 'instagram' | 'tiktok'>; label: string}[]
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPlatformFilter(p.id)}
                      className={`min-h-[34px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        platformFilter === p.id
                          ? 'bg-[#FF4D2D] text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category bar */}
              <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
                {CATEGORIES.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-950 font-semibold'
                          : 'bg-[#121216] text-zinc-300 hover:bg-[#1B1B22] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* SAVED / OFFLINE SECTION */}
          {activeSection === 'saved' && (
            <section className="max-w-7xl mx-auto px-4 md:px-8 pt-8 md:pt-12">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div>
                  <h1 className="font-display text-3xl font-bold text-white">
                    Saqlangan va yuklanganlar
                  </h1>
                  <p className="mt-1.5 text-sm text-zinc-400 tabular-nums">
                    {savedCombined.length} ta video kutubxonangizda mavjud
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <PWAInstallButton compact />
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Video yuklash</span>
                  </button>
                </div>
              </div>

              {savedCombined.length === 0 ? (
                <div className="py-20 text-center">
                  <Bookmark className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                  <h2 className="font-display text-xl font-semibold text-white">
                    Hozircha saqlangan video yo‘q
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400 max-w-sm mx-auto">
                    Yoqqan vaynlarning saqlash belgisini bosing yoki telefoningizdan o‘zingizning
                    videongizni yuklang.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection('home')}
                    className="mt-6 min-h-[42px] px-5 rounded-xl bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    Vaynlarni ko‘rish
                  </button>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                  {savedCombined.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      isSaved={savedIdSet.has(video.id)}
                      onPlay={openVideo}
                      onToggleSave={handleToggleSave}
                      onDownload={(v) => setDownloadTarget(v)}
                      variant="long"
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* HOME: Community / Local Uploads Shelf */}
          {activeSection === 'home' && !activeSearch && userUploadsCombined.length > 0 && (
            <section className="max-w-7xl mx-auto px-4 md:px-8 mt-10">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-xl md:text-2xl font-bold text-white">
                  Foydalanuvchilar yuklagan vaynlar
                </h2>
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="text-xs font-medium text-[#FF6B4A] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Yana yuklash</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-5">
                {userUploadsCombined.slice(0, 10).map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    isSaved={savedIdSet.has(video.id)}
                    onPlay={openVideo}
                    onToggleSave={handleToggleSave}
                    onDownload={(v) => setDownloadTarget(v)}
                    variant={video.format === 'shorts' ? 'short' : 'long'}
                  />
                ))}
              </div>
            </section>
          )}

          {/* HOME: Vertical Shorts Row */}
          {activeSection === 'home' && !activeSearch && (
            <section className="max-w-7xl mx-auto px-4 md:px-8 mt-10 md:mt-12">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-xl md:text-2xl font-bold text-white">
                  Shorts vaynlar
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShortsStartId(shortsList[0]?.id || null);
                    setActiveSection('shorts');
                  }}
                  className="text-xs md:text-sm font-medium text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Cheksiz lenta</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {shortsList.slice(0, 6).map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    isSaved={savedIdSet.has(video.id)}
                    onPlay={openShortInFeed}
                    onToggleSave={handleToggleSave}
                    onDownload={(v) => setDownloadTarget(v)}
                    variant="short"
                  />
                ))}
              </div>
            </section>
          )}

          {/* MAIN INFINITE LONG VIDEOS GRID */}
          {activeSection !== 'saved' && (
            <section className="max-w-7xl mx-auto px-4 md:px-8 mt-12">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-white">
                    {activeSearch
                      ? `«${activeSearch}» bo‘yicha natijalar`
                      : activeSection === 'long'
                        ? 'Katta hajmli kulguli videolar'
                        : 'To‘liq vaynlar va to‘plamlar'}
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                    {longVideosList.length} ta video yuklandi · pastga suring, yangilari chiqadi
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-9">
                {longVideosList.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    isSaved={savedIdSet.has(video.id)}
                    onPlay={openVideo}
                    onToggleSave={handleToggleSave}
                    onDownload={(v) => setDownloadTarget(v)}
                    variant="long"
                  />
                ))}
              </div>

              {/* Infinite scroll sentinel & manual Load More */}
              <div ref={sentinelRef} className="mt-12 flex flex-col items-center gap-4">
                <button
                  type="button"
                  disabled={loadingFeed}
                  onClick={handleLoadMoreButton}
                  className="inline-flex items-center gap-2.5 min-h-[46px] px-7 py-2.5 rounded-xl bg-[#16161C] hover:bg-[#1F1F27] border border-white/10 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loadingFeed && <Loader2 className="w-4 h-4 animate-spin text-[#FF4D2D]" />}
                  <span>
                    {loadingFeed ? 'Yangi vaynlar topilmoqda…' : 'Yana vaynlar yuklash'}
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* CREATOR & PLAY STORE EDITORIAL SPLIT */}
          {activeSection === 'home' && !activeSearch && (
            <section className="max-w-7xl mx-auto px-4 md:px-8 mt-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-3xl overflow-hidden bg-[#121216] border border-white/[0.08]">
                <div className="lg:col-span-7 p-8 md:p-12 flex flex-col justify-center">
                  <p className="text-xs font-medium text-[#FF6B4A]">
                    Vaynerlar va foydalanuvchilar uchun
                  </p>
                  <h2 className="mt-3 font-display text-2xl md:text-4xl font-bold text-white leading-tight text-balance">
                    O‘z vayningizni yuklang va VineHub’ni telefon ilovasi sifatida o‘rnating
                  </h2>
                  <p className="mt-4 text-sm md:text-[15px] text-zinc-400 leading-relaxed max-w-xl">
                    YouTube, Instagram Reels va TikTok havolalarini qo‘shing yoki telefoningizdan
                    bevosita MP4 video yuklang. Ilova Google Play Store (TWA) va PWA standartlariga
                    to‘liq moslashtirilgan.
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setUploadOpen(true)}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Video yuklash</span>
                    </button>
                    <PWAInstallButton />
                  </div>
                </div>
                <div className="lg:col-span-5 relative min-h-[260px]">
                  <img
                    src={CREATOR_PHOTO}
                    alt="O‘zbekistonlik yosh vayner video suratga olmoqda"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            </section>
          )}
        </main>
      )}

      {/* Quiet Footer */}
      {activeSection !== 'shorts' && (
        <footer className="border-t border-white/[0.07] bg-[#09090B] pb-24 md:pb-8">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <p>© 2026 VineHub · O‘zbekcha vaynlar va Shorts</p>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Asosiy
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('shorts')}
                className="hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Shorts
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('long')}
                className="hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Katta video
              </button>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Video yuklash
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Modals & Drawers */}
      {selectedVideo && (
        <VideoPlayerModal
          video={selectedVideo}
          upNext={upNextList}
          user={user}
          isSaved={savedIdSet.has(selectedVideo.id)}
          isLiked={likedIdSet.has(selectedVideo.id)}
          onClose={() => setSelectedVideo(null)}
          onSelectVideo={(v) => setSelectedVideo(v)}
          onToggleSave={handleToggleSave}
          onToggleLike={handleToggleLike}
          onDownload={(v) => setDownloadTarget(v)}
          onShare={handleShare}
          onDelete={handleDeleteVideo}
          onRequestSignIn={handleSignIn}
        />
      )}

      {uploadOpen && (
        <UploadModal
          user={user}
          onClose={() => setUploadOpen(false)}
          onVideoAdded={handleVideoAdded}
          onRequestSignIn={handleSignIn}
        />
      )}

      {downloadTarget && (
        <DownloadModal
          video={downloadTarget}
          isSaved={savedIdSet.has(downloadTarget.id)}
          onClose={() => setDownloadTarget(null)}
          onSaveOffline={(v) => {
            if (!savedIdSet.has(v.id)) handleToggleSave(v);
            setDownloadTarget(null);
          }}
        />
      )}

      {commentsTarget && (
        <CommentsDrawer
          video={commentsTarget}
          user={user}
          onClose={() => setCommentsTarget(null)}
          onRequestSignIn={handleSignIn}
        />
      )}

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 px-4 py-2.5 rounded-xl bg-zinc-100 text-zinc-950 text-xs font-semibold shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
